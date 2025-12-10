package main

import (
	"crypto/rand"
	"fmt"
	"os"

	gpulc "github.com/Trisia/randomness/gpu"
)

func main() {
	// 配置环境变量以强制使用 GPU
	os.Setenv("LCPLT_GPU", "gpu")
	os.Setenv("LCPLT_MIN_BITS", "0")

	// 生成 1e6 比特（125000 字节）随机数据
	nbytes := 125000
	buf := make([]byte, nbytes)
	_, _ = rand.Read(buf)

	// 调用 GPU 线性复杂度，块长 500
	res, err := gpulc.LinearComplexityBytes(buf, nbytes*8, 500, gpulc.SchemeAuto)
	if err != nil {
		fmt.Println("ERR:", err)
		return
	}
	fmt.Printf("TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f P=%.5f Q=%.5f\n", res.Timings.TotalMs, res.Timings.H2D, res.Timings.Kernel, res.Timings.D2H, res.P, res.Q)
}
