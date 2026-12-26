# The Conduit: Windows build

Translates the game's `main.dol` to C++ with [wiikit](https://github.com/vs-sr-dev/wiikit)
and builds it as a Windows program.

**Status:** the code translates, compiles and links on a Mac. This Windows build has not
been tested yet, and the game does not boot: wiikit still needs the addresses of the Wii
system functions it replaces (threads, Wii Remote and so on).

## 1. Install the tools (once)

You need 64-bit Windows 10 or 11, and later a graphics card with OpenGL 4.5.

1. Install MSYS2 from <https://www.msys2.org>.
2. Open **MSYS2 CLANG64** from the Start menu (not "MSYS2 MSYS" or "UCRT64").
3. Run `pacman -Syu`. If the window closes, open it again and repeat the command.
4. Install the build tools:

```bash
pacman -S --needed git mingw-w64-clang-x86_64-{clang,cmake,ninja,python,sdl3}
```

## 2. Get the files

In the CLANG64 window:

```bash
git clone -b windows-build https://github.com/PierreDevC/the-conduit-babylon.git /c/conduit
```

`main.dol` is not in the repository, because it is part of the game. Copy your own
`research/rom/extracted_disc/sys/main.dol` into `C:\conduit\port`. Windows cannot read a
Mac-formatted (APFS) drive, so use a USB stick in exFAT or a network copy.

## 3. Build

In the CLANG64 window:

```bash
cd /c/conduit/port
python build.py main.dol 2>&1 | tee output.txt
```

The first run downloads wiikit (under 1 MB) at a fixed version. Success looks like this:

- `linked 18249 recompiled functions`
- `PASS: 3600 angles, worst error 0.000100 rad`
- `Built ...\wiiboot.exe`

If a step fails, the script stops there. The full output is in `output.txt`.

## Files

| File | Purpose |
|---|---|
| `build.py` | runs every step |
| `natives.py` | recovers script function names from `main.dol` |
| `conduit.cmake`, `smoke.cpp` | the test that runs one game function |
| `build/`, `wiikit/` | generated or downloaded, ignored by git |

`main.dol` and everything in `build/` come from the copyrighted game. Do not commit or share them.
