//go:build !cgo

package gpu

import "errors"

var errCGODisabled = errors.New("lcplt: cgo disabled")

// LinearComplexity always fails when cgo is disabled.
func LinearComplexity(bits []bool, blockLen int, scheme Scheme) (*Result, error) {
	return nil, errCGODisabled
}

// LinearComplexityBytes always fails when cgo is disabled.
func LinearComplexityBytes(data []byte, bitLength int, blockLen int, scheme Scheme) (*Result, error) {
	return nil, errCGODisabled
}

// Supported reports cgo availability for the lcplt backend.
func Supported() bool {
	return false
}
