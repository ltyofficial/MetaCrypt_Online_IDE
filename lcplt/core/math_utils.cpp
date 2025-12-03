#include "math_utils.h"

#include <cmath>

namespace lcplt {

namespace {
constexpr double MAXLOG = 7.09782712893383996732224e2;  // log(MAXNUM)
constexpr double BIGINV = 2.22044604925031308085e-16;
constexpr double BIG = 4.503599627370496e15;
constexpr double MACHEP = 1.11022302462515654042e-16;
}  // namespace

double log_gamma(double x) {
    return std::lgamma(x);
}

double igam(double a, double x) {
    double ans, ax, c, r;

    if ((x <= 0.0) || (a <= 0.0)) {
        return 0.0;
    }

    if ((x > 1.0) && (x > a)) {
        return 1.0 - igamc(a, x);
    }

    ax = a * std::log(x) - x - log_gamma(a);
    if (ax < -MAXLOG) {
        return 0.0;
    }
    ax = std::exp(ax);

    r = a;
    c = 1.0;
    ans = 1.0;

    for (;;) {
        r += 1.0;
        c *= x / r;
        ans += c;
        if (!(c / ans > MACHEP)) {
            break;
        }
    }

    return ans * ax / a;
}

double igamc(double a, double x) {
    double ans, ax, c, yc, r, t, y, z;
    double pk, pkm1, pkm2, qk, qkm1, qkm2;

    if ((x <= 0.0) || (a <= 0.0)) {
        return 1.0;
    }

    if ((x < 1.0) || (x < a)) {
        return 1.0 - igam(a, x);
    }

    ax = a * std::log(x) - x - log_gamma(a);
    if (ax < -MAXLOG) {
        return 0.0;
    }
    ax = std::exp(ax);

    y = 1.0 - a;
    z = x + y + 1.0;
    c = 0.0;
    pkm2 = 1.0;
    qkm2 = x;
    pkm1 = x + 1.0;
    qkm1 = z * x;
    ans = pkm1 / qkm1;

    for (;;) {
        c += 1.0;
        y += 1.0;
        z += 2.0;
        yc = y * c;
        pk = pkm1 * z - pkm2 * yc;
        qk = qkm1 * z - qkm2 * yc;
        if (qk != 0.0) {
            r = pk / qk;
            t = std::fabs((ans - r) / r);
            ans = r;
        } else {
            t = 1.0;
        }
        pkm2 = pkm1;
        pkm1 = pk;
        qkm2 = qkm1;
        qkm1 = qk;
        if (std::fabs(pk) > BIG) {
            pkm2 *= BIGINV;
            pkm1 *= BIGINV;
            qkm2 *= BIGINV;
            qkm1 *= BIGINV;
        }
        if (!(t > MACHEP)) {
            break;
        }
    }

    return ans * ax;
}

double chi_square_pvalue(double v) {
    return igamc(3.0, v / 2.0);
}

}  // namespace lcplt
