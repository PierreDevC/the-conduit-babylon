// Runs one recompiled game function (the analog-stick angle, 800BDBEC) on the
// PC and compares it with atan2. Exit code 0 means the CPU translation works.
#include "ppc.h"
#include "mem.h"
#include <cmath>
#include <cstdio>

PPCFunc ppc_lookup(uint32_t addr);

int main(int argc, char** argv) {
    if (argc < 2) { std::fprintf(stderr, "usage: conduit_smoke main.dol\n"); return 2; }
    if (!mem_init()) { std::fprintf(stderr, "could not reserve guest memory\n"); return 1; }
    if (!mem_load_dol(argv[1])) { std::fprintf(stderr, "could not load %s\n", argv[1]); return 1; }
    PPCFunc fn = ppc_lookup(0x800BDBEC);
    if (!fn) { std::fprintf(stderr, "800BDBEC was not recompiled\n"); return 1; }
    const double pi = 3.14159265358979323846;
    static PPCContext c;
    double worst = 0;
    for (int i = 0; i < 3600; ++i) {
        const double a = (i + 0.5) * pi / 1800;
        const double x = (float)(std::cos(a) * 3), y = (float)(std::sin(a) * 3);
        c = {};
        c.r[1] = 0x80769130; c.r[2] = 0x8075A6E0; c.r[13] = 0x80752260;  // stack, SDA2, SDA
        c.msr = 0x2000;                                                  // floating point on
        c.f[1] = c.ps1[1] = x; c.f[2] = c.ps1[2] = y;
        fn(c);
        const double e = std::fabs(std::remainder(c.f[1] - std::atan2(x, y), 2 * pi));
        if (!(e <= worst)) worst = e;                                    // also catches NaN
    }
    const bool ok = worst < 0.001;
    std::printf("%s: 3600 angles, worst error %.6f rad\n", ok ? "PASS" : "FAIL", worst);
    return ok ? 0 : 1;
}
