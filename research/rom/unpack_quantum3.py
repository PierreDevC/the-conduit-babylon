#!/usr/bin/env python3
"""
Quantum3 BGIB / Nintendo Wii DSP ADPCM / TPL Asset Extractor for The Conduit (Wii, RCJE8P).
Requires an already-extracted Wii Data partition directory (produced by decompressing
Conduit.nkit.gcz -> .nkit.iso and running `nodtool extract`).

Usage:
  python3 research/rom/unpack_quantum3.py --info research/rom/extracted_disc/files/02_99.gcs
"""

import argparse
import os
import struct
import zlib


def gcz_decompress(src_path: str, dst_path: str) -> None:
    """Decompress a Dolphin/NKit .gcz (including 16KB-block NKit GCZ) into a raw .iso."""
    with open(src_path, "rb") as f:
        magic, _sub, comp_size, _data_size, _blk_sz, num_blocks = struct.unpack("<IIQQII", f.read(32))
        if magic != 0xB10BC001:
            raise ValueError(f"Not a GCZ file (magic={magic:#x})")
        ptrs = struct.unpack(f"<{num_blocks}Q", f.read(8 * num_blocks))
        f.seek(4 * num_blocks, os.SEEK_CUR)  # skip hashes
        data_start = f.tell()
        with open(dst_path, "wb") as out:
            for i in range(num_blocks):
                raw_ptr = ptrs[i]
                uncompressed = bool(raw_ptr & (1 << 63))
                off = raw_ptr & ((1 << 63) - 1)
                next_off = (ptrs[i + 1] & ((1 << 63) - 1)) if i + 1 < num_blocks else comp_size
                f.seek(data_start + off)
                chunk = f.read(next_off - off)
                out.write(chunk if uncompressed else zlib.decompress(chunk))


def bgib_decompress(src: bytes) -> bytes:
    """
    Decompress a High Voltage Software Quantum3 BGIB compressed block (dump00 or dump01).
    Token format:
      - cmd < 0x40:        copy (cmd + 1) literal bytes
      - 0x40 <= cmd < 0x80: repeat next byte ((cmd - 0x40) + 2) times (RLE)
      - cmd >= 0x80:       16-bit big-endian LZSS back-reference:
                             word = (cmd << 8) | next_byte
                             dist = (0x1000 - (word >> 4)) + 1
                             length = (word & 0x0F) + 2
    """
    out = bytearray()
    i = 0
    n = len(src)
    while i < n:
        cmd = src[i]
        i += 1
        if cmd < 0x40:
            cnt = cmd + 1
            out.extend(src[i : i + cnt])
            i += cnt
        elif cmd < 0x80:
            cnt = (cmd - 0x40) + 2
            b = src[i]
            i += 1
            out.extend(bytes([b]) * cnt)
        else:
            b2 = src[i]
            i += 1
            word = (cmd << 8) | b2
            dist = 0x1000 - (word >> 4) + 1
            length = (word & 0x0F) + 2
            for _ in range(length):
                out.append(out[-dist])
    return bytes(out)


def load_bgib(path: str):
    """Parse a BGIB (.gcs / .gcm) archive and return header metadata + decompressed dump00/dump01."""
    with open(path, "rb") as f:
        hdr = f.read(0x200)
        if hdr[:4] != b"BGIB":
            raise ValueError(f"Not a BGIB archive: {path}")
        s7c, s80, u0, u1, c0, c1 = struct.unpack(">6I", hdr[0x7C:0x94])
        u1f8 = struct.unpack(">I", hdr[0x1F8:0x1FC])[0]
        d0 = bgib_decompress(f.read(c0))
        d1 = bgib_decompress(f.read(c1))
    assert len(d0) == u0 and len(d1) == u1
    off_mid = (0x200 + c0 + c1 + 0x7FF) & ~0x7FF
    off7c = (off_mid + u1f8 + 0x7FF) & ~0x7FF
    off80 = (off7c + s7c + 0x7FF) & ~0x7FF
    return {
        "name": hdr[0x11:0x50].split(b"\x00")[0].decode("latin1"),
        "dump00": d0,
        "dump01": d1,
        "off7c": off7c,
        "s7c": s7c,
        "off80": off80,
        "s80": s80,
    }


def decode_dsp_mono(adpcm_bytes: bytes, coeffs: tuple[int, ...], num_samples: int) -> bytes:
    """Decode Nintendo GameCube/Wii 4-bit DSP ADPCM (8-byte frames -> 14 signed 16-bit PCM samples)."""
    h1 = 0
    h2 = 0
    out = bytearray()
    pack = struct.Struct("<h").pack
    pos = 0
    nb = len(adpcm_bytes)
    cnt = 0
    while cnt < num_samples and pos < nb:
        hd = adpcm_bytes[pos]
        pos += 1
        sc = 1 << (hd & 0x0F)
        ci = (hd >> 4) & 0x07
        c1, c2 = coeffs[ci * 2], coeffs[ci * 2 + 1]
        for _ in range(7):
            if pos >= nb or cnt >= num_samples:
                break
            b = adpcm_bytes[pos]
            pos += 1
            for nib in ((b >> 4) & 0x0F, b & 0x0F):
                if cnt >= num_samples:
                    break
                if nib >= 8:
                    nib -= 16
                s = (((nib * sc) << 11) + 1024 + (c1 * h1 + c2 * h2)) >> 11
                if s > 32767:
                    s = 32767
                elif s < -32768:
                    s = -32768
                h2, h1 = h1, s
                out.extend(pack(s))
                cnt += 1
    return bytes(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--info", help="Inspect a .gcs or .gcm BGIB archive")
    args = ap.parse_args()
    if args.info:
        res = load_bgib(args.info)
        print(
            f"{args.info}: name={res['name']!r} dump00={len(res['dump00'])}B "
            f"dump01={len(res['dump01'])}B off7c={res['off7c']:#x}({res['s7c']}B) "
            f"off80={res['off80']:#x}({res['s80']}B)"
        )
