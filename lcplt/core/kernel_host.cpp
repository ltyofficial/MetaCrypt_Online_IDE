#include "kernel_host.h"

#include <chrono>
#include <cstring>
#include <string>
#include <vector>

#include <cuda_runtime.h>

#include "statistics.h"

namespace lcplt {

void set_last_error(const char* msg);
const char* get_last_error();

namespace {

thread_local std::string g_last_error;

template <typename T>
struct DeviceArray {
    T* ptr = nullptr;
    ~DeviceArray() {
        if (ptr != nullptr) {
            cudaFree(ptr);
        }
    }
};

lcplt_scheme resolve_scheme_hint(int scheme_hint, int block_length) {
    switch (scheme_hint) {
        case LCPLT_SCHEME_A:
            return LCPLT_SCHEME_A;
        case LCPLT_SCHEME_B:
            return LCPLT_SCHEME_B;
        default:
            break;
    }
    return block_length <= 2048 ? LCPLT_SCHEME_A : LCPLT_SCHEME_B;
}

int threads_per_block_for(lcplt_scheme scheme) {
    switch (scheme) {
        case LCPLT_SCHEME_A:
            return 32;
        case LCPLT_SCHEME_B:
            return 32;
        default:
            return 32;
    }
}

int words_per_thread_for(const KernelArgs& args, lcplt_scheme scheme) {
    const int words = (args.block_length + 63) / 64;
    int per_thread = (words + 31) / 32;
    if (per_thread < 1) {
        per_thread = 1;
    }
    if (scheme == LCPLT_SCHEME_B) {
        return per_thread;
    }
    return words > 32 ? per_thread : 1;
}

size_t shared_bytes_for(const KernelArgs& args, lcplt_scheme scheme, int words_per_thread) {
    (void)args;
    (void)scheme;
    const int words_total = words_per_thread * 32;
    const size_t bit_slots = static_cast<size_t>(words_total) * 64;
    const size_t buffers = bit_slots * 4;  // B/C/P/T
    return (bit_slots + buffers) * sizeof(uint8_t);
}

bool check_cuda(cudaError_t err, const char* ctx) {
    if (err == cudaSuccess) {
        return true;
    }
    std::string msg = std::string(ctx) + ": " + cudaGetErrorString(err);
    set_last_error(msg.c_str());
    return false;
}

}  // namespace

void set_last_error(const char* msg) {
    g_last_error = msg ? msg : "";
}

const char* get_last_error() {
    return g_last_error.c_str();
}

int run_pipeline(const KernelArgs& args, lcplt_stats* stats) {
    if (args.host_bits == nullptr) {
        set_last_error("input buffer is null");
        return -1;
    }

    if (args.bit_length == 0 || args.block_length <= 0) {
        set_last_error("invalid input length");
        return -1;
    }

    KernelArgs ctx = args;
    ctx.word_length = (ctx.bit_length + 63) / 64;
    if (ctx.word_length == 0) {
        set_last_error("input word length is zero");
        return -1;
    }
    if (ctx.bit_length % ctx.block_length != 0) {
        set_last_error("bit length must align with block length");
        return -1;
    }
    ctx.block_count = ctx.bit_length / ctx.block_length;
    if (ctx.block_count == 0) {
        set_last_error("no blocks to process");
        return -1;
    }

    DeviceArray<uint64_t> d_bits;
    DeviceArray<int> d_complexities;

    auto start_total = std::chrono::high_resolution_clock::now();

    const size_t bits_bytes = ctx.word_length * sizeof(uint64_t);
    if (!check_cuda(cudaMalloc(reinterpret_cast<void**>(&d_bits.ptr), bits_bytes), "cudaMalloc bits")) {
        return -1;
    }

    auto h2d_start = std::chrono::high_resolution_clock::now();
    if (!check_cuda(cudaMemcpy(d_bits.ptr, ctx.host_bits, bits_bytes, cudaMemcpyHostToDevice), "cudaMemcpy H2D bits")) {
        return -1;
    }
    auto h2d_stop = std::chrono::high_resolution_clock::now();
    double h2d_ms = std::chrono::duration<double, std::milli>(h2d_stop - h2d_start).count();

    const size_t complexities_bytes = ctx.block_count * sizeof(int);
    if (!check_cuda(cudaMalloc(reinterpret_cast<void**>(&d_complexities.ptr), complexities_bytes), "cudaMalloc complexities")) {
        return -1;
    }

    ctx.device_bits = d_bits.ptr;
    ctx.device_complexities = d_complexities.ptr;

    LaunchConfig launch_cfg = make_launch_config(ctx);

    auto kernel_start = std::chrono::high_resolution_clock::now();
    if (launch_kernels(ctx, launch_cfg) != 0) {
        return -2;
    }
    auto kernel_stop = std::chrono::high_resolution_clock::now();
    double kernel_ms = std::chrono::duration<double, std::milli>(kernel_stop - kernel_start).count();

    std::vector<int> host_complexities(ctx.block_count);
    auto d2h_start = std::chrono::high_resolution_clock::now();
    if (!check_cuda(cudaMemcpy(host_complexities.data(), ctx.device_complexities, complexities_bytes, cudaMemcpyDeviceToHost), "cudaMemcpy D2H complexities")) {
        return -1;
    }
    auto d2h_stop = std::chrono::high_resolution_clock::now();
    double d2h_ms = std::chrono::duration<double, std::milli>(d2h_stop - d2h_start).count();

    auto stop_total = std::chrono::high_resolution_clock::now();
    double total_ms = std::chrono::duration<double, std::milli>(stop_total - start_total).count();

    lcplt_stats local{};
    lcplt_stats* out = stats ? stats : &local;
    if (compute_statistics(host_complexities, ctx.block_length, out) != 0) {
        return -3;
    }

    out->timings = {total_ms, h2d_ms, kernel_ms, d2h_ms};
    out->scheme = static_cast<int>(launch_cfg.scheme);
    out->threads_per_block = launch_cfg.threads_per_block;
    out->words_per_thread = launch_cfg.words_per_thread;

    set_last_error(nullptr);
    return 0;
}

LaunchConfig make_launch_config(const KernelArgs& args) {
    LaunchConfig cfg{};
    cfg.scheme = resolve_scheme_hint(args.scheme_hint, args.block_length);
    cfg.threads_per_block = threads_per_block_for(cfg.scheme);
    cfg.words_per_thread = words_per_thread_for(args, cfg.scheme);
    cfg.shared_bytes = shared_bytes_for(args, cfg.scheme, cfg.words_per_thread);
    return cfg;
}

}  // namespace lcplt

extern "C" {

int lcplt_run(const uint64_t* packed_bits,
              size_t bit_length,
              int block_length,
              int scheme_hint,
              lcplt_stats* out_stats) {
    lcplt::KernelArgs args{};
    args.host_bits = packed_bits;
    args.bit_length = bit_length;
    args.block_length = block_length;
    args.scheme_hint = scheme_hint;
    return lcplt::run_pipeline(args, out_stats);
}

const char* lcplt_get_last_error(void) {
    return lcplt::get_last_error();
}

}
