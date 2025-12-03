#pragma once

#include <stddef.h>
#include <stdint.h>

#ifndef LCPLT_API
#  ifdef _WIN32
#    ifdef LCPLT_BUILD_DLL
#      define LCPLT_API __declspec(dllexport)
#    else
#      define LCPLT_API __declspec(dllimport)
#    endif
#  else
#    define LCPLT_API __attribute__((visibility("default")))
#  endif
#endif

#ifdef __cplusplus
extern "C" {
#endif

enum lcplt_scheme {
    LCPLT_SCHEME_AUTO = 0,
    LCPLT_SCHEME_A = 1,
    LCPLT_SCHEME_B = 2,
};

typedef struct lcplt_timings {
    double total_ms;
    double h2d_ms;
    double kernel_ms;
    double d2h_ms;
} lcplt_timings;

typedef struct lcplt_stats {
    double p_value;
    double q_value;
    double histogram[7];
    lcplt_timings timings;
    int scheme;
    int threads_per_block;
    int words_per_thread;
} lcplt_stats;

/**
 * @brief 执行 LC-PLT 线性复杂度检测。
 *
 * @param packed_bits 输入按 64 bit 打包的序列，低位在前。
 * @param bit_length  输入序列总比特数（N * m）。
 * @param block_length 单个序列块长度 m。
 * @param scheme_hint  线程配置方案（0=auto）。
 * @param out_stats    输出统计指标；允许为 nullptr。
 * @return 0 表示成功，非 0 为错误代码。
 */
LCPLT_API int lcplt_run(const uint64_t* packed_bits,
                        size_t bit_length,
                        int block_length,
                        int scheme_hint,
                        lcplt_stats* out_stats);

/**
 * @brief 返回最近一次错误描述字符串（线程局部）。
 */
LCPLT_API const char* lcplt_get_last_error(void);

#ifdef __cplusplus
}
#endif
