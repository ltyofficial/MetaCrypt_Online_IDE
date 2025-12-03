#pragma once

#include <cstddef>

namespace lcplt {

double igam(double a, double x);
double igamc(double a, double x);
double log_gamma(double x);

double chi_square_pvalue(double v);

}  // namespace lcplt
