//go:build !windows

package gpu

// LoadedDLLPath returns the loaded lcplt_cuda dynamic library path when available.
// On non-Windows platforms, this returns "".
func LoadedDLLPath() string { return "" }
