package main

import (
	"bufio"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	randomness "github.com/Trisia/randomness"
)

type lcpltTimings struct {
	TotalMs  float64
	H2DMs    float64
	KernelMs float64
	D2HMs    float64
}

type lcpltStats struct {
	PValue          float64
	QValue          float64
	Histogram       [7]float64
	Timings         lcpltTimings
	Scheme          int32
	ThreadsPerBlock int32
	WordsPerThread  int32
	// padding to 8-byte alignment happens naturally
}

func main() {
	file := flag.String("file", "", "path to binary stream")
	block := flag.Int("block", 500, "block length m")
	checkN := flag.Int("check", 32, "how many blocks to compare (from start)")
	dll := flag.String("dll", "", "optional absolute path to lcplt_cuda.dll (default: ./gpu/bin/lcplt_cuda.dll)")
	skipCPU := flag.Bool("skip-cpu", false, "skip CPU baseline (useful for very large inputs)")
	flag.Parse()

	if *file == "" {
		fmt.Fprintln(os.Stderr, "missing --file")
		os.Exit(2)
	}
	data, err := os.ReadFile(*file)
	if err != nil {
		fmt.Fprintf(os.Stderr, "read %s: %v\n", *file, err)
		os.Exit(1)
	}
	if *block <= 0 {
		fmt.Fprintln(os.Stderr, "invalid --block")
		os.Exit(2)
	}

	bitLen := len(data) * 8
	usable := (bitLen / *block) * *block
	if usable == 0 {
		fmt.Fprintln(os.Stderr, "usable bits is 0 (file too small?)")
		os.Exit(2)
	}

	dllPath := *dll
	if dllPath == "" {
		abs, _ := filepath.Abs(filepath.Join("gpu", "bin", "lcplt_cuda.dll"))
		dllPath = abs
	}

	// Force DLL load by absolute path to avoid PATH ambiguity.
	mod, err := syscall.LoadDLL(dllPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "LoadDLL %s: %v\n", dllPath, err)
		os.Exit(1)
	}
	defer mod.Release()

	procRun, err := mod.FindProc("lcplt_run")
	if err != nil {
		fmt.Fprintf(os.Stderr, "FindProc lcplt_run: %v\n", err)
		os.Exit(1)
	}

	packed := packBytesLocal(data, usable)
	if len(packed) == 0 {
		fmt.Fprintln(os.Stderr, "packed input is empty")
		os.Exit(2)
	}

	dumpPath := filepath.Join(os.TempDir(), "lcplt_complexities_dump.txt")
	_ = os.Setenv("LCPLT_DEBUG_DUMP_PATH", dumpPath)

	st := &lcpltStats{}
	start := time.Now()
	rc, _, _ := procRun.Call(
		uintptr(unsafe.Pointer(&packed[0])),
		uintptr(uint64(usable)),
		uintptr(uintptr(*block)),
		uintptr(uintptr(0)),
		uintptr(unsafe.Pointer(st)),
	)
	wall := time.Since(start)
	_ = os.Unsetenv("LCPLT_DEBUG_DUMP_PATH")

	fmt.Printf("dll=%s\n", dllPath)
	fmt.Printf("file=%s bytes=%d usable_bits=%d block=%d\n", *file, len(data), usable, *block)
	if rc != 0 {
		fmt.Printf("lcplt_run rc=%d\n", rc)
		if perr, e := mod.FindProc("lcplt_get_last_error"); e == nil && perr != nil {
			p, _, _ := perr.Call()
			if p != 0 {
				// Returned pointer is const char* (UTF-8). Best-effort print.
				fmt.Printf("lcplt_get_last_error: %s\n", cString(p))
			}
		}
		os.Exit(1)
	}

	fmt.Printf("GPU(DLL): P=%.12g Q=%.12g scheme=%d t_total=%.3fms h2d=%.3fms kernel=%.3fms d2h=%.3fms (wall=%.3fms)\n",
		st.PValue, st.QValue, st.Scheme, st.Timings.TotalMs, st.Timings.H2DMs, st.Timings.KernelMs, st.Timings.D2HMs, float64(wall.Microseconds())/1000.0)
	compSum := st.Timings.H2DMs + st.Timings.KernelMs + st.Timings.D2HMs
	overhead := st.Timings.TotalMs - compSum
	if overhead < 0 {
		overhead = 0
	}
	fmt.Printf("GPU timings breakdown: sum(h2d+kernel+d2h)=%.3fms overhead=%.3fms total_ms=%.3fms wall_ms=%.3fms\n",
		compSum, overhead, st.Timings.TotalMs, float64(wall.Microseconds())/1000.0)
	fmt.Printf("GPU histogram: [")
	for i, v := range st.Histogram {
		if i > 0 {
			fmt.Printf(", ")
		}
		fmt.Printf("%.0f", v)
	}
	fmt.Printf("]\n")

	if !*skipCPU {
		// CPU baseline (force CPU path via env, because exported API doesn't expose CPU-only entry).
		prevMode := os.Getenv("LCPLT_GPU")
		_ = os.Setenv("LCPLT_GPU", "cpu")
		cpuStart := time.Now()
		cpuP, cpuQ := randomness.LinearComplexityTestBytes(data, *block)
		cpuWall := time.Since(cpuStart)
		_ = os.Setenv("LCPLT_GPU", prevMode)
		fmt.Printf("CPU: P=%.12g Q=%.12g (wall=%.3fms)\n", cpuP, cpuQ, float64(cpuWall.Microseconds())/1000.0)
		if compSum > 0 {
			fmt.Printf("Speedup(sum_ms): %.2fx (CPU wall / sum(h2d+kernel+d2h))\n", (float64(cpuWall.Microseconds())/1000.0)/compSum)
		}
	} else {
		fmt.Printf("CPU: skipped (--skip-cpu)\n")
	}

	gpuLs, err := readDumpedComplexities(dumpPath)
	if err != nil {
		fmt.Printf("(note) failed to read complexity dump: %v\n", err)
		return
	}

	nBlocksTotal := usable / *block
	k := *checkN
	if k < 0 {
		k = 0
	}
	if k > nBlocksTotal {
		k = nBlocksTotal
	}
	if k > len(gpuLs) {
		k = len(gpuLs)
	}

	mismatch := 0
	firstMismatch := -1
	for b := 0; b < k; b++ {
		cpuL := bmLinearComplexityBlock(data, b*(*block), *block)
		gpuL := gpuLs[b]
		if cpuL != gpuL {
			mismatch++
			if firstMismatch < 0 {
				firstMismatch = b
			}
		}
		fmt.Printf("block %d: CPU_L=%d GPU_L=%d\n", b, cpuL, gpuL)
	}
	fmt.Printf("per-block check (first %d): mismatches=%d\n", k, mismatch)
	if firstMismatch >= 0 {
		fmt.Printf("first mismatch at block=%d\n", firstMismatch)
	}
}

func cString(ptr uintptr) string {
	// Best-effort: read up to 4096 bytes.
	const max = 4096
	buf := make([]byte, 0, 256)
	for i := 0; i < max; i++ {
		b := *(*byte)(unsafe.Pointer(ptr + uintptr(i)))
		if b == 0 {
			break
		}
		buf = append(buf, b)
	}
	return string(buf)
}

func readDumpedComplexities(path string) ([]int, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	out := make([]int, 0, 256)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}
		if strings.HasPrefix(line, "block_length=") {
			continue
		}
		v, err := strconv.Atoi(line)
		if err != nil {
			continue
		}
		out = append(out, v)
	}
	if err := scanner.Err(); err != nil {
		return nil, err
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("no complexities parsed from %s", path)
	}
	return out, nil
}

func bmLinearComplexityBlock(data []byte, bitOffset int, m int) int {
	N := 0
	L := 0
	mIdx := -1
	B := make([]int, m)
	C := make([]int, m)
	P := make([]int, m)
	T := make([]int, m)
	C[0] = 1
	B[0] = 1

	for N < m {
		d := getBit(data, bitOffset+N)
		for i := 1; i <= L; i++ {
			d += C[i] * getBit(data, bitOffset+N-i)
		}
		d &= 1

		if d == 1 {
			copy(T, C)
			for i := 0; i < m; i++ {
				P[i] = 0
			}
			shift := N - mIdx
			for j := 0; j < m; j++ {
				if B[j] == 1 {
					k := j + shift
					if k >= 0 && k < m {
						P[k] = 1
					}
				}
			}
			for i := 0; i < m; i++ {
				C[i] = (C[i] + P[i]) & 1
			}
			if L <= N/2 {
				L = N + 1 - L
				mIdx = N
				copy(B, T)
			}
		}

		N++
	}
	return L
}

func getBit(data []byte, bitIndex int) int {
	byteIdx := bitIndex >> 3
	bitInByte := 7 - (bitIndex & 7)
	return int((data[byteIdx] >> bitInByte) & 1)
}

func packBytesLocal(data []byte, bitLen int) []uint64 {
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

// Keep io imported if future expansions need it.
var _ = io.EOF
