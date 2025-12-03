#pragma once

#include <array>
#include <vector>

#include "lcplt/api.h"

namespace lcplt {

std::array<double, 7> default_histogram();

int compute_statistics(const std::vector<int>& complexities,
					   int block_length,
					   lcplt_stats* stats);

}
