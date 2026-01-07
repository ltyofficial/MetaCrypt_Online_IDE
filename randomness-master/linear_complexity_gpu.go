package randomness

import (
	"log"
	"os"
	"strconv"
	"strings"
	"sync"

	gpulc "github.com/Trisia/randomness/gpu"
)

const (
	lcpltModeAuto = "auto"
	lcpltModeCPU  = "cpu"
	lcpltModeGPU  = "gpu"
)

type lcpltConfig struct {
	mode    string
	minBits int
	scheme  gpulc.Scheme
}

var (
	lcpltCfg     lcpltConfig
	lcpltCfgOnce sync.Once
)

func getLcpltConfig() lcpltConfig {
	lcpltCfgOnce.Do(func() {
		lcpltCfg = loadLcpltConfig()
	})
	return lcpltCfg
}

func loadLcpltConfig() lcpltConfig {
	cfg := lcpltConfig{
		mode:    lcpltModeAuto,
		minBits: 1_000_000,
		scheme:  gpulc.SchemeAuto,
	}

	if v := strings.ToLower(strings.TrimSpace(os.Getenv("LCPLT_GPU"))); v != "" {
		switch v {
		case lcpltModeCPU:
			cfg.mode = lcpltModeCPU
		case lcpltModeGPU:
			cfg.mode = lcpltModeGPU
		default:
			cfg.mode = lcpltModeAuto
		}
	}

	if v := strings.TrimSpace(os.Getenv("LCPLT_MIN_BITS")); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			cfg.minBits = n
		}
	}

	if v := strings.ToLower(strings.TrimSpace(os.Getenv("LCPLT_SCHEME"))); v != "" {
		switch v {
		case "a":
			cfg.scheme = gpulc.SchemeA
		case "b":
			cfg.scheme = gpulc.SchemeB
		default:
			cfg.scheme = gpulc.SchemeAuto
		}
	}

	return cfg
}

func tryLCPLTGPU(bits []bool, blockLen int) (float64, float64, bool) {
	if !gpulc.Supported() {
		log.Printf("[lcplt] GPU not supported (cgo)")
		return 0, 0, false
	}

	cfg := getLcpltConfig()
	usable := (len(bits) / blockLen) * blockLen
	if usable == 0 {
		return 0, 0, false
	}

	if cfg.mode == lcpltModeCPU {
		log.Printf("[lcplt] GPU disabled by config")
		return 0, 0, false
	}

	log.Printf("[lcplt] cfg mode=%s minBits=%d usable=%d", cfg.mode, cfg.minBits, usable)
	if cfg.mode == lcpltModeGPU || (cfg.mode == lcpltModeAuto && usable >= cfg.minBits) {
		if p := gpulc.LoadedDLLPath(); p != "" {
			log.Printf("[lcplt] loaded dll: %s", p)
		}
		res, err := gpulc.LinearComplexity(bits[:usable], blockLen, cfg.scheme)
		if err != nil {
			log.Printf("[lcplt] GPU fallback: %v", err)
			return 0, 0, false
		}
		log.Printf("[lcplt] TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f block=%d bits=%d", res.Timings.TotalMs, res.Timings.H2D, res.Timings.Kernel, res.Timings.D2H, blockLen, usable)
		return res.P, res.Q, true
	}

	return 0, 0, false
}

func tryLCPLTGPUBytes(data []byte, blockLen int) (float64, float64, bool) {
	if !gpulc.Supported() {
		log.Printf("[lcplt] GPU not supported (cgo)")
		return 0, 0, false
	}

	totalBits := len(data) * 8
	usable := (totalBits / blockLen) * blockLen
	if usable == 0 {
		return 0, 0, false
	}

	cfg := getLcpltConfig()
	if cfg.mode == lcpltModeCPU {
		log.Printf("[lcplt] GPU disabled by config")
		return 0, 0, false
	}

	log.Printf("[lcplt] cfg mode=%s minBits=%d usable=%d", cfg.mode, cfg.minBits, usable)
	if cfg.mode == lcpltModeGPU || (cfg.mode == lcpltModeAuto && usable >= cfg.minBits) {
		if p := gpulc.LoadedDLLPath(); p != "" {
			log.Printf("[lcplt] loaded dll: %s", p)
		}
		res, err := gpulc.LinearComplexityBytes(data, usable, blockLen, cfg.scheme)
		if err != nil {
			log.Printf("[lcplt] GPU fallback (bytes): %v", err)
			return 0, 0, false
		}
		log.Printf("[lcplt] TIMINGS total=%.3f h2d=%.3f kernel=%.3f d2h=%.3f block=%d bits=%d", res.Timings.TotalMs, res.Timings.H2D, res.Timings.Kernel, res.Timings.D2H, blockLen, usable)
		return res.P, res.Q, true
	}

	return 0, 0, false
}
