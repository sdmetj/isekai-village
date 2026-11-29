#!/usr/bin/env python3
"""이세계 영지 — 정밀 도트 변환 파이프라인.

AI로 만든 픽셀풍 그림을 실제 픽셀 격자에 스냅한다.
  1) 흰 배경 제거(가장자리 flood fill)      → 건물·치비 누끼
  2) BOX 축소 + 팔레트 양자화(디더 없음)     → 색 통일·계조 평탄화
  3) 바닥 그림자(도트 타원) 합성            → 접지감
  4) 정수배 NEAREST 확대                    → image-rendering: pixelated
"""
from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PALETTE_PATH = ROOT / "tools" / "pixel_palette.png"


# ---------------------------------------------------------------- palette
def load_palette() -> Image.Image | None:
    if not PALETTE_PATH.exists():
        return None
    pal = Image.open(PALETTE_PATH)
    return pal if pal.mode == "P" else None


def quantize(im: Image.Image, pal: Image.Image | None = None, colors: int = 48) -> Image.Image:
    """RGB 이미지를 양자화 (디더 없음). 공용 팔레트가 있으면 그것으로."""
    rgb = im.convert("RGB")
    if pal is not None:
        return rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert("RGB")
    return rgb.quantize(colors=colors, dither=Image.Dither.NONE,
                        method=Image.Quantize.MEDIANCUT).convert("RGB")


# ---------------------------------------------------------------- keying
def _flood(rgb: np.ndarray, near: np.ndarray) -> np.ndarray:
    h, w = near.shape
    mask = np.zeros((h, w), bool)
    seed = np.zeros((h, w), bool)
    seed[0, :] = near[0, :]
    seed[-1, :] = near[-1, :]
    seed[:, 0] = near[:, 0]
    seed[:, -1] = near[:, -1]
    dq = deque(zip(*np.nonzero(seed)))
    mask[seed] = True
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not mask[ny, nx] and near[ny, nx]:
                mask[ny, nx] = True
                dq.append((ny, nx))
    return mask


def key_border_white(im: Image.Image, tol: int = 26) -> Image.Image:
    rgba = im.convert("RGBA")
    a = np.array(rgba)
    rgb = a[:, :, :3].astype(np.int16)
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    near = (mn >= 255 - tol) & ((mx - mn) <= tol)
    mask = _flood(rgb, near)
    a[mask, 3] = 0
    return Image.fromarray(a, "RGBA")


def trim(im: Image.Image) -> Image.Image:
    bbox = im.getchannel("A").getbbox()
    return im.crop(bbox) if bbox else im


# ---------------------------------------------------------------- sprite
def fit_box(im: Image.Image, box_w: int, box_h: int) -> Image.Image:
    k = min(box_w / im.width, box_h / im.height)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))),
                     Image.Resampling.BOX)


def fit_height(im: Image.Image, h: int, max_w: int) -> Image.Image:
    k = h / im.height
    w = round(im.width * k)
    if w > max_w:
        k = max_w / im.width
        w = max_w
    return im.resize((w, max(1, round(im.height * k))), Image.Resampling.BOX)


def seat_shadow(logical: Image.Image, w_frac: float = 0.85, h_px: int = 3,
                alpha: int = 105, tint: float = 0.9) -> Image.Image:
    """논리 해상도 스프라이트 발밑에 도트 타원 그림자를 깔고, 접지부를 살짝 눌러준다."""
    a = np.array(logical)
    H, W = a.shape[:2]
    cx = W / 2
    rx = max(3.0, W * w_frac / 2)
    ry = max(1.0, h_px / 2)
    cy = H - 1 - ry * 0.35
    ys, xs = np.mgrid[0:H, 0:W]
    d = ((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2
    mask = d <= 1.0
    empty = a[:, :, 3] == 0
    sh = mask & empty
    a[sh, 0:3] = np.array([26, 32, 28], np.uint8)
    a[sh, 3] = alpha
    body = mask & ~empty
    a[body, 0:3] = np.clip(a[body, 0:3].astype(np.float32) * tint, 0, 255).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def pixelize_sprite(src: Path, out: Path, mode: str = "height", size: int = 124,
                    max_w: int = 168, factor: int = 4, pal: Image.Image | None = None,
                    colors: int = 48, shadow: dict | None = None, key: bool = True) -> dict:
    im = Image.open(src).convert("RGBA")
    if key:
        im = key_border_white(im)
    im = trim(im)
    small = fit_height(im, size, max_w) if mode == "height" else fit_box(im, size, size)
    rgb = quantize(small.convert("RGB"), pal, colors)
    alpha = np.array(small.getchannel("A"))
    alpha = np.where(alpha >= 120, 255, 0).astype(np.uint8)
    logical = rgb.convert("RGBA")
    logical.putalpha(Image.fromarray(alpha, "L"))
    if shadow:
        cfg = {"w_frac": 0.85, "h_px": 3, "alpha": 105, "tint": 0.9}
        cfg.update(shadow)
        logical = seat_shadow(logical, **cfg)
    big = logical.resize((logical.width * factor, logical.height * factor), Image.Resampling.NEAREST)
    out.parent.mkdir(parents=True, exist_ok=True)
    big.save(out, lossless=True, quality=100, method=6)
    return {"out": str(out), "logical": list(logical.size), "file": list(big.size)}


# ---------------------------------------------------------------- map
def pixelize_map(src: Path, out: Path, logical_w: int = 320, factor: int = 3,
                 pal: Image.Image | None = None, colors: int = 64) -> dict:
    im = Image.open(src).convert("RGB")
    lh = round(logical_w * im.height / im.width)
    small = im.resize((logical_w, lh), Image.Resampling.BOX)
    rgb = quantize(small, pal, colors)
    big = rgb.resize((logical_w * factor, lh * factor), Image.Resampling.NEAREST)
    out.parent.mkdir(parents=True, exist_ok=True)
    big.save(out, quality=90, method=6)
    return {"out": str(out), "logical": [logical_w, lh], "file": list(big.size)}


def run(manifest_path: str) -> None:
    man = json.loads(Path(manifest_path).read_text())
    pal = load_palette()
    res = []
    for job in man["jobs"]:
        src = Path(job["src"])
        if not src.exists():
            res.append({"src": str(src), "error": "missing"})
            continue
        out = Path(job["out"])
        if job.get("kind") == "map":
            res.append(pixelize_map(src, out, job.get("logical_w", 320), job.get("factor", 3), pal,
                                    job.get("colors", 64)))
        else:
            res.append(pixelize_sprite(src, out, job.get("mode", "height"), job.get("size", 124),
                                       job.get("max_w", 168), job.get("factor", 4),
                                       pal if job.get("palette") == "shared" else None,
                                       job.get("colors", 48), job.get("shadow")))
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    run(sys.argv[1])
