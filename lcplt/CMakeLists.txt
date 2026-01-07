cmake_minimum_required(VERSION 3.25)
project(lcplt LANGUAGES CXX CUDA)

option(LCPLT_BUILD_PYTHON "构建 pybind11 扩展" ON)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CUDA_STANDARD 17)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
if (MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreadedDLL")
endif()
set(CMAKE_CUDA_RUNTIME_LIBRARY Shared)

add_library(lcplt_cuda SHARED
    core/kernel_bm.cu
    core/kernel_host.cpp
    core/statistics.cpp
    core/math_utils.cpp)

# 查找 CUDA Toolkit
find_package(CUDAToolkit REQUIRED)

target_include_directories(lcplt_cuda
    PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/include
    PRIVATE
        ${CUDAToolkit_INCLUDE_DIRS})

target_link_libraries(lcplt_cuda PRIVATE CUDA::cudart)

target_compile_definitions(lcplt_cuda PRIVATE LCPLT_BUILD_DLL)

if (MSVC)
    target_compile_options(lcplt_cuda PRIVATE $<$<COMPILE_LANGUAGE:CXX>:/permissive- /W4>)
else()
    target_compile_options(lcplt_cuda PRIVATE $<$<COMPILE_LANGUAGE:CXX>:-Wall -Wextra -Wpedantic>)
endif()

find_package(pybind11 CONFIG QUIET)
if (pybind11_FOUND AND LCPLT_BUILD_PYTHON)
    pybind11_add_module(lcplt_py bindings/python/module.cpp)
    target_link_libraries(lcplt_py PRIVATE lcplt_cuda)
    target_include_directories(lcplt_py PRIVATE include)
else()
    message(STATUS "pybind11 未找到或禁用，跳过 Python 模块构建")
endif()
