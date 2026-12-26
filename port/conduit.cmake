# Included by the CMake project that wiikit generates (-DWIIKIT_EXTRA=...).
add_executable(conduit_smoke ${CMAKE_CURRENT_LIST_DIR}/smoke.cpp)
target_link_libraries(conduit_smoke wiikit_core wiikit_stub recomp)
