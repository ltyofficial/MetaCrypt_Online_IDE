#include "statistics.h"

#include <cmath>

#include "kernel_host.h"
#include "math_utils.h"

namespace lcplt {

namespace {
constexpr double PI_EXPECTED[7] = {0.010417, 0.03125, 0.12500, 0.5000, 0.25000, 0.06250, 0.020833};

double compute_miu(int m) {
    const double parity = (m % 2 == 0) ? 1.0 : -1.0;
    return static_cast<double>(m) / 2.0 + (9.0 + parity) / 36.0 -
           (static_cast<double>(m) / 3.0 + 2.0 / 9.0) / std::pow(2.0, static_cast<double>(m));
}

int bucket_index(double T) {
    if (T <= -2.5) return 0;
    if (T <= -1.5) return 1;
    if (T <= -0.5) return 2;
    if (T <= 0.5) return 3;
    if (T <= 1.5) return 4;
    if (T <= 2.5) return 5;
    return 6;
}
}  // namespace

std::array<double, 7> default_histogram() {
    std::array<double, 7> hist{};
    hist.fill(0.0);
    return hist;
}

int compute_statistics(const std::vector<int>& complexities,
                       int block_length,
                       lcplt_stats* stats) {
    if (complexities.empty()) {
        set_last_error("no complexities provided");
        return -1;
    }

    auto hist = default_histogram();
    const double parity = (block_length % 2 == 0) ? 1.0 : -1.0;
    const double miu = compute_miu(block_length);

    for (int L : complexities) {
        double T = parity * (static_cast<double>(L) - miu) + 2.0 / 9.0;
        hist[bucket_index(T)] += 1.0;
    }

    const double N = static_cast<double>(complexities.size());
    double V = 0.0;
    for (int i = 0; i < 7; ++i) {
        const double expected = N * PI_EXPECTED[i];
        const double diff = hist[i] - expected;
        V += (diff * diff) / expected;
    }

    const double p = chi_square_pvalue(V);
    if (stats) {
        stats->p_value = p;
        stats->q_value = p;
        for (int i = 0; i < 7; ++i) {
            stats->histogram[i] = hist[i];
        }
    }

    return 0;
}

}  // namespace lcplt
