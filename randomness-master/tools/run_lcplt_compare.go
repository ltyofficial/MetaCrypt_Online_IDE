package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
)

type runStats struct {
	File       string  `json:"file"`
	Bytes      int     `json:"bytes"`
	BitLength  int     `json:"bit_length"`
	Block      int     `json:"block"`
	PValue     float64 `json:"p_value"`
	QValue     float64 `json:"q_value"`
	DurationMs float64 `json:"duration_ms"`
}

func main() {
	file := flag.String("file", "", "path to binary stream")
	block := flag.Int("block", 500, "block length m")
	flag.Parse()

	if *file == "" {
		fmt.Fprintln(os.Stderr, "missing --file")
		os.Exit(2)
	}

	abs, err := filepath.Abs(*file)
	if err == nil {
		*file = abs
	}

	fmt.Printf("Comparing LC-PLT results for %s (m=%d)\n", *file, *block)

	cpu, err := runMode("cpu", *file, *block)
	if err != nil {
		fmt.Fprintf(os.Stderr, "CPU run failed: %v\n", err)
		os.Exit(1)
	}
	fmt.Printf("CPU  -> P=%.6f Q=%.6f time=%.3f ms\n", cpu.PValue, cpu.QValue, cpu.DurationMs)

	gpu, err := runMode("gpu", *file, *block)
	if err != nil {
		fmt.Fprintf(os.Stderr, "GPU run failed: %v\n", err)
		os.Exit(1)
	}
	fmt.Printf("GPU  -> P=%.6f Q=%.6f time=%.3f ms\n", gpu.PValue, gpu.QValue, gpu.DurationMs)

	speedup := cpu.DurationMs / gpu.DurationMs
	fmt.Printf("Speedup: %.2fx (CPU %.3f ms / GPU %.3f ms)\n", speedup, cpu.DurationMs, gpu.DurationMs)
}

func runMode(mode, file string, block int) (*runStats, error) {
	args := []string{
		"run",
		"./tools/run_linear_complexity.go",
		"-file", file,
		"-block", strconv.Itoa(block),
		"-json",
	}
	cmd := exec.Command("go", args...)
	cmd.Env = append(os.Environ(), "LCPLT_GPU="+mode, "LCPLT_MIN_BITS=0")
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("mode %s: %v: %s", mode, err, stderr.String())
	}

	var res runStats
	if err := json.Unmarshal(stdout.Bytes(), &res); err != nil {
		return nil, fmt.Errorf("mode %s: invalid JSON output: %w", mode, err)
	}
	return &res, nil
}
