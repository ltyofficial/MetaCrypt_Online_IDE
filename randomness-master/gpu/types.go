package gpu

import "errors"

// Scheme defines the CUDA scheduling strategy hints exposed by lcplt.
type Scheme int

const (
	SchemeAuto Scheme = iota
	SchemeA
	SchemeB
)

// Timings keeps track of kernel timing statistics returned by lcplt.
type Timings struct {
	TotalMs float64
	H2D     float64
	Kernel  float64
	D2H     float64
}

// Result mirrors the lcplt_stats payload from the CUDA library.
type Result struct {
	BitLength       int
	BlockLength     int
	RequestedScheme Scheme
	Scheme          Scheme
	ThreadsPerBlock int
	WordsPerThread  int
	P               float64
	Q               float64
	Histogram       [7]float64
	Timings         Timings
}

// ErrInsufficientBits indicates the payload cannot form a full block.
var ErrInsufficientBits = errors.New("lcplt: insufficient bits for requested block length")
