//go:build windows
// +build windows

package main

import (
	"fmt"
	"log"
	"os"
	"syscall"
	"unsafe"

	gpulc "github.com/Trisia/randomness/gpu"
)

// gpuDebugDirectCall calls GPU linear complexity via Windows DLL
// Only available on Windows platform
func gpuDebugDirectCall(buf []byte, df *os.File) {
	os.Setenv("LCPLT_GPU", "gpu")
	os.Setenv("LCPLT_MIN_BITS", "0")
	fmt.Fprintf(df, "MARKER before GPU call\n")
	fmt.Fprintf(df, "gpu.Supported=%v\n", gpulc.Supported())
	if res, err := gpulc.LinearComplexityBytes(buf, len(buf)*8, 500, gpulc.SchemeAuto); err == nil {
		fmt.Fprintf(df, "TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f block=%d bits=%d\n", res.Timings.TotalMs, res.Timings.H2D, res.Timings.Kernel, res.Timings.D2H, 500, len(buf)*8)
	} else {
		fmt.Fprintf(df, "GPU debug call error: %v\n", err)
	}

	dll, derr := syscall.LoadDLL("lcplt_cuda.dll")
	if derr == nil {
		proc, perr := dll.FindProc("lcplt_run")
		if perr == nil {
			bitLen := len(buf) * 8
			usable := (bitLen / 500) * 500
			words := (usable + 63) / 64
			packed := make([]uint64, words)
			for i := 0; i < usable; i++ {
				b := i >> 3
				bit := 7 - (i & 7)
				if (buf[b]>>bit)&1 == 1 {
					w := i >> 6
					off := uint(i & 63)
					packed[w] |= 1 << off
				}
			}
			type timings struct{ TotalMs, H2DMs, KernelMs, D2HMs float64 }
			type stats struct {
				PValue          float64
				QValue          float64
				Histogram       [7]float64
				Timings         timings
				Scheme          int32
				ThreadsPerBlock int32
				WordsPerThread  int32
			}
			st := &stats{}
			rc, _, _ := proc.Call(
				uintptr(unsafe.Pointer(&packed[0])),
				uintptr(uint64(usable)),
				uintptr(uintptr(500)),
				uintptr(uintptr(0)),
				uintptr(unsafe.Pointer(st)),
			)
			if rc == 0 {
				fmt.Fprintf(df, "SYS TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f block=%d bits=%d\n", st.Timings.TotalMs, st.Timings.H2DMs, st.Timings.KernelMs, st.Timings.D2HMs, 500, usable)
				log.Printf("[lcplt] SYS TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f block=%d bits=%d", st.Timings.TotalMs, st.Timings.H2DMs, st.Timings.KernelMs, st.Timings.D2HMs, 500, usable)
			} else {
				fmt.Fprintf(df, "SYS call failed rc=%d\n", rc)
				log.Printf("[lcplt] SYS call failed rc=%d", rc)
			}
		}
	}
}
