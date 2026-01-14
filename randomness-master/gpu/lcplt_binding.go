//go:build cgo

package gpu

/*
#cgo windows CFLAGS: -I${SRCDIR}/../../lcplt/include
#cgo windows LDFLAGS: -L${SRCDIR}/bin -l:lcplt_cuda.lib
#cgo linux CFLAGS: -I${SRCDIR}/../../lcplt/include
#cgo linux LDFLAGS: -L${SRCDIR}/bin -llcplt_cuda
#include "lcplt/api.h"
*/
import "C"

import (
	"errors"
	"fmt"
	"unsafe"
)

// LinearComplexity executes the lcplt CUDA kernel through the shared library.
func LinearComplexity(bits []bool, blockLen int, scheme Scheme) (*Result, error) {
	if blockLen <= 0 {
		return nil, fmt.Errorf("lcplt: invalid block length %d", blockLen)
	}

	usable := len(bits) / blockLen * blockLen
	if usable == 0 {
		return nil, ErrInsufficientBits
	}

	packed := packBits(bits[:usable])
	return runPacked(packed, usable, blockLen, scheme)
}

// LinearComplexityBytes accepts raw bytes and packs bits internally for GPU execution.
func LinearComplexityBytes(data []byte, bitLength int, blockLen int, scheme Scheme) (*Result, error) {
	if blockLen <= 0 {
		return nil, fmt.Errorf("lcplt: invalid block length %d", blockLen)
	}
	if bitLength <= 0 || bitLength > len(data)*8 {
		return nil, fmt.Errorf("lcplt: invalid bit length %d (bytes=%d)", bitLength, len(data))
	}

	usable := bitLength / blockLen * blockLen
	if usable == 0 {
		return nil, ErrInsufficientBits
	}

	packed := packBytes(data, usable)
	return runPacked(packed, usable, blockLen, scheme)
}

// Supported reports whether cgo bindings are available in this build.
func Supported() bool {
	return true
}

func packBits(bits []bool) []uint64 {
	bitLen := len(bits)
	if bitLen == 0 {
		return nil
	}
	words := (bitLen + 63) / 64
	out := make([]uint64, words)
	for i := 0; i < bitLen; i++ {
		if bits[i] {
			word := i >> 6
			offset := uint(i & 63)
			out[word] |= 1 << offset
		}
	}
	return out
}

func packBytes(data []byte, bitLen int) []uint64 {
	// Use optimized implementation (see pack_fast.go)
	return packBytesFast(data, bitLen)
}

// packBytesNaive is the original O(n) implementation, kept for reference/testing
func packBytesNaive(data []byte, bitLen int) []uint64 {
	if bitLen == 0 {
		return nil
	}
	words := (bitLen + 63) / 64
	out := make([]uint64, words)
	for bitIndex := 0; bitIndex < bitLen; bitIndex++ {
		byteIdx := bitIndex >> 3
		bitInByte := 7 - (bitIndex & 7)
		if (data[byteIdx]>>bitInByte)&0x1 == 1 {
			word := bitIndex >> 6
			offset := uint(bitIndex & 63)
			out[word] |= 1 << offset
		}
	}
	return out
}

func runPacked(packed []uint64, bitLen, blockLen int, scheme Scheme) (*Result, error) {
	var ptr *C.uint64_t
	if len(packed) > 0 {
		ptr = (*C.uint64_t)(unsafe.Pointer(&packed[0]))
	}

	var stats C.lcplt_stats
	rc := C.lcplt_run(ptr, C.size_t(bitLen), C.int(blockLen), toCScheme(scheme), &stats)
	if rc != 0 {
		return nil, errors.New(C.GoString(C.lcplt_get_last_error()))
	}

	return convertResult(&stats, bitLen, blockLen, scheme), nil
}

func convertResult(stats *C.lcplt_stats, bitLen, blockLen int, scheme Scheme) *Result {
	var hist [7]float64
	for i := 0; i < len(hist); i++ {
		hist[i] = float64(stats.histogram[i])
	}

	actualScheme := fromCScheme(stats.scheme)

	return &Result{
		BitLength:       bitLen,
		BlockLength:     blockLen,
		RequestedScheme: scheme,
		Scheme:          actualScheme,
		ThreadsPerBlock: int(stats.threads_per_block),
		WordsPerThread:  int(stats.words_per_thread),
		P:               float64(stats.p_value),
		Q:               float64(stats.q_value),
		Histogram:       hist,
		Timings: Timings{
			TotalMs: float64(stats.timings.total_ms),
			H2D:     float64(stats.timings.h2d_ms),
			Kernel:  float64(stats.timings.kernel_ms),
			D2H:     float64(stats.timings.d2h_ms),
		},
	}
}

func toCScheme(s Scheme) C.int {
	switch s {
	case SchemeA:
		return C.int(C.LCPLT_SCHEME_A)
	case SchemeB:
		return C.int(C.LCPLT_SCHEME_B)
	default:
		return C.int(C.LCPLT_SCHEME_AUTO)
	}
}

func fromCScheme(v C.int) Scheme {
	switch v {
	case C.LCPLT_SCHEME_A:
		return SchemeA
	case C.LCPLT_SCHEME_B:
		return SchemeB
	default:
		return SchemeAuto
	}
}
