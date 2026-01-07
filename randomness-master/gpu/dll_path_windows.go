//go:build windows

package gpu

import (
	"syscall"
	"unicode/utf16"
	"unsafe"
)

// LoadedDLLPath returns the full path of the currently loaded lcplt_cuda.dll
// in the current process, or "" if it isn't loaded.
func LoadedDLLPath() string {
	modName, _ := syscall.UTF16PtrFromString("lcplt_cuda.dll")
	k32 := syscall.NewLazyDLL("kernel32.dll")
	getModuleHandleW := k32.NewProc("GetModuleHandleW")
	getModuleFileNameW := k32.NewProc("GetModuleFileNameW")

	h, _, _ := getModuleHandleW.Call(uintptr(unsafe.Pointer(modName)))
	if h == 0 {
		return ""
	}

	buf := make([]uint16, 1024)
	n, _, _ := getModuleFileNameW.Call(h, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 {
		return ""
	}
	return string(utf16.Decode(buf[:n]))
}
