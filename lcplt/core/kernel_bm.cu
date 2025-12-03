#include "kernel_host.h"

#include <cuda_runtime.h>

#include <limits>
#include <sstream>

namespace lcplt {
namespace {

#define FOR_EACH_INDEX(idx, limit, repeats)                                              \
    for (int __rep = 0; __rep < (repeats); ++__rep)                                      \
        for (int idx = threadIdx.x + __rep * blockDim.x; idx < (limit);                  \
             idx += (repeats) * blockDim.x)

__device__ __constant__ int kDeBruijn[32] = {
    0, 1, 28, 2, 29, 14, 24, 3,
    30, 22, 20, 15, 25, 17, 4, 8,
    31, 27, 13, 23, 21, 19, 16, 7,
    26, 12, 18, 6, 11, 5, 10, 9};

__device__ __forceinline__ int bit_at(const uint64_t* data, size_t idx) {
    const size_t word = idx >> 6;
    const size_t offset = idx & 63ULL;
    return static_cast<int>((data[word] >> offset) & 1ULL);
}

__device__ __forceinline__ int words_per_thread(int block_length, int scheme) {
    const int words = (block_length + 63) / 64;
    int per_thread = (words + warpSize - 1) / warpSize;
    if (per_thread < 1) {
        per_thread = 1;
    }
    if (scheme == LCPLT_SCHEME_B) {
        return per_thread;
    }
    return words > warpSize ? per_thread : 1;
}

__device__ __forceinline__ int block_words(int block_length, int scheme) {
    return words_per_thread(block_length, scheme) * warpSize;
}

__device__ __forceinline__ int compute_zero_shift(const uint8_t* seq,
                                                  int start,
                                                  int limit) {
    if (start >= limit) {
        return 1;
    }
    int offset = 0;
    int pos = start;
    while (pos < limit) {
        uint32_t word = 0;
        const int remaining = limit - pos;
        const int chunk = remaining >= 32 ? 32 : remaining;
        for (int bit = 0; bit < chunk; ++bit) {
            word |= static_cast<uint32_t>(seq[pos + bit] & 1U) << bit;
        }
        if (word != 0) {
            const uint32_t v = word & (~word + 1U);
            const int lsb = kDeBruijn[(v * 0x077CB531U) >> 27];
            return offset + lsb + 1;
        }
        offset += chunk;
        pos += chunk;
    }
    const int remaining = limit - start;
    return remaining > 0 ? remaining : 1;
}

__device__ int block_reduce_xor(int value, int* temp) {
    unsigned mask = __activemask();
    for (int offset = warpSize / 2; offset > 0; offset >>= 1) {
        value ^= __shfl_down_sync(mask, value, offset);
    }

    const int lane = threadIdx.x & 31;
    const int warp = threadIdx.x >> 5;
    if (lane == 0) {
        temp[warp] = value;
    }
    __syncthreads();

    const int warp_count = (blockDim.x + warpSize - 1) / warpSize;
    if (warp == 0) {
        value = (lane < warp_count) ? temp[lane] : 0;
        unsigned warp_mask = __ballot_sync(0xffffffffu, lane < warp_count);
        for (int offset = warpSize / 2; offset > 0; offset >>= 1) {
            value ^= __shfl_down_sync(warp_mask, value, offset);
        }
        if (lane == 0) {
            temp[0] = value;
        }
    }
    __syncthreads();
    return temp[0];
}

__device__ __forceinline__ void shift_diff(uint8_t* dst,
                                           const uint8_t* src,
                                           int length,
                                           int shift,
                                           int repeats) {
    if (shift <= 0) {
        FOR_EACH_INDEX(i, length, repeats) {
            dst[i] = src[i];
        }
        return;
    }
    FOR_EACH_INDEX(i, length, repeats) {
        const int src_idx = i - shift;
        dst[i] = (src_idx >= 0 && src_idx < length) ? src[src_idx] : 0;
    }
}

__global__ void lcplt_kernel(const uint64_t* bits,
                             size_t block_length,
                             size_t block_count,
                             int* out_complexity,
                             int scheme) {
    (void)scheme;
    const size_t idx = blockIdx.x;
    if (idx >= block_count) {
        return;
    }

    __shared__ int reduce_buf[64];
    __shared__ int sh_d;
    __shared__ int sh_shift;
    __shared__ int sh_update;
    __shared__ int sh_newL;
    __shared__ int sh_newM;
    __shared__ int sh_L;
    __shared__ int sh_m;

    const int words_total = block_words(static_cast<int>(block_length), scheme);
    const int repeats = (scheme == LCPLT_SCHEME_B && words_total > warpSize)
                            ? (words_total / warpSize)
                            : 1;
    extern __shared__ uint8_t shared[];
    uint8_t* seq = shared;
    uint8_t* B = seq + words_total * 64;
    uint8_t* C = B + words_total * 64;
    uint8_t* P = C + words_total * 64;
    uint8_t* T = P + words_total * 64;
    const int block_bits = static_cast<int>(block_length);
    const int padded_bits = words_total * 64;

    const size_t start_bit = idx * block_length;
    FOR_EACH_INDEX(i, padded_bits, repeats) {
        const size_t bit_idx = start_bit + i;
        seq[i] = (i < block_bits) ? static_cast<uint8_t>(bit_at(bits, bit_idx)) : 0;
        B[i] = 0;
        C[i] = 0;
        P[i] = 0;
        T[i] = 0;
    }
    __syncthreads();

    if (threadIdx.x == 0) {
        B[0] = 1;
        C[0] = 1;
        sh_L = 0;
        sh_m = -1;
    }
    __syncthreads();

    int N = 0;
    while (N < block_bits) {
        const int current_L = sh_L;
        int local = 0;
        for (int i = threadIdx.x + 1; i <= current_L; i += blockDim.x) {
            const int seq_idx = N - i;
            const uint8_t bit = (seq_idx >= 0 && seq_idx < static_cast<int>(block_length)) ? seq[seq_idx] : 0;
            local ^= (C[i] & bit);
        }
        int parity = block_reduce_xor(local, reduce_buf);
        if (threadIdx.x == 0) {
            sh_d = (parity ^ seq[N]) & 1;
        }
        __syncthreads();

        if (sh_d == 0) {
            if (threadIdx.x == 0) {
                sh_shift = compute_zero_shift(seq, N + 1, block_bits);
            }
            __syncthreads();
            N += sh_shift;
            continue;
        }

        FOR_EACH_INDEX(i, block_bits, repeats) {
            T[i] = C[i];
            P[i] = 0;
        }
        __syncthreads();

        const int m_idx = sh_m;
        if (threadIdx.x == 0) {
            int shift = N - m_idx;
            if (shift < 0) {
                shift = 0;
            }
            sh_shift = shift;
        }
        __syncthreads();

        shift_diff(P, B, block_bits, sh_shift, repeats);
        __syncthreads();

        FOR_EACH_INDEX(i, block_bits, repeats) {
            C[i] ^= P[i];
        }
        __syncthreads();

        if (threadIdx.x == 0) {
            if (current_L <= N / 2) {
                sh_update = 1;
                sh_newL = N + 1 - current_L;
                sh_newM = N;
            } else {
                sh_update = 0;
            }
        }
        __syncthreads();

        if (sh_update) {
            FOR_EACH_INDEX(i, block_bits, repeats) {
                B[i] = T[i];
            }
            __syncthreads();
            if (threadIdx.x == 0) {
                sh_L = sh_newL;
                sh_m = sh_newM;
            }
        }

        ++N;
    }

    if (threadIdx.x == 0) {
        out_complexity[idx] = sh_L;
    }
}
    #undef FOR_EACH_INDEX

int propagate_cuda_error(cudaError_t err, const char* ctx) {
    if (err == cudaSuccess) {
        return 0;
    }
    std::ostringstream oss;
    oss << ctx << ": " << cudaGetErrorString(err);
    set_last_error(oss.str().c_str());
    return -1;
}

}  // namespace

int launch_kernels(const KernelArgs& args, const LaunchConfig& config) {
    if (!args.device_bits || !args.device_complexities) {
        set_last_error("device buffers are null");
        return -1;
    }
    if (args.block_length <= 0) {
        set_last_error("invalid block length");
        return -1;
    }
    if (args.block_count == 0) {
        set_last_error("no blocks to process");
        return -1;
    }
    if (args.bit_length % args.block_length != 0) {
        set_last_error("bit length must be multiple of block length");
        return -1;
    }

    int device_count = 0;
    auto err = cudaGetDeviceCount(&device_count);
    if (err != cudaSuccess || device_count == 0) {
        set_last_error("no CUDA-capable device found");
        return -1;
    }

    if (args.block_count > static_cast<size_t>(std::numeric_limits<unsigned int>::max())) {
        set_last_error("block count exceeds CUDA grid limits");
        return -1;
    }

    dim3 grid(static_cast<unsigned int>(args.block_count));
    const int threads = config.threads_per_block > 0 ? config.threads_per_block : 1;
    dim3 block(static_cast<unsigned int>(threads));
    const size_t shared_bytes = config.shared_bytes != 0
                                    ? config.shared_bytes
                                    : static_cast<size_t>(args.block_length) * 4 * sizeof(int);

    lcplt_kernel<<<grid, block, shared_bytes>>>(args.device_bits,
                                                static_cast<size_t>(args.block_length),
                                                args.block_count,
                                                args.device_complexities,
                                                static_cast<int>(config.scheme));
    err = cudaGetLastError();
    if (err != cudaSuccess) {
        return propagate_cuda_error(err, "kernel launch");
    }
    err = cudaDeviceSynchronize();
    if (err != cudaSuccess) {
        return propagate_cuda_error(err, "device sync");
    }

    return 0;
}

}  // namespace lcplt
