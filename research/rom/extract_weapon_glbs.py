#!/usr/bin/env python3
"""
Quantum3 Wii GX Mesh -> glTF 2.0 (.glb) Weapon Extractor for The Conduit (Wii, RCJE8P).

Decodes compiled Quantum3 GX triangle-strip display lists (0x9E), IEEE-754 BE float32
positions, GX_NRM_NBT (9-byte int8 Q6) / 3-byte normals, Q10 int16 UVs, and CMPR (DXT1)
diffuse textures into valid self-contained glTF 2.0 .glb files with named moving-part
child nodes (Body, Slide, Bolt, Magazine, Pump, Shell, Plate_01..05, Popup_01..02).

Output: public/assets/extracted/models/weapons/*.glb + manifest.json (gitignored, local-only).
"""

import json
import math
import os
import struct
import sys
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from unpack_quantum3 import load_bgib

DISC_FILES = "/Volumes/crucial/TheConduit/research/rom/extracted_disc/files"
OUT_DIR = "/Volumes/crucial/TheConduit/public/assets/extracted/models/weapons"

# Exact orthonormal Quantum3 -> glTF 2.0 rotation matrix (det = +1.0):
#   Quantum3 weapon bind pose has muzzle along (-1, -1, 0)/sqrt(2), top along (0, 0, -1).
#   glTF 2.0 target: +Z = muzzle forward, +Y = top up, +X = right (ejection port side).
S2 = math.sqrt(0.5)


def q3_to_gltf_vec(x: float, y: float, z: float) -> tuple[float, float, float]:
    gx = -S2 * x + S2 * y
    gy = -z
    gz = -S2 * x - S2 * y
    return (gx, gy, gz)


def rgb565(v: int) -> tuple[int, int, int]:
    return (((v >> 11) & 31) * 255 // 31, ((v >> 5) & 63) * 255 // 63, (v & 31) * 255 // 31)


def decode_cmpr_rgba(data: bytes, off: int, w: int, h: int) -> bytearray:
    out = bytearray(w * h * 4)
    p = off
    for ty in range(0, h, 8):
        for tx in range(0, w, 8):
            for sy in (0, 4):
                for sx in (0, 4):
                    if p + 8 > len(data):
                        return out
                    c0, c1 = struct.unpack_from(">HH", data, p)
                    bits = struct.unpack_from(">I", data, p + 4)[0]
                    p += 8
                    r0, g0, b0 = rgb565(c0)
                    r1, g1, b1 = rgb565(c1)
                    if c0 > c1:
                        pal = (
                            (r0, g0, b0, 255),
                            (r1, g1, b1, 255),
                            ((2 * r0 + r1) // 3, (2 * g0 + g1) // 3, (2 * b0 + b1) // 3, 255),
                            ((r0 + 2 * r1) // 3, (g0 + 2 * g1) // 3, (b0 + 2 * b1) // 3, 255),
                        )
                    else:
                        pal = (
                            (r0, g0, b0, 255),
                            (r1, g1, b1, 255),
                            ((r0 + r1) // 2, (g0 + g1) // 2, (b0 + b1) // 2, 255),
                            (0, 0, 0, 0),
                        )
                    for py in range(4):
                        for px in range(4):
                            col = pal[(bits >> (30 - (py * 4 + px) * 2)) & 3]
                            xx, yy = tx + sx + px, ty + sy + py
                            if xx < w and yy < h:
                                i = (yy * w + xx) * 4
                                out[i : i + 4] = bytes(col)
    return out


def encode_png(w: int, h: int, rgba: bytes | bytearray) -> bytes:
    def chunk(ctype: bytes, payload: bytes) -> bytes:
        c = ctype + payload
        return struct.pack(">I", len(payload)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    raw = bytearray()
    stride = w * 4
    for y in range(h):
        raw.append(0)
        raw.extend(rgba[y * stride : (y + 1) * stride])
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
        + chunk(b"IEND", b"")
    )


def decode_gx_texture_png(d0: bytes, tptr: int, brighten: float = 1.35) -> tuple[bytes, int, int] | None:
    if not (0 < tptr < len(d0) - 0x90) or d0[tptr : tptr + 2] != b"\x2c\xe0":
        return None
    _, w, h = struct.unpack_from(">3I", d0, tptr)
    fmt = struct.unpack_from(">I", d0, tptr + 0x78)[0]
    mip_ptr, alpha_mip_ptr = struct.unpack_from(">2I", d0, tptr + 0x84)
    if fmt != 14 or not (tptr < mip_ptr < len(d0) - 8):
        return None
    pix_ptr, pix_sz = struct.unpack_from(">2I", d0, mip_ptr)
    if not (tptr < pix_ptr < len(d0)):
        return None
    rgba = decode_cmpr_rgba(d0, pix_ptr, w, h)
    # Apply separate CMPR alpha map if present
    if alpha_mip_ptr and tptr < alpha_mip_ptr < len(d0) - 8:
        apix_ptr, apix_sz = struct.unpack_from(">2I", d0, alpha_mip_ptr)
        if tptr < apix_ptr < len(d0) and apix_sz == pix_sz:
            amap = decode_cmpr_rgba(d0, apix_ptr, w, h)
            for k in range(0, w * h * 4, 4):
                rgba[k + 3] = amap[k + 1]
    # Wii Quantum3 weapon textures were authored dark for Wii gamma/TEV lighting; lift mildly for PBR sRGB
    if brighten != 1.0:
        for k in range(0, w * h * 4, 4):
            rgba[k] = min(255, int(rgba[k] * brighten))
            rgba[k + 1] = min(255, int(rgba[k + 1] * brighten))
            rgba[k + 2] = min(255, int(rgba[k + 2] * brighten))
            # Force opaque on solid weapon surfaces unless heavily transparent (avoid accidental DXT1 punch-through holes)
            if rgba[k + 3] < 255 and rgba[k + 3] > 200:
                rgba[k + 3] = 255
    return encode_png(w, h, rgba), w, h


def decode_submesh_geometry(d0: bytes, so: int):
    """Decode one 0x3c-byte Quantum3 submesh header + GX 0x9E triangle strip display list."""
    b = d0[so : so + 0x3c]
    mat_ptr = struct.unpack_from(">I", b, 0)[0]
    bidx = b[9]
    gptr = struct.unpack_from(">I", b, 0x1C)[0]
    tail = b[0x2C:0x34]

    u = struct.unpack_from(">12I", d0, gptr)
    _n_idx, nv, _flg, dl_sz, dl_ptr, _u5, p_pos, p_nrm, _p_col, _u9, p_uv0, _p_uv1 = u

    # Exact VCD byte widths from tail[0..7]
    has_mtx = tail[0] & 1
    pos_b = 2 if (tail[2] & 1) else 1
    nrm_b = 2 if (tail[3] & 1) else 1
    uv0_b = 2 if (tail[6] & 1) else 1
    uv1_b = (2 if (tail[7] & 1) else 1) if (tail[7] & 0xFE) == 0x5E else 0
    is_nbt = bool(tail[3] & 0x04)  # 0x0E/0x0F -> 9-byte NBT, 0x0A/0x0B -> 3-byte NRM
    nrm_stride = 9 if is_nbt else 3

    # Parse all 0x98..0x9F triangle-strip commands inside [dl_ptr .. dl_ptr + dl_sz]
    pos_arr = [struct.unpack_from(">3f", d0, p_pos + i * 12) for i in range(nv)]
    nrm_buf_len = (p_uv0 - p_nrm) if (p_uv0 > p_nrm > 0) else (dl_ptr - p_nrm)
    uv_buf_len = (dl_ptr - p_uv0) if (dl_ptr > p_uv0 > 0) else 0

    verts_pos: list[tuple[float, float, float]] = []
    verts_nrm: list[tuple[float, float, float]] = []
    verts_uv: list[tuple[float, float]] = []
    vert_map: dict[tuple[int, int, int], int] = {}
    tris: list[tuple[int, int, int]] = []

    p = dl_ptr
    end = dl_ptr + dl_sz

    def read_idx(offset: int, width: int) -> tuple[int, int]:
        if width == 2:
            return struct.unpack_from(">H", d0, offset)[0], offset + 2
        return d0[offset], offset + 1

    while p < end:
        op = d0[p]
        if op == 0x00:
            break
        if (op & 0xF8) not in (0x90, 0x98):
            break
        cnt = struct.unpack_from(">H", d0, p + 1)[0]
        p += 3
        strip_indices = []
        for _ in range(cnt):
            if has_mtx:
                p += 1
            pi, p = read_idx(p, pos_b)
            ni, p = read_idx(p, nrm_b)
            ui, p = read_idx(p, uv0_b) if p_uv0 else (0, p)
            if uv1_b:
                p += uv1_b

            key = (pi, ni, ui)
            vi = vert_map.get(key)
            if vi is None:
                px, py, pz = pos_arr[min(pi, nv - 1)]
                gx, gy, gz = q3_to_gltf_vec(px, py, pz)
                # Decode normal (first 3 signed bytes of NBT or NRM, Q6 / 64.0)
                if p_nrm and (ni * nrm_stride + 3 <= nrm_buf_len):
                    nx_b, ny_b, nz_b = struct.unpack_from("3b", d0, p_nrm + ni * nrm_stride)
                    gnx, gny, gnz = q3_to_gltf_vec(nx_b / 64.0, ny_b / 64.0, nz_b / 64.0)
                    ln = math.sqrt(gnx * gnx + gny * gny + gnz * gnz)
                    if ln > 1e-4:
                        gnx, gny, gnz = gnx / ln, gny / ln, gnz / ln
                    else:
                        gnx, gny, gnz = 0.0, 1.0, 0.0
                else:
                    gnx, gny, gnz = 0.0, 1.0, 0.0
                # Decode UV (int16[2] Q10 / 1024.0)
                if p_uv0 and (ui * 4 + 4 <= uv_buf_len):
                    ru, rv = struct.unpack_from(">2h", d0, p_uv0 + ui * 4)
                    uu, vv = ru / 1024.0, rv / 1024.0
                else:
                    uu, vv = 0.0, 0.0
                vi = len(verts_pos)
                vert_map[key] = vi
                verts_pos.append((gx, gy, gz))
                verts_nrm.append((gnx, gny, gnz))
                verts_uv.append((uu, vv))
            strip_indices.append(vi)

        if (op & 0xF8) == 0x98:  # Triangle Strip
            for k in range(len(strip_indices) - 2):
                i0, i1, i2 = strip_indices[k], strip_indices[k + 1], strip_indices[k + 2]
                if i0 == i1 or i1 == i2 or i0 == i2:
                    continue
                if k & 1:
                    tris.append((i0, i2, i1))
                else:
                    tris.append((i0, i1, i2))
        else:  # Triangle List (0x90)
            for k in range(0, len(strip_indices) - 2, 3):
                i0, i1, i2 = strip_indices[k], strip_indices[k + 1], strip_indices[k + 2]
                if i0 != i1 and i1 != i2 and i0 != i2:
                    tris.append((i0, i1, i2))

    # Auto-check winding against vertex normals (ensure outward-facing right-handed glTF CCW winding)
    dot_sum = 0.0
    for i0, i1, i2 in tris:
        p0, p1, p2 = verts_pos[i0], verts_pos[i1], verts_pos[i2]
        e1 = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
        e2 = (p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])
        cx = e1[1] * e2[2] - e1[2] * e2[1]
        cy = e1[2] * e2[0] - e1[0] * e2[2]
        cz = e1[0] * e2[1] - e1[1] * e2[0]
        n0 = verts_nrm[i0]
        dot_sum += cx * n0[0] + cy * n0[1] + cz * n0[2]
    if dot_sum < 0.0:
        tris = [(i0, i2, i1) for (i0, i1, i2) in tris]

    return {
        "boneIndex": bidx,
        "matPtr": mat_ptr,
        "positions": verts_pos,
        "normals": verts_nrm,
        "uvs": verts_uv,
        "tris": tris,
    }


def build_glb(
    out_path: str,
    weapon_name: str,
    parts: list[dict],
    d0: bytes,
    center_pivot: bool = True,
    brighten: float = 1.35,
):
    """Assemble parts into a valid glTF 2.0 binary .glb with named child nodes and embedded PNG textures."""
    # Compute global bounding box in glTF space so we can center pivot cleanly!
    all_pts = [p for part in parts for p in part["positions"]]
    mn = [min(p[k] for p in all_pts) for k in range(3)]
    mx = [max(p[k] for p in all_pts) for k in range(3)]
    # Center X and Y around geometric middle, and Z slightly rearward (grip-balanced)
    pivot = [(mn[0] + mx[0]) * 0.5, (mn[1] + mx[1]) * 0.5, (mn[2] + mx[2]) * 0.5] if center_pivot else [0.0, 0.0, 0.0]

    bin_buf = bytearray()
    buffer_views = []
    accessors = []
    images = []
    textures = []
    materials = []
    meshes = []
    nodes = [{"name": weapon_name, "children": []}]

    def add_buf(raw: bytes, target: int | None = None) -> int:
        while len(bin_buf) & 3:
            bin_buf.append(0)
        off = len(bin_buf)
        bin_buf.extend(raw)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw)}
        if target is not None:
            bv["target"] = target
        buffer_views.append(bv)
        return len(buffer_views) - 1

    # Deduplicate materials by matPtr (each pointing to a +0x0c CMPR diffuse texture)
    mat_map: dict[int, int] = {}

    def get_material_idx(mat_ptr: int, part_name: str) -> int:
        if mat_ptr in mat_map:
            return mat_map[mat_ptr]
        tex_idx = None
        if 0 < mat_ptr < len(d0) - 0xE0:
            tptr = struct.unpack_from(">I", d0, mat_ptr + 0x0C)[0]
            decoded = decode_gx_texture_png(d0, tptr, brighten=brighten)
            if decoded is not None:
                png_bytes, _w, _h = decoded
                bv_img = add_buf(png_bytes)
                img_i = len(images)
                images.append({"bufferView": bv_img, "mimeType": "image/png"})
                tex_i = len(textures)
                textures.append({"sampler": 0, "source": img_i})
                tex_idx = tex_i
        mat_def = {
            "name": f"mat_{mat_ptr:x}",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.48,
                "roughnessFactor": 0.42,
            },
            "doubleSided": True,
        }
        if tex_idx is not None:
            mat_def["pbrMetallicRoughness"]["baseColorTexture"] = {"index": tex_idx}
        mi = len(materials)
        materials.append(mat_def)
        mat_map[mat_ptr] = mi
        return mi

    # Group submeshes by semantic part name (Body, Slide, Bolt, Magazine, Pump, Shell, Plate_01..05, etc.)
    grouped: dict[str, list[dict]] = {}
    for part in parts:
        if not part["tris"]:
            continue
        grouped.setdefault(part["partName"], []).append(part)

    total_tris = 0
    child_names = []
    final_mn = [1e9, 1e9, 1e9]
    final_mx = [-1e9, -1e9, -1e9]

    for part_name, sub_list in grouped.items():
        # Compute local pivot for moving child parts (Slide/Bolt/Magazine/Pump/Plate_*) so rotations/translations pivot cleanly!
        p_pts = [p for s in sub_list for p in s["positions"]]
        if part_name != "Body":
            part_center = [
                (min(p[k] for p in p_pts) + max(p[k] for p in p_pts)) * 0.5 - pivot[k]
                for k in range(3)
            ]
        else:
            part_center = [0.0, 0.0, 0.0]

        primitives = []
        for s in sub_list:
            mat_idx = get_material_idx(s["matPtr"], part_name)
            pos_raw = bytearray()
            nrm_raw = bytearray()
            uv_raw = bytearray()
            l_mn = [1e9, 1e9, 1e9]
            l_mx = [-1e9, -1e9, -1e9]
            for (px, py, pz), (nx, ny, nz), (uu, vv) in zip(s["positions"], s["normals"], s["uvs"]):
                lx = px - pivot[0] - part_center[0]
                ly = py - pivot[1] - part_center[1]
                lz = pz - pivot[2] - part_center[2]
                wx, wy, wz = lx + part_center[0], ly + part_center[1], lz + part_center[2]
                for k, val in enumerate((lx, ly, lz)):
                    l_mn[k] = min(l_mn[k], val)
                    l_mx[k] = max(l_mx[k], val)
                for k, val in enumerate((wx, wy, wz)):
                    final_mn[k] = min(final_mn[k], val)
                    final_mx[k] = max(final_mx[k], val)
                pos_raw.extend(struct.pack("<3f", lx, ly, lz))
                nrm_raw.extend(struct.pack("<3f", nx, ny, nz))
                uv_raw.extend(struct.pack("<2f", uu, vv))

            idx_raw = bytearray()
            use_u32 = len(s["positions"]) > 65535
            idx_fmt = "<I" if use_u32 else "<H"
            for i0, i1, i2 in s["tris"]:
                idx_raw.extend(struct.pack(idx_fmt, i0))
                idx_raw.extend(struct.pack(idx_fmt, i1))
                idx_raw.extend(struct.pack(idx_fmt, i2))
            total_tris += len(s["tris"])

            bv_pos = add_buf(bytes(pos_raw), 34962)
            bv_nrm = add_buf(bytes(nrm_raw), 34962)
            bv_uv = add_buf(bytes(uv_raw), 34962)
            bv_idx = add_buf(bytes(idx_raw), 34963)

            acc_pos = len(accessors)
            accessors.append({
                "bufferView": bv_pos,
                "componentType": 5126,
                "count": len(s["positions"]),
                "type": "VEC3",
                "min": [round(v, 5) for v in l_mn],
                "max": [round(v, 5) for v in l_mx],
            })
            acc_nrm = len(accessors)
            accessors.append({
                "bufferView": bv_nrm,
                "componentType": 5126,
                "count": len(s["normals"]),
                "type": "VEC3",
            })
            acc_uv = len(accessors)
            accessors.append({
                "bufferView": bv_uv,
                "componentType": 5126,
                "count": len(s["uvs"]),
                "type": "VEC2",
            })
            acc_idx = len(accessors)
            accessors.append({
                "bufferView": bv_idx,
                "componentType": 5125 if use_u32 else 5123,
                "count": len(s["tris"]) * 3,
                "type": "SCALAR",
            })
            primitives.append({
                "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm, "TEXCOORD_0": acc_uv},
                "indices": acc_idx,
                "material": mat_idx,
            })

        mesh_i = len(meshes)
        meshes.append({"name": part_name, "primitives": primitives})
        node_i = len(nodes)
        node_def = {"name": part_name, "mesh": mesh_i}
        if any(abs(v) > 1e-5 for v in part_center):
            node_def["translation"] = [round(v, 5) for v in part_center]
        nodes.append(node_def)
        nodes[0]["children"].append(node_i)
        child_names.append(part_name)

    while len(bin_buf) & 3:
        bin_buf.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "TheConduit-Quantum3-GX-Extractor"},
        "scene": 0,
        "scenes": [{"name": weapon_name, "nodes": [0]}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_buf)}],
    }
    if images:
        gltf["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
        gltf["images"] = images
        gltf["textures"] = textures

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) & 3:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    glb = (
        struct.pack("<4sII", b"glTF", 2, total_len)
        + struct.pack("<I4s", len(json_bytes), b"JSON")
        + json_bytes
        + struct.pack("<I4s", len(bin_buf), b"BIN\x00")
        + bytes(bin_buf)
    )
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(glb)

    size = [round(final_mx[k] - final_mn[k], 4) for k in range(3)]
    return {
        "bytes": len(glb),
        "triangles": total_tris,
        "textures": len(images),
        "childNodes": child_names,
        "bboxMin": [round(v, 4) for v in final_mn],
        "bboxMax": [round(v, 4) for v in final_mx],
        "sizeMeters": size,
    }


def main():
    d71 = load_bgib(os.path.join(DISC_FILES, "70_71.gcs"))["dump00"]
    d02 = load_bgib(os.path.join(DISC_FILES, "02_99.gcs"))["dump00"]
    d76 = load_bgib(os.path.join(DISC_FILES, "70_76.gcs"))["dump00"]

    # Weapon extraction definitions: (id, archive_name, d0, mesh_off, bone_to_part_map, brighten)
    specs = [
        (
            "usp45",
            "70_71.gcs",
            d71,
            0x1E5E20,  # M_glock (873 verts)
            {2: "Body", 3: "Slide", 4: "Magazine"},
            1.45,
        ),
        (
            "mp5",
            "70_71.gcs",
            d71,
            0x1D07A0,  # Geo_SMG3 (1066 verts)
            {1: "Body", 3: "Magazine", 4: "Bolt"},
            1.35,
        ),
        (
            "scar",
            "70_71.gcs",
            d71,
            0x1BBA40,  # M_S.C.A.R3 (1308 verts)
            {1: "Body", 2: "Bolt", 3: "Magazine"},
            1.40,
        ),
        (
            "shotgun",
            "70_71.gcs",
            d71,
            0x1A8340,  # geo_SPAS122 (1012 verts)
            {255: "Body", 1: "Body", 2: "Pump", 4: "Shell"},
            1.45,
        ),
        (
            "sniper",
            "70_76.gcs",
            d76,
            0x1A17C0,  # M_alien_rifle2 (1615 verts, Strike Rifle)
            {255: "Body", 1: "Body", 2: "Body", 3: "Barrel", 4: "Magazine", 5: "Jaw_Top", 6: "Jaw_Bot", 7: "Eye"},
            1.35,
        ),
        (
            "deatomizer",
            "02_99.gcs",
            d02,
            0x418DE0,  # kriss_geo (1153 verts, Deatomizer Mk4)
            {2: "Body", 5: "Slide", 6: "Magazine"},
            1.45,
        ),
        (
            "ase",
            "02_99.gcs",
            d02,
            0x391D80,  # ASE (2592 verts, 16 submeshes!)
            {
                255: "Body",
                2: "Body",
                4: "Plate_05",
                5: "Plate_04",
                6: "Plate_03",
                7: "Plate_02",
                8: "Plate_01",
                9: "Popup_01",
                10: "Popup_02",
                12: "Clip_01",
                13: "Clip_02",
                14: "Clip_03",
            },
            1.30,
        ),
    ]

    manifest = {
        "version": 1,
        "sourceRom": "The Conduit (USA, Wii RCJE8P) - Local Experimentation Only (Gitignored)",
        "coordinateSystem": "glTF 2.0 Right-Handed meters: +Z barrel forward, +Y sights up, +X right, centered grip pivot",
        "weapons": {},
    }

    for wid, arc, d0, moff, bmap, br in specs:
        p_sub = struct.unpack_from(">I", d0, moff)[0]
        nsub = d0[moff + 0x50]
        rom_name = d0[moff + 0x20 : moff + 0x40].split(b"\x00")[0].decode("latin1")
        parts = []
        for si in range(nsub):
            so = p_sub + si * 0x3C
            sub = decode_submesh_geometry(d0, so)
            sub["partName"] = bmap.get(sub["boneIndex"], "Body")
            parts.append(sub)
        out_path = os.path.join(OUT_DIR, f"{wid}.glb")
        info = build_glb(out_path, wid, parts, d0, center_pivot=True, brighten=br)
        # Validate binary GLB header & JSON chunk
        raw = open(out_path, "rb").read()
        magic, ver, length = struct.unpack_from("<4sII", raw, 0)
        assert magic == b"glTF" and ver == 2 and length == len(raw)
        jlen, jtype = struct.unpack_from("<II", raw, 12)
        assert jtype == 0x4E4F534A
        parsed = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
        assert len(parsed["meshes"]) >= 1

        manifest["weapons"][wid] = {
            "url": f"/assets/extracted/models/weapons/{wid}.glb",
            "romArchive": arc,
            "romMeshName": rom_name,
            "scale": 1.0,
            "forwardYawRad": 0.0,
            "triangles": info["triangles"],
            "texturesEmbedded": info["textures"],
            "bytes": info["bytes"],
            "childNodes": info["childNodes"],
            "bboxMin": info["bboxMin"],
            "bboxMax": info["bboxMax"],
            "sizeMeters": info["sizeMeters"],
        }
        print(
            f"EXPORTED {wid:11s} ({rom_name:14s}): {info['triangles']:5d} tris, "
            f"{info['textures']} tex, {info['bytes']/1024:6.1f} KB, "
            f"size={info['sizeMeters']}m, parts={info['childNodes']}"
        )

    mpath = os.path.join(OUT_DIR, "manifest.json")
    with open(mpath, "w") as f:
        json.dump(manifest, f, indent=2)
    tot_kb = sum(w["bytes"] for w in manifest["weapons"].values()) / 1024
    print(f"\nALL 7/7 WEAPON GLBs EXPORTED & VALIDATED ({tot_kb:.1f} KB total) -> {mpath}")


if __name__ == "__main__":
    main()
