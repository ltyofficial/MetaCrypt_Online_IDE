// overhead_profiler - Fine-grained profiling tool for LCPLT GPU overhead analysis
//
// This tool measures the breakdown of time spent in various stages of GPU-accelerated
// linear complexity testing, distinguishing between cold start (first call) and warm
// start (subsequent calls) scenarios.
//
// Usage:
//
//	go build -o overhead_profiler.exe ./tools/overhead_profiler
//	./overhead_profiler.exe --file data.bin --block 500 --runs 5
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"time"
	"unsafe"
)

// TimingResult holds the timing breakdown for a single run
type TimingResult struct {
	RunIndex     int     `json:"runIndex"`
	IsColdStart  bool    `json:"isColdStart"`
	WallMs       float64 `json:"wallMs"`
	DLLLoadMs    float64 `json:"dllLoadMs,omitempty"`
	BitPackMs    float64 `json:"bitPackMs"`
	GPUCallMs    float64 `json:"gpuCallMs"`
	H2DMs        float64 `json:"h2dMs"`
	KernelMs     float64 `json:"kernelMs"`
	D2HMs        float64 `json:"d2hMs"`
	GPUSumMs     float64 `json:"gpuSumMs"`
	OverheadMs   float64 `json:"overheadMs"`
	ResultConvMs float64 `json:"resultConvMs"`
	PValue       float64 `json:"pValue"`
	QValue       float64 `json:"qValue"`
}

// ProfileSummary aggregates statistics across multiple runs
type ProfileSummary struct {
	InputFile       string          `json:"inputFile"`
	InputBytes      int             `json:"inputBytes"`
	UsableBits      int             `json:"usableBits"`
	BlockLength     int             `json:"blockLength"`
	NumBlocks       int             `json:"numBlocks"`
	NumRuns         int             `json:"numRuns"`
	ColdStart       *TimingResult   `json:"coldStart"`
	WarmStartAvg    *TimingResult   `json:"warmStartAvg"`
	WarmStartRuns   []*TimingResult `json:"warmStartRuns"`
	SpeedupColdWarm float64         `json:"speedupColdWarm"`
	Timestamp       string          `json:"timestamp"`
	GoVersion       string          `json:"goVersion"`
	OS              string          `json:"os"`
	Arch            string          `json:"arch"`
}

// lcpltStats mirrors the C struct returned by lcplt_run
type lcpltStats struct {
	PValue          float64
	QValue          float64
	Histogram       [7]float64
	TotalMs         float64
	H2DMs           float64
	KernelMs        float64
	D2HMs           float64
	Scheme          int32
	ThreadsPerBlock int32
	WordsPerThread  int32
}

var (
	dllHandle *syscall.DLL
	procRun   *syscall.Proc
)

func main() {
	file := flag.String("file", "", "path to binary stream file")
	block := flag.Int("block", 500, "block length m")
	runs := flag.Int("runs", 5, "number of runs (first is cold start)")
	dll := flag.String("dll", "", "optional path to lcplt_cuda.dll")
	output := flag.String("output", "", "output JSON file path (default: stdout)")
	flag.Parse()

	if *file == "" {
		fmt.Fprintln(os.Stderr, "Error: --file is required")
		flag.Usage()
		os.Exit(2)
	}

	// Read input file
	data, err := os.ReadFile(*file)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error reading file: %v\n", err)
		os.Exit(1)
	}

	bitLen := len(data) * 8
	usable := (bitLen / *block) * *block
	if usable == 0 {
		fmt.Fprintln(os.Stderr, "Error: not enough bits for even one block")
		os.Exit(1)
	}

	dllPath := *dll
	if dllPath == "" {
		// Default: look in gpu/bin relative to working directory
		abs, _ := filepath.Abs(filepath.Join("gpu", "bin", "lcplt_cuda.dll"))
		dllPath = abs
	}

	summary := &ProfileSummary{
		InputFile:     *file,
		InputBytes:    len(data),
		UsableBits:    usable,
		BlockLength:   *block,
		NumBlocks:     usable / *block,
		NumRuns:       *runs,
		WarmStartRuns: make([]*TimingResult, 0),
		Timestamp:     time.Now().Format(time.RFC3339),
		GoVersion:     runtime.Version(),
		OS:            runtime.GOOS,
		Arch:          runtime.GOARCH,
	}

	fmt.Fprintf(os.Stderr, "=== LCPLT Overhead Profiler ===\n")
	fmt.Fprintf(os.Stderr, "File: %s (%d bytes, %d usable bits)\n", *file, len(data), usable)
	fmt.Fprintf(os.Stderr, "Block: %d, Blocks: %d, Runs: %d\n", *block, summary.NumBlocks, *runs)
	fmt.Fprintf(os.Stderr, "DLL: %s\n\n", dllPath)

	for i := 0; i < *runs; i++ {
		isCold := (i == 0)

		result := profileRun(data, usable, *block, dllPath, i, isCold)

		if isCold {
			summary.ColdStart = result
			fmt.Fprintf(os.Stderr, "[Run %d - COLD START]\n", i)
		} else {
			summary.WarmStartRuns = append(summary.WarmStartRuns, result)
			fmt.Fprintf(os.Stderr, "[Run %d - warm]\n", i)
		}

		fmt.Fprintf(os.Stderr, "  Wall:      %8.3f ms\n", result.WallMs)
		if result.DLLLoadMs > 0 {
			fmt.Fprintf(os.Stderr, "  DLL Load:  %8.3f ms\n", result.DLLLoadMs)
		}
		fmt.Fprintf(os.Stderr, "  Bit Pack:  %8.3f ms\n", result.BitPackMs)
		fmt.Fprintf(os.Stderr, "  GPU Call:  %8.3f ms\n", result.GPUCallMs)
		fmt.Fprintf(os.Stderr, "    H2D:     %8.3f ms\n", result.H2DMs)
		fmt.Fprintf(os.Stderr, "    Kernel:  %8.3f ms\n", result.KernelMs)
		fmt.Fprintf(os.Stderr, "    D2H:     %8.3f ms\n", result.D2HMs)
		fmt.Fprintf(os.Stderr, "  GPU Sum:   %8.3f ms\n", result.GPUSumMs)
		fmt.Fprintf(os.Stderr, "  Overhead:  %8.3f ms\n", result.OverheadMs)
		fmt.Fprintf(os.Stderr, "  P-value:   %.12g\n\n", result.PValue)
	}

	// Calculate warm start average
	if len(summary.WarmStartRuns) > 0 {
		avg := &TimingResult{
			RunIndex:    -1,
			IsColdStart: false,
		}
		n := float64(len(summary.WarmStartRuns))
		for _, r := range summary.WarmStartRuns {
			avg.WallMs += r.WallMs / n
			avg.BitPackMs += r.BitPackMs / n
			avg.GPUCallMs += r.GPUCallMs / n
			avg.H2DMs += r.H2DMs / n
			avg.KernelMs += r.KernelMs / n
			avg.D2HMs += r.D2HMs / n
			avg.GPUSumMs += r.GPUSumMs / n
			avg.OverheadMs += r.OverheadMs / n
			avg.ResultConvMs += r.ResultConvMs / n
			avg.PValue += r.PValue / n
			avg.QValue += r.QValue / n
		}
		summary.WarmStartAvg = avg

		if avg.WallMs > 0 && summary.ColdStart != nil {
			summary.SpeedupColdWarm = summary.ColdStart.WallMs / avg.WallMs
		}
	}

	// Print summary
	fmt.Fprintf(os.Stderr, "=== Summary ===\n")
	if summary.ColdStart != nil {
		fmt.Fprintf(os.Stderr, "Cold Start:    Wall=%.3fms  Overhead=%.3fms\n",
			summary.ColdStart.WallMs, summary.ColdStart.OverheadMs)
	}
	if summary.WarmStartAvg != nil {
		fmt.Fprintf(os.Stderr, "Warm Start Avg: Wall=%.3fms  Overhead=%.3fms\n",
			summary.WarmStartAvg.WallMs, summary.WarmStartAvg.OverheadMs)
		fmt.Fprintf(os.Stderr, "Speedup (cold/warm): %.2fx\n", summary.SpeedupColdWarm)
	}

	// Output JSON
	jsonData, _ := json.MarshalIndent(summary, "", "  ")
	if *output != "" {
		err := os.WriteFile(*output, jsonData, 0644)
		if err != nil {
			fmt.Fprintf(os.Stderr, "Error writing output: %v\n", err)
			os.Exit(1)
		}
		fmt.Fprintf(os.Stderr, "\nResults saved to: %s\n", *output)
	} else {
		fmt.Println(string(jsonData))
	}
}

func profileRun(data []byte, usable, blockLen int, dllPath string, runIndex int, isCold bool) *TimingResult {
	result := &TimingResult{
		RunIndex:    runIndex,
		IsColdStart: isCold,
	}

	wallStart := time.Now()

	// 1. DLL Loading (only measure on cold start)
	var dllLoadStart time.Time
	if isCold {
		dllLoadStart = time.Now()
		var err error
		dllHandle, err = syscall.LoadDLL(dllPath)
		if err != nil {
			fmt.Fprintf(os.Stderr, "LoadDLL error: %v\n", err)
			os.Exit(1)
		}
		procRun, err = dllHandle.FindProc("lcplt_run")
		if err != nil {
			fmt.Fprintf(os.Stderr, "FindProc error: %v\n", err)
			os.Exit(1)
		}
		result.DLLLoadMs = float64(time.Since(dllLoadStart).Microseconds()) / 1000.0
	}

	// 2. Bit Packing
	packStart := time.Now()
	packed := packBytes(data, usable)
	result.BitPackMs = float64(time.Since(packStart).Microseconds()) / 1000.0

	// 3. GPU Call
	gpuStart := time.Now()
	st := &lcpltStats{}
	rc, _, _ := procRun.Call(
		uintptr(unsafe.Pointer(&packed[0])),
		uintptr(uint64(usable)),
		uintptr(uintptr(blockLen)),
		uintptr(0), // SchemeAuto
		uintptr(unsafe.Pointer(st)),
	)
	result.GPUCallMs = float64(time.Since(gpuStart).Microseconds()) / 1000.0

	if rc != 0 {
		fmt.Fprintf(os.Stderr, "lcplt_run returned error code: %d\n", rc)
		os.Exit(1)
	}

	// 4. Extract GPU internal timings
	result.H2DMs = st.H2DMs
	result.KernelMs = st.KernelMs
	result.D2HMs = st.D2HMs
	result.GPUSumMs = st.H2DMs + st.KernelMs + st.D2HMs
	result.PValue = st.PValue
	result.QValue = st.QValue

	// 5. Calculate overhead
	// Overhead = GPU Call time - (H2D + Kernel + D2H)
	result.OverheadMs = result.GPUCallMs - result.GPUSumMs
	if result.OverheadMs < 0 {
		result.OverheadMs = 0
	}

	result.WallMs = float64(time.Since(wallStart).Microseconds()) / 1000.0

	return result
}

// bitReverseLUT is a precomputed lookup table for bit reversal
var bitReverseLUT = [256]byte{
	0x00, 0x80, 0x40, 0xc0, 0x20, 0xa0, 0x60, 0xe0,
	0x10, 0x90, 0x50, 0xd0, 0x30, 0xb0, 0x70, 0xf0,
	0x08, 0x88, 0x48, 0xc8, 0x28, 0xa8, 0x68, 0xe8,
	0x18, 0x98, 0x58, 0xd8, 0x38, 0xb8, 0x78, 0xf8,
	0x04, 0x84, 0x44, 0xc4, 0x24, 0xa4, 0x64, 0xe4,
	0x14, 0x94, 0x54, 0xd4, 0x34, 0xb4, 0x74, 0xf4,
	0x0c, 0x8c, 0x4c, 0xcc, 0x2c, 0xac, 0x6c, 0xec,
	0x1c, 0x9c, 0x5c, 0xdc, 0x3c, 0xbc, 0x7c, 0xfc,
	0x02, 0x82, 0x42, 0xc2, 0x22, 0xa2, 0x62, 0xe2,
	0x12, 0x92, 0x52, 0xd2, 0x32, 0xb2, 0x72, 0xf2,
	0x0a, 0x8a, 0x4a, 0xca, 0x2a, 0xaa, 0x6a, 0xea,
	0x1a, 0x9a, 0x5a, 0xda, 0x3a, 0xba, 0x7a, 0xfa,
	0x06, 0x86, 0x46, 0xc6, 0x26, 0xa6, 0x66, 0xe6,
	0x16, 0x96, 0x56, 0xd6, 0x36, 0xb6, 0x76, 0xf6,
	0x0e, 0x8e, 0x4e, 0xce, 0x2e, 0xae, 0x6e, 0xee,
	0x1e, 0x9e, 0x5e, 0xde, 0x3e, 0xbe, 0x7e, 0xfe,
	0x01, 0x81, 0x41, 0xc1, 0x21, 0xa1, 0x61, 0xe1,
	0x11, 0x91, 0x51, 0xd1, 0x31, 0xb1, 0x71, 0xf1,
	0x09, 0x89, 0x49, 0xc9, 0x29, 0xa9, 0x69, 0xe9,
	0x19, 0x99, 0x59, 0xd9, 0x39, 0xb9, 0x79, 0xf9,
	0x05, 0x85, 0x45, 0xc5, 0x25, 0xa5, 0x65, 0xe5,
	0x15, 0x95, 0x55, 0xd5, 0x35, 0xb5, 0x75, 0xf5,
	0x0d, 0x8d, 0x4d, 0xcd, 0x2d, 0xad, 0x6d, 0xed,
	0x1d, 0x9d, 0x5d, 0xdd, 0x3d, 0xbd, 0x7d, 0xfd,
	0x03, 0x83, 0x43, 0xc3, 0x23, 0xa3, 0x63, 0xe3,
	0x13, 0x93, 0x53, 0xd3, 0x33, 0xb3, 0x73, 0xf3,
	0x0b, 0x8b, 0x4b, 0xcb, 0x2b, 0xab, 0x6b, 0xeb,
	0x1b, 0x9b, 0x5b, 0xdb, 0x3b, 0xbb, 0x7b, 0xfb,
	0x07, 0x87, 0x47, 0xc7, 0x27, 0xa7, 0x67, 0xe7,
	0x17, 0x97, 0x57, 0xd7, 0x37, 0xb7, 0x77, 0xf7,
	0x0f, 0x8f, 0x4f, 0xcf, 0x2f, 0xaf, 0x6f, 0xef,
	0x1f, 0x9f, 0x5f, 0xdf, 0x3f, 0xbf, 0x7f, 0xff,
}

// packBytes converts byte array to uint64 array in LSB-first order (optimized)
func packBytes(data []byte, bitLen int) []uint64 {
	if bitLen == 0 || len(data) == 0 {
		return nil
	}

	words := (bitLen + 63) / 64
	out := make([]uint64, words)

	// Process 8 bytes (64 bits) at a time for full words
	fullWords := bitLen / 64
	for w := 0; w < fullWords; w++ {
		baseByteIdx := w * 8
		var word uint64
		for b := 0; b < 8; b++ {
			inputByte := data[baseByteIdx+b]
			reversed := bitReverseLUT[inputByte]
			word |= uint64(reversed) << (b * 8)
		}
		out[w] = word
	}

	// Handle remaining bits (less than 64)
	remainingBits := bitLen % 64
	if remainingBits > 0 {
		lastWordIdx := fullWords
		baseByteIdx := fullWords * 8
		var word uint64

		fullBytesInPartial := remainingBits / 8
		for b := 0; b < fullBytesInPartial; b++ {
			inputByte := data[baseByteIdx+b]
			reversed := bitReverseLUT[inputByte]
			word |= uint64(reversed) << (b * 8)
		}

		partialBits := remainingBits % 8
		if partialBits > 0 {
			lastByteIdx := baseByteIdx + fullBytesInPartial
			if lastByteIdx < len(data) {
				inputByte := data[lastByteIdx]
				for bit := 0; bit < partialBits; bit++ {
					if (inputByte>>(7-bit))&1 == 1 {
						bitPos := fullBytesInPartial*8 + bit
						word |= 1 << bitPos
					}
				}
			}
		}
		out[lastWordIdx] = word
	}

	return out
}
