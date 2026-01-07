#pragma once

#include <stddef.h>
#include <stdint.h>

#include "lcplt/api.h"

namespace lcplt {

struct KernelArgs {
    const uint64_t* host_bits = nullptr;
    const uint64_t* device_bits = nullptr;
    int* device_complexities = nullptr;

    size_t bit_length = 0;
    size_t word_length = 0;
    int block_length = 0;
    size_t block_count = 0;
    int scheme_hint = LCPLT_SCHEME_AUTO;
};

struct LaunchConfig {
    lcplt_scheme scheme = LCPLT_SCHEME_AUTO;
    int threads_per_block = 0;
    int words_per_thread = 0;
    size_t shared_bytes = 0;
};

void set_last_error(const char* msg);

LaunchConfig make_launch_config(const KernelArgs& args);

int launch_kernels(const KernelArgs& args, const LaunchConfig& config);

}  // namespace lcplt
