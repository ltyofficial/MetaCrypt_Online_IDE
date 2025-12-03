#include <pybind11/pybind11.h>
#include <pybind11/stl.h>

#include <stdexcept>
#include <vector>

#include "lcplt/api.h"

namespace py = pybind11;
using namespace pybind11::literals;

namespace {

std::vector<uint64_t> pack_bytes(const std::string& raw, std::size_t bit_length) {
    const std::size_t total_bits = raw.size() * 8;
    if (bit_length > total_bits) {
        throw std::invalid_argument("bit_length exceeds payload size");
    }
    const std::size_t word_count = (bit_length + 63) / 64;
    std::vector<uint64_t> out(word_count, 0);
    for (std::size_t bit_index = 0; bit_index < bit_length; ++bit_index) {
        const std::size_t byte_index = bit_index / 8;
        const std::size_t bit_in_byte = bit_index % 8;
        const auto byte_val = static_cast<unsigned char>(raw[byte_index]);
        const int bit_value = (byte_val >> (7 - bit_in_byte)) & 0x1;
        const std::size_t word = bit_index >> 6;
        const std::size_t offset = bit_index & 63ULL;
        out[word] |= static_cast<uint64_t>(bit_value) << offset;
    }
    return out;
}

py::dict run_internal(const std::vector<uint64_t>& buffer,
                      std::size_t bit_length,
                      int block_length,
                      int scheme) {
    lcplt_stats stats{};
    int code = lcplt_run(buffer.data(), bit_length, block_length, scheme, &stats);
    if (code != 0) {
        throw std::runtime_error(lcplt_get_last_error());
    }

    py::dict result;
    result["p_value"] = stats.p_value;
    result["q_value"] = stats.q_value;
    result["histogram"] = std::vector<double>(stats.histogram, stats.histogram + 7);
    result["timings"] = py::dict(
        "total_ms"_a = stats.timings.total_ms,
        "h2d_ms"_a = stats.timings.h2d_ms,
        "kernel_ms"_a = stats.timings.kernel_ms,
        "d2h_ms"_a = stats.timings.d2h_ms);
    return result;
}

py::dict run_stub(std::size_t bit_length, int block_length, int scheme) {
    std::vector<uint64_t> buffer((bit_length + 63) / 64, 0);
    return run_internal(buffer, bit_length, block_length, scheme);
}

py::dict run_bytes(py::bytes data,
                   int block_length,
                   int scheme,
                   py::object bit_length_override) {
    std::string raw = data;
    const std::size_t total_bits = raw.size() * 8;
    std::size_t bit_length = total_bits;
    if (!bit_length_override.is_none()) {
        bit_length = bit_length_override.cast<std::size_t>();
        if (bit_length == 0 || bit_length > total_bits) {
            throw std::invalid_argument("invalid bit_length override");
        }
    }
    auto packed = pack_bytes(raw, bit_length);
    return run_internal(packed, bit_length, block_length, scheme);
}

}  // namespace

PYBIND11_MODULE(lcplt_py, m) {
    m.doc() = "LC-PLT CUDA accelerated detector (placeholder build)";

    m.attr("LCPLT_SCHEME_AUTO") = py::int_(static_cast<int>(LCPLT_SCHEME_AUTO));
    m.attr("LCPLT_SCHEME_A") = py::int_(static_cast<int>(LCPLT_SCHEME_A));
    m.attr("LCPLT_SCHEME_B") = py::int_(static_cast<int>(LCPLT_SCHEME_B));

    m.def("run_stub", &run_stub,
        py::arg("bit_length"),
        py::arg("block_length") = 500,
        py::arg("scheme") = static_cast<int>(LCPLT_SCHEME_AUTO),
        "Run LC-PLT with a zeroed buffer to validate the pipeline");

    m.def("run_bytes", &run_bytes,
        py::arg("data"),
        py::arg("block_length") = 500,
        py::arg("scheme") = static_cast<int>(LCPLT_SCHEME_AUTO),
        py::arg("bit_length") = py::none(),
        "Execute LC-PLT on arbitrary bytes, optionally overriding bit length");
}
