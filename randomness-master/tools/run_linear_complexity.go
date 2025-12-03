package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"time"

	randomness "github.com/Trisia/randomness"
)

func main() {
	file := flag.String("file", "", "path to binary stream")
	blockLen := flag.Int("block", 500, "block length m")
	jsonOut := flag.Bool("json", false, "emit JSON output")
	flag.Parse()

	if *file == "" {
		fmt.Fprintln(os.Stderr, "missing --file")
		os.Exit(2)
	}
	if *blockLen <= 0 {
		fmt.Fprintln(os.Stderr, "block length must be positive")
		os.Exit(2)
	}

	payload, err := os.ReadFile(*file)
	if err != nil {
		fmt.Fprintf(os.Stderr, "failed to read %s: %v\n", *file, err)
		os.Exit(1)
	}
	if len(payload) == 0 {
		fmt.Fprintln(os.Stderr, "input file is empty")
		os.Exit(1)
	}

	start := time.Now()
	p, q := randomness.LinearComplexityTestBytes(payload, *blockLen)
	elapsed := time.Since(start)

	result := map[string]interface{}{
		"file":        *file,
		"bytes":       len(payload),
		"bit_length":  len(payload) * 8,
		"block":       *blockLen,
		"p_value":     p,
		"q_value":     q,
		"duration_ms": float64(elapsed.Microseconds()) / 1000.0,
	}

	if *jsonOut {
		enc := json.NewEncoder(os.Stdout)
		enc.SetIndent("", "  ")
		if err := enc.Encode(result); err != nil {
			fmt.Fprintf(os.Stderr, "failed to encode JSON: %v\n", err)
			os.Exit(1)
		}
		return
	}

	fmt.Printf("File: %s\n", *file)
	fmt.Printf("Block length: %d\n", *blockLen)
	fmt.Printf("P-value: %.6f, Q-value: %.6f\n", p, q)
	fmt.Printf("Duration: %.3f ms\n", float64(elapsed.Microseconds())/1000.0)
}
