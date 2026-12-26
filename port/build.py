#!/usr/bin/env python3
"""Recompile The Conduit's main.dol and build it for the PC.

    python build.py path/to/main.dol                    everything
    python build.py path/to/main.dol --translate-only   stop before CMake

On Windows, run it from the MSYS2 CLANG64 shell (see README.md).
"""
import argparse
import hashlib
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WIIKIT_URL = "https://github.com/vs-sr-dev/wiikit.git"
WIIKIT_COMMIT = "a60fb598e1e1482be8e674187b088bc5a81cd4f4"
DOL_SHA256 = "1a2a0baec9a51c09e3fed074ec881a295ad562408ed3d27e0b4a2ffb9e9ffcc3"  # RCJE8P, USA, revision 0
DLLS = ("SDL3.dll", "libc++.dll", "libunwind.dll", "libwinpthread-1.dll")


def run(*cmd, cwd=None):
    print("\n> " + " ".join(cmd), flush=True)
    subprocess.run(cmd, cwd=cwd, check=True)


def need(tools):
    missing = [t for t in tools if not shutil.which(t)]
    if missing:
        sys.exit("Missing tools: %s. See README.md, step 1." % ", ".join(missing))


def get_wiikit():
    path = os.path.join(HERE, "wiikit")
    if not os.path.isdir(path):
        run("git", "clone", "--quiet", WIIKIT_URL, path)
        run("git", "checkout", "--quiet", WIIKIT_COMMIT, cwd=path)
    head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=path, check=True,
                          capture_output=True, text=True).stdout.strip()
    if head != WIIKIT_COMMIT:
        sys.exit("port/wiikit is at %s, expected %s. Delete the folder and run again." % (head, WIIKIT_COMMIT))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("dol", help="your own copy of the game's sys/main.dol")
    ap.add_argument("--translate-only", action="store_true", help="generate the C++ but do not build it")
    a = ap.parse_args()
    dol = os.path.abspath(a.dol)
    if not os.path.isfile(dol):
        sys.exit("No such file: " + dol)
    with open(dol, "rb") as f:
        if hashlib.sha256(f.read()).hexdigest() != DOL_SHA256:
            sys.exit("This main.dol is not the expected USA version (RCJE8P, revision 0).")
    need(["git"] if a.translate_only else ["git", "cmake", "ninja", "clang++"])

    get_wiikit()
    out = os.path.join(HERE, "build")
    src, obj, names = (os.path.join(out, n) for n in ("recomp", "bin", "names.tsv"))
    os.makedirs(out, exist_ok=True)
    run(sys.executable, os.path.join(HERE, "natives.py"), dol, names)
    run(sys.executable, "-m", "wiikit.recomp", dol, "--out", src, "--symbols", names, cwd=HERE)
    if a.translate_only:
        print("\nTranslated C++ is in " + src)
        return

    extra = os.path.join(HERE, "conduit.cmake").replace("\\", "/")
    run("cmake", "-S", src, "-B", obj, "-G", "Ninja", "-DCMAKE_CXX_COMPILER=clang++",
        "-DCMAKE_BUILD_TYPE=Release", "-DCMAKE_CXX_FLAGS_RELEASE=-O1", "-DWIIKIT_EXTRA=" + extra)
    ext = ".exe" if os.name == "nt" else ""
    run("ninja", "-C", obj, "linkcheck", "conduit_smoke")
    if os.name == "nt":                      # so the programs also start outside the MSYS2 shell
        tools = os.path.dirname(shutil.which("clang++"))
        for d in DLLS:
            if os.path.isfile(os.path.join(tools, d)):
                shutil.copy2(os.path.join(tools, d), obj)
    run(os.path.join(obj, "linkcheck" + ext))
    run(os.path.join(obj, "conduit_smoke" + ext), dol)
    run("ninja", "-C", obj, "wiiboot")       # the game program; needs SDL3 and OpenGL headers
    print("\nBuilt " + os.path.join(obj, "wiiboot" + ext))
    print("It does not boot the game yet: the Wii system functions still have to be named.")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as e:
        sys.exit("\nStopped: this step failed (exit code %s). Copy the output above when asking for help." % e.returncode)
