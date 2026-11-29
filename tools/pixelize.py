#!/usr/bin/env python3
"""이세계 영지 — 정밀 도트 변환 파이프라인.

AI로 만든 픽셀풍 그림을 실제 픽셀 격자에 스냅한다.
  1) 흰 배경 제거(가장자리 flood fill)  → 건물·치비 누끼
  2) 논리 해상도로 BOX 축소            → 픽셀 블록 크기 통일
  3) 공용 팔레트로 양자화(디더 없음)     → 색 통일
  4) 바닥 그림자(도트 타원) 합성        → 접지감
  5) 정수배 NEAREST 확대                → image-rendering: pixelated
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
def load_palette() -> Image.Image:
    pal = Image.open(PALETTE_PATH)
    if pal.mode != "P":
        pal = pal.convert("P", palette=Image.Palette.ADAPTIVE, colors=64)
    return pal


def quantize(im: Image.Image, pal: Image.Image, colors: int | None = None) -> Image.Image:
    """RGB 이미지를 공용 팔레트로 양자화 (디더 없음)."""
    rgb = im.convert("RGB")
    q = rgb.quantize(palette=pal, dither=Image.Dither.NONE)
    return q.convert("RGB")


# ---------------------------------------------------------------- keying
def key_border_color(im: Image.Image, tol: int = 30) -> Image.Image:
    """가장자리에서 연결된 배경색(흰색 계열)만 지운다. 내부 흰색은 보존."""
    rgba = im.convert("RGBA")
    a = np.array(rgba)
    h, w = a.shape[:2]
    rgb = a[:, :, :3].astype(np.int16)

    # 배경 후보: 아주 밝고 채도 낮은 픽셀
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    near_white = (mn >= 255 - tol) & ((mx - mn) <= tol)

    seed = np.zeros((h, w), bool)
    border = np.zeros((h, w), bool)
    border[0, :] = border[-1, :] = True
    border[:, 0] = border[:, -1] = True
    seed = near_white & border
    if not seed.any():
        return rgba

    mask = np.zeros((h, w), bool)
    dq = deque(zip(*np.nonzero(seed)))
    mask[seed] = True
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not mask[ny, nx] and near_white[ny, nx]:
                mask[ny, nx] = True
                dq.append((ny, nx))

    out = a.copy()
    out[mask, 3] = 0
    # 반투명 흰 테두리(anti-alias 잔여) 정리
    alpha = out[:, :, 3]
    alpha[alpha < 60] = 0
    return Image.fromarray(out, "RGBA")


def key_flat_color(im: Image.Image, tol: int = 60) -> Image.Image:
    """단색 크로마키(마젠타/그린) 배경 제거."""
    rgba = im.convert("RGBA")
    a = np.array(rgba)
    h, w = a.shape[:2]
    rgb = a[:, :, :3].astype(np.int16)
    corner = rgb[0:8, 0:8].reshape(-1, 3).mean(axis=0)
    dist = np.abs(rgb - corner).max(axis=2)
    near = dist <= tol
    seed = near & np.pad(np.ones((h - 2, w - 2), bool), 1, constant_values=True)
    mask = np.zeros((h, w), bool)
    dq = deque(zip(*np.nonzero(seed)))
    mask[seed] = True
    while dq:
        y, x = dq.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not mask[ny, nx] and near[ny, nx]:
                mask[ny, nx] = True
                dq.append((ny, nx))
    a[mask, 3] = 0
    return Image.fromarray(a, "RGBA")


def trim(im: Image.Image, pad: int = 0) -> Image.Image:
    bbox = im.getchannel("A").getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    im = im.crop(bbox)
    if pad:
        out = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
        out.alpha_composite(im, (pad, pad))
        return out
    return im


# ---------------------------------------------------------------- pixel snap
def box_down(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    return im.resize(size, Image.Resampling.BOX)


def to_logical(im: Image.Image, target: tuple[int, int]) -> tuple[Image.Image, Image.Image]:
    """RGBA 스프라이트를 논리 해상도로 축소. (rgb_logical, alpha_logical) 반환."""
    w, h = target
    rgba = im.convert("RGBA")
    down = rgba.resize((w, h), Image.Resampling.BOX)
    a = np.array(down)
    alpha = a[:, :, 3].astype(np.float32) / 255.0
    rgb = np.array(Image.fromarray(a[:, :, :3], "RGB").resize((w, h), Image.Resampling.BOX))
    return Image.fromarray(rgb, "RGB"), Image.fromarray((alpha * 255).astype(np.uint8), "L")


def harden_alpha(alpha: Image.Image, thresh: int = 110) -> Image.Image:
    a = np.array(alpha)
    a = np.where(a >= thresh, 255, 0).astype(np.uint8)
    return Image.fromarray(a, "L")


def cast_shadow(logical: Image.Image, cx_frac: float = 0.5, w_frac: float = 0.82,
                h_px: int = 3, alpha: int = 95) -> Image.Image:
    """논리 해상도 스프라이트 바닥에 도트 타원 그림자를 그린다."""
    im = logical.copy()
    a = np.array(im)
    H, W = a.shape[:2]
    cx = W * cx_frac
    rx = max(4, W * w_frac / 2)
    ry = max(1.5, h_px / 2)
    cy = H - 1 - ry * 0.4
    ys, xs = np.mgrid[0:H, 0:W]
    d = ((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2
    inner = d <= 1.0
    outer = (d <= 1.0) & (d > 0)
    shadow_col = np.array([24, 30, 26], dtype=np.float32)
    sel = inner
    base = a[sel, :3].astype(np.float32)
    al = a[sel, 3].astype(np.float32) / 255.0
    sa = (alpha / 255.0)
    # 그림자는 스프라이트 뒤(=알파가 있는 곳은 가산 아님) — 먼저 배경에 깔고 위에 원본 합성
    a[sel, :3] = np.clip(base * (1 - sa) + shadow_col * sa, 0, 255)
    a[sel, 3] = np.maximum(a[sel, 3], np.where(sa > 0, 120, 0))
    return Image.fromarray(a, "RGBA")


def upscale(logical: Image.Image, factor: int) -> Image.Image:
    return logical.resize((logical.width * factor, logical.height * factor), Image.Resampling.NEAREST)


def pixelize_sprite(src: Path, out: Path, box=(120, 120), factor: int = 4,
                    palette: Image.Image | None = None, shadow: bool = True,
                    key: str = "white", shadow_cfg: dict | None = None) -> dict:
    im = Image.open(src)
    if key == "white":
        im = key_border_color(im)
    elif key == "flat":
        im = key_flat_color(im)
    else:
        im = im.convert("RGBA")
    im = trim(im)
    # 목표 상자 안에 비율 유지로 맞춘다
    bw, bh = box
    k = min(bw / im.width, bh / im.height)
    tw, th = max(1, round(im.width * k)), max(1, round(im.height * k))
    rgb, alpha = to_logical(im, (tw, th))
    if palette is not None:
        rgb = quantize(rgb, palette)
    alpha = harden_alpha(alpha)
    logical = rgb.convert("RGBA")
    logical.putalpha(alpha)
    if shadow:
        cfg = {"w_frac": 0.8, "h_px": 3, "alpha": 95}
        if shadow_cfg:
            cfg.update(shadow_cfg)
        logical = cast_shadow(logical, **cfg)
    big = upscale(logical, factor)
    out.parent.mkdir(parents=True, exist_ok=True)
    big.save(out, quality=92, method=6)
    return {"out": str(out), "logical": [big.width // factor, big.height // factor],
            "file": list(big.size)}


def pixelize_map(src: Path, out: Path, logical_w: int = 320, factor: int = 3,
                 palette: Image.Image | None = None, grade: float = 1.0) -> dict:
    im = Image.open(src).convert("RGB")
    lw = logical_w
    lh = round(lw * im.height / im.width)
    rgb = im.resize((lw, lh), Image.Resampling.BOX)
    if palette is not None:
        rgb = quantize(rgb, palette)
    if grade != 1.0:
        a = np.array(rgb).astype(np.float32) * grade
        rgb = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGB")
    big = rgb.resize((lw * factor, lh * factor), Image.Resampling.NEAREST)
    out.parent.mkdir(parents=True, exist_ok=True)
    big.save(out, quality=90, method=6)
    return {"out": str(out), "logical": [lw, lh], "file": list(big.size)}


if __name__ == "__main__":
    cmd = sys.argv[1]
    args = json.loads(sys.argv[2])
    pal = load_palette() if args.get("palette", True) else None
    if cmd == "sprite":
        res = pixelize_sprite(Path(args["src"]), Path(args["out"]),
                              box=tuple(args.get("box", (120, 120))),
                              factor=args.get("factor", 4), palette=pal,
                              shadow=args.get("shadow", True), key=args.get("key", "white"),
                              shadow_cfg=args.get("shadow_cfg"))
    else:
        res = pixelize_map(Path(args["src"]), Path(args["out"]),
                           logical_w=args.get("logical_w", 320),
                           factor=args.get("factor", 3), palette=pal,
                           grade=args.get("grade", 1.0))
    print(json.dumps(res, ensure_ascii=False))
