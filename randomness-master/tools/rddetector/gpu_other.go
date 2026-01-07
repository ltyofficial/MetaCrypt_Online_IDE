//go:build !windows
// +build !windows

package main

import (
"os"
)

// gpuDebugDirectCall is a no-op on non-Windows platforms
// Linux/Docker environment does not support direct DLL calls
func gpuDebugDirectCall(buf []byte, df *os.File) {
// Non-Windows platform: skip GPU DLL call
// Will use pure CPU version for linear complexity test
}
