package main

import (
	"crypto/rand"
	"fmt"
	"syscall"
	"unsafe"
)

func formatErr(e syscall.Errno) string {
	const FORMAT_MESSAGE_FROM_SYSTEM = 0x00001000
	buf := make([]uint16, 1024)
	n, _ := syscall.FormatMessage(FORMAT_MESSAGE_FROM_SYSTEM, 0, uint32(e), 0, buf, nil)
	return syscall.UTF16ToString(buf[:n])
}

func main() {
	dllPath := `C:\Users\FFH\Desktop\metacrypto\metacrypt_server\randomness-master\gpu\bin\lcplt_cuda.dll`
	mod, err := syscall.LoadDLL(dllPath)
	if err != nil {
		if errno, ok := err.(syscall.Errno); ok {
			fmt.Println("LoadDLL errno:", errno, formatErr(errno))
		} else {
			fmt.Println("LoadDLL err:", err)
		}
		return
	}
	defer mod.Release()
	proc, err := mod.FindProc("lcplt_run")
	if err != nil {
		fmt.Println("FindProc lcplt_run err:", err)
		return
	}
	fmt.Println("Resolved lcplt_run at", uintptr(unsafe.Pointer(proc.Addr())))

	base := `C:\Users\FFH\Desktop\metacrypto\metacrypt_server\randomness-master\gpu\bin\`
	deps := []string{
		"cudart64_12.dll",
		"cublas64_12.dll",
		"cublasLt64_12.dll",
		"curand64_10.dll",
		"cufft64_11.dll",
		"nvrtc64_120_0.dll",
		"nvrtc-builtins64_129.dll",
	}
	for _, n := range deps {
		p := base + n
		if _, err := syscall.LoadDLL(p); err != nil {
			if e, ok := err.(syscall.Errno); ok {
				fmt.Println("LoadDLL", n, "errno:", e, formatErr(e))
			} else {
				fmt.Println("LoadDLL", n, "err:", err)
			}
		} else {
			fmt.Println("Loaded", n)
		}
	}

	buf := make([]byte, 125000)
	_, _ = rand.Read(buf)
	bitLen := len(buf) * 8
	blockLen := 500
	usable := (bitLen / blockLen) * blockLen
	if usable == 0 {
		fmt.Println("usable=0")
		return
	}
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

	type timings struct {
		TotalMs  float64
		H2DMs    float64
		KernelMs float64
		D2HMs    float64
	}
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
		uintptr(uintptr(blockLen)),
		uintptr(uintptr(0)),
		uintptr(unsafe.Pointer(st)),
	)
	if rc != 0 {
		perr, _ := mod.FindProc("lcplt_get_last_error")
		if perr != nil {
			s, _, _ := perr.Call()
			if s != 0 {
				fmt.Println("lcplt_get_last_error:", syscall.UTF16ToString((*[1 << 20]uint16)(unsafe.Pointer(s))[:]))
			}
		}
		fmt.Println("lcplt_run rc:", rc)
		return
	}
	fmt.Printf("TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f P=%.5f Q=%.5f\n", st.Timings.TotalMs, st.Timings.H2DMs, st.Timings.KernelMs, st.Timings.D2HMs, st.PValue, st.QValue)
}
