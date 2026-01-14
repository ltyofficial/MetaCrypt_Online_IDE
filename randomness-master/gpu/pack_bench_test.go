//go:build cgo

package gpu

import (
	"math/rand"
	"testing"
)

// BenchmarkPackBytes benchmarks the original packBytes implementation
func BenchmarkPackBytes_1M(b *testing.B) {
	data := make([]byte, 125000) // 1M bits
	rand.Read(data)
	bitLen := 1000000

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = packBytes(data, bitLen)
	}
}

func BenchmarkPackBytes_10M(b *testing.B) {
	data := make([]byte, 1250000) // 10M bits
	rand.Read(data)
	bitLen := 10000000

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = packBytes(data, bitLen)
	}
}

func BenchmarkPackBytes_100M(b *testing.B) {
	data := make([]byte, 12500000) // 100M bits
	rand.Read(data)
	bitLen := 100000000

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = packBytes(data, bitLen)
	}
}

// BenchmarkPackBytesFast benchmarks the optimized implementation
func BenchmarkPackBytesFast_1M(b *testing.B) {
	data := make([]byte, 125000) // 1M bits
	rand.Read(data)
	bitLen := 1000000

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = packBytesFast(data, bitLen)
	}
}

func BenchmarkPackBytesFast_10M(b *testing.B) {
	data := make([]byte, 1250000) // 10M bits
	rand.Read(data)
	bitLen := 10000000

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = packBytesFast(data, bitLen)
	}
}

func BenchmarkPackBytesFast_100M(b *testing.B) {
	data := make([]byte, 12500000) // 100M bits
	rand.Read(data)
	bitLen := 100000000

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = packBytesFast(data, bitLen)
	}
}

// TestPackBytesCorrectness verifies that packBytesFast produces identical results
func TestPackBytesCorrectness(t *testing.T) {
	testCases := []int{64, 128, 500, 1000, 8000, 10000, 100000}

	for _, bitLen := range testCases {
		data := make([]byte, (bitLen+7)/8)
		rand.Read(data)

		original := packBytes(data, bitLen)
		optimized := packBytesFast(data, bitLen)

		if len(original) != len(optimized) {
			t.Errorf("bitLen=%d: length mismatch: original=%d, optimized=%d",
				bitLen, len(original), len(optimized))
			continue
		}

		for i := range original {
			if original[i] != optimized[i] {
				t.Errorf("bitLen=%d: word %d mismatch: original=%064b, optimized=%064b",
					bitLen, i, original[i], optimized[i])
				break
			}
		}
	}
}

// TestPackBytesEdgeCases tests edge cases
func TestPackBytesEdgeCases(t *testing.T) {
	// Empty input
	if r := packBytesFast(nil, 0); r != nil {
		t.Errorf("expected nil for empty input, got %v", r)
	}

	// Single bit
	data := []byte{0x80} // 1000 0000
	result := packBytesFast(data, 1)
	if len(result) != 1 || result[0] != 1 {
		t.Errorf("single bit test failed: %v", result)
	}

	// 63 bits (not aligned)
	data = make([]byte, 8)
	for i := range data {
		data[i] = 0xFF
	}
	result = packBytesFast(data, 63)
	expected := uint64((1 << 63) - 1) // 63 ones
	if result[0] != expected {
		t.Errorf("63 bits test failed: got %064b, expected %064b", result[0], expected)
	}

	// 65 bits (crosses word boundary)
	data = make([]byte, 9)
	for i := range data {
		data[i] = 0xFF
	}
	result = packBytesFast(data, 65)
	if len(result) != 2 {
		t.Errorf("65 bits should produce 2 words, got %d", len(result))
	}
}
