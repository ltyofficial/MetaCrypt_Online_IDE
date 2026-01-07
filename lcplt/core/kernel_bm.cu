#include "kernel_host.h"

#include <cuda_runtime.h>

#include <limits>
#include <sstream>

namespace lcplt {
namespace {

// ============================================================================
// LC-PLT CUDA 内核实现
// 基于论文: "基于 CUDA 并行的线性复杂度快速检测方法"
// 
// 完整实现论文优化:
//   - 差异值数组方法 (Dc/Db) - 算法3
//   - 方案B: 固定32线程(1个warp), 每线程负责多个连续64位字
//   - SHFL优化: 使用 __shfl_down_sync 进行跨线程数据传递 - 算法4
//   - De Bruijn快速移位: Compute_Shift_num()
//
// 位存储格式 (LSB-first):
//   - bit i 存储在 word[i/64] 的 bit (i%64)
//   - bit 0 在 dc[0] 的最低位 (LSB)
// ============================================================================

// De Bruijn序列查找表 - 用于快速找到LSB位置 (64位版本)
__device__ __constant__ int kDeBruijn64[64] = {
    0, 1, 2, 7, 3, 13, 8, 19, 4, 25, 14, 28, 9, 34, 20, 40,
    5, 17, 26, 38, 15, 46, 29, 48, 10, 31, 35, 54, 21, 50, 41, 57,
    63, 6, 12, 18, 24, 27, 33, 39, 16, 37, 45, 47, 30, 53, 49, 56,
    62, 11, 23, 32, 36, 44, 52, 55, 61, 22, 43, 51, 60, 42, 59, 58
};

// 找到64位数中第一个1的位置(从LSB开始计数, 0-indexed)
__device__ __forceinline__ int find_lsb64(uint64_t n) {
    if (n == 0) return 64;
    return kDeBruijn64[((n & (~n + 1ULL)) * 0x0218A392CD3D5DBFULL) >> 58];
}

// 计算移位量 (论文 Compute_Shift_num)
__device__ __forceinline__ int Compute_Shift_num(uint64_t dc0) {
    if (dc0 == 0) return 64;
    return find_lsb64(dc0);
}

// ============================================================================
// SHFL辅助: 传递64位值 (CUDA的shfl只支持32位，需要分两次)
// ============================================================================
__device__ __forceinline__ uint64_t shfl_down_64(uint64_t val, int delta) {
    uint32_t lo = static_cast<uint32_t>(val);
    uint32_t hi = static_cast<uint32_t>(val >> 32);
    lo = __shfl_down_sync(0xFFFFFFFF, lo, delta);
    hi = __shfl_down_sync(0xFFFFFFFF, hi, delta);
    return (static_cast<uint64_t>(hi) << 32) | lo;
}

// ============================================================================
// 方案B + SHFL优化内核
// 固定32线程(1个warp), 每线程负责 words_per_thread 个连续word
// 使用寄存器存储 + warp shuffle进行跨线程通信
// ============================================================================
__global__ void lcplt_kernel(const uint64_t* bits,
                             size_t block_length,
                             size_t block_count,
                             int* out_complexity,
                             int scheme) {
    (void)scheme;
    
    const size_t blk_idx = blockIdx.x;
    if (blk_idx >= block_count) return;
    
    const int M = static_cast<int>(block_length);
    const int num_words = (M + 63) / 64;
    const int tid = threadIdx.x;
    
    // 方案B: 每个线程负责的word数量 (向上取整到32线程)
    // M=500:  8 words, words_per_thread=1
    // M=1000: 16 words, words_per_thread=1
    // M=2048: 32 words, words_per_thread=1
    // M=5000: 79 words, words_per_thread=3
    const int words_per_thread = (num_words + 31) / 32;
    
    // 寄存器存储: 每线程最多3个word (支持到M=6144)
    // 使用寄存器而非共享内存, 配合SHFL实现高效通信
    uint64_t reg_dc[3] = {0, 0, 0};
    uint64_t reg_db[3] = {0, 0, 0};
    uint64_t reg_dt[3] = {0, 0, 0};
    
    // ========== 初始化 ==========
    const size_t start_bit = blk_idx * block_length;
    const size_t start_word = start_bit / 64;
    const int st = static_cast<int>(start_bit % 64);
    
    // 每线程从全局内存加载自己负责的word到寄存器
    #pragma unroll
    for (int k = 0; k < 3; ++k) {
        int w = tid * words_per_thread + k;
        if (k < words_per_thread && w < num_words) {
            reg_dc[k] = bits[start_word + w];
        }
    }
    
    int L = 0;
    
    // ========== 初始对齐移位 ==========
    // 使用共享内存进行初始对齐 (只执行一次, 开销可接受)
    extern __shared__ uint64_t shared_mem[];
    uint64_t* sh_dc = shared_mem;
    
    if (st > 0) {
        // 写入共享内存
        #pragma unroll
        for (int k = 0; k < 3; ++k) {
            int w = tid * words_per_thread + k;
            if (k < words_per_thread && w < num_words) {
                sh_dc[w] = reg_dc[k];
            }
        }
        __syncwarp();
        
        // 执行对齐移位
        #pragma unroll
        for (int k = 0; k < 3; ++k) {
            int w = tid * words_per_thread + k;
            if (k < words_per_thread && w < num_words) {
                uint64_t curr = sh_dc[w];
                uint64_t next = (w + 1 < num_words) ? sh_dc[w + 1] : 0;
                reg_dc[k] = (curr >> st) | (next << (64 - st));
            }
        }
        __syncwarp();
    }
    
    // ========== BM算法主循环 + SHFL优化 ==========
    int i = 0;
    while (i < M) {
        // 获取 dc[0] - 由线程0持有的第一个word
        // 使用 __shfl_sync 广播给所有线程
        uint64_t dc0 = __shfl_sync(0xFFFFFFFF, reg_dc[0], 0);
        
        // d ← dc[0] & 1
        int d = static_cast<int>(dc0 & 1ULL);
        
        if (d != 0) {
            // dt[k] ← dc[k], dc[k] ← dc[k] ⊕ db[k]
            #pragma unroll
            for (int k = 0; k < 3; ++k) {
                if (k < words_per_thread) {
                    reg_dt[k] = reg_dc[k];
                    reg_dc[k] = reg_dc[k] ^ reg_db[k];
                }
            }
            
            // if L ≤ i/2 then
            if (L <= i / 2) {
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    if (k < words_per_thread) {
                        reg_db[k] = reg_dt[k];
                    }
                }
                L = i + 1 - L;
            }
        }
        
        // 计算移位量 (由线程0计算后广播)
        dc0 = __shfl_sync(0xFFFFFFFF, reg_dc[0], 0);
        int shift = Compute_Shift_num(dc0);
        if (shift == 0) shift = 1;
        if (i + shift > M) shift = M - i;
        
        // ====== SHIFT_d: SHFL优化的并行右移 (论文算法4) ======
        // 核心思想:
        //   1. 每个线程先保存其最后一个word的溢出位
        //   2. 使用 __shfl_down_sync 传递给前一个线程
        //   3. 从后向前更新本线程的所有word
        if (shift > 0) {
            if (shift < 64) {
                // ===== 小移位: 使用SHFL =====
                
                // DC移位
                // 步骤1: 保存最后一个word要传给前一个线程的溢出位
                int last_k = words_per_thread - 1;
                while (last_k >= 0 && tid * words_per_thread + last_k >= num_words) {
                    last_k--;
                }
                uint64_t overflow_dc = (last_k >= 0) ? (reg_dc[last_k] << (64 - shift)) : 0;
                
                // 步骤2: 使用SHFL获取下一个线程的第一个word的溢出位
                uint64_t next_first_dc = shfl_down_64(overflow_dc, 1);
                if (tid >= 31 || (tid + 1) * words_per_thread >= num_words) {
                    next_first_dc = 0;
                }
                
                // 步骤3: 从后向前更新 (避免覆盖还未读取的值)
                // 先保存所有当前值
                uint64_t old_dc[3];
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    old_dc[k] = reg_dc[k];
                }
                
                // 更新每个word
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    if (k < words_per_thread) {
                        int w = tid * words_per_thread + k;
                        if (w < num_words) {
                            uint64_t hi;
                            if (k + 1 < words_per_thread && w + 1 < num_words) {
                                // 下一个word在同一线程内
                                hi = old_dc[k + 1] << (64 - shift);
                            } else {
                                // 下一个word在下一个线程
                                hi = next_first_dc;
                            }
                            reg_dc[k] = (old_dc[k] >> shift) | hi;
                        }
                    }
                }
                
                // DB移位 (同样的逻辑)
                last_k = words_per_thread - 1;
                while (last_k >= 0 && tid * words_per_thread + last_k >= num_words) {
                    last_k--;
                }
                uint64_t overflow_db = (last_k >= 0) ? (reg_db[last_k] << (64 - shift)) : 0;
                uint64_t next_first_db = shfl_down_64(overflow_db, 1);
                if (tid >= 31 || (tid + 1) * words_per_thread >= num_words) {
                    next_first_db = 0;
                }
                
                uint64_t old_db[3];
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    old_db[k] = reg_db[k];
                }
                
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    if (k < words_per_thread) {
                        int w = tid * words_per_thread + k;
                        if (w < num_words) {
                            uint64_t hi;
                            if (k + 1 < words_per_thread && w + 1 < num_words) {
                                hi = old_db[k + 1] << (64 - shift);
                            } else {
                                hi = next_first_db;
                            }
                            reg_db[k] = (old_db[k] >> shift) | hi;
                        }
                    }
                }
            } else {
                // 大移位 (shift >= 64): 需要跨word移动
                // 使用共享内存处理 (大移位较少发生)
                int word_shift = shift / 64;
                int bit_shift = shift % 64;
                
                // 写入共享内存
                uint64_t* sh_db = sh_dc + num_words;
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    int w = tid * words_per_thread + k;
                    if (k < words_per_thread && w < num_words) {
                        sh_dc[w] = reg_dc[k];
                        sh_db[w] = reg_db[k];
                    }
                }
                __syncwarp();
                
                // word移位
                #pragma unroll
                for (int k = 0; k < 3; ++k) {
                    int w = tid * words_per_thread + k;
                    if (k < words_per_thread && w < num_words) {
                        reg_dc[k] = (w + word_shift < num_words) ? sh_dc[w + word_shift] : 0;
                        reg_db[k] = (w + word_shift < num_words) ? sh_db[w + word_shift] : 0;
                    }
                }
                __syncwarp();
                
                // bit移位 (如果需要)
                if (bit_shift > 0) {
                    // 写回共享内存
                    #pragma unroll
                    for (int k = 0; k < 3; ++k) {
                        int w = tid * words_per_thread + k;
                        if (k < words_per_thread && w < num_words) {
                            sh_dc[w] = reg_dc[k];
                            sh_db[w] = reg_db[k];
                        }
                    }
                    __syncwarp();
                    
                    #pragma unroll
                    for (int k = 0; k < 3; ++k) {
                        int w = tid * words_per_thread + k;
                        if (k < words_per_thread && w < num_words) {
                            uint64_t curr_dc = sh_dc[w];
                            uint64_t next_dc = (w + 1 < num_words) ? sh_dc[w + 1] : 0;
                            reg_dc[k] = (curr_dc >> bit_shift) | (next_dc << (64 - bit_shift));
                            
                            uint64_t curr_db = sh_db[w];
                            uint64_t next_db = (w + 1 < num_words) ? sh_db[w + 1] : 0;
                            reg_db[k] = (curr_db >> bit_shift) | (next_db << (64 - bit_shift));
                        }
                    }
                    __syncwarp();
                }
            }
        }
        
        i += shift;
    }
    
    // 输出结果
    if (tid == 0) {
        out_complexity[blk_idx] = L;
    }
}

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
    const int threads = config.threads_per_block > 0 ? config.threads_per_block : 32;
    dim3 block(static_cast<unsigned int>(threads));
    const size_t shared_bytes = config.shared_bytes;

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
