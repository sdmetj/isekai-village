#!/usr/bin/env python3
"""이세계 영지 — 정밀 도트 변환 파이프라인.

AI로 만든 픽셀풍 그림을 실제 픽셀 격자에 스냅한다.
  1) 흰 배경 제거(가장자리 flood fill + 닫힌 흰 구멍 제거) → 건물·치비·몬스터 누끼
  2) 투명부 색 번짐(bleed)                  → 축소 때 흰 테두리·구멍 메움 방지
  3) BOX 축소 + 공용 팔레트 양자화(디더 없음, CIELAB 최근접) → 색 통일·계조 평탄화
  4) 바닥 그림자(도트 타원) 합성            → 접지감
  5) 정수배 NEAREST 확대(무손실 WebP)       → image-rendering: pixelated

사용: python3 tools/pixelize.py <manifest.json>
  job = {kind:'sprite'|'map', src, out, mode, size, max_w, factor, palette:'shared',
         colors, shadow:{w_frac,h_px,alpha,tint}, key, enclosed, qmode, chroma, hole_tol}
  · qmode 'lab'(기본) = 팔레트 64색에 CIELAB 최근접 배정 / 'pil' = 기존 PIL 양자화
  · key:false = 이미 알파가 있는 그림(누끼 건너뜀)
  · enclosed:false = 몸통이 흰색인 스프라이트(위습 등)에서 닫힌 흰 영역을 지우지 않음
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


def _palette_colors(pal: Image.Image) -> np.ndarray:
    """팔레트 이미지의 실제 사용 색 64개(중복 제거)."""
    return np.unique(np.array(pal.convert("RGB")).reshape(-1, 3), axis=0)


def _rgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    r = np.asarray(rgb, np.float64) / 255.0
    m = r > 0.04045
    r = np.where(m, ((r + 0.055) / 1.055) ** 2.4, r / 12.92)
    mix = np.array([[0.4124564, 0.3575761, 0.1804375],
                    [0.2126729, 0.7151522, 0.0721750],
                    [0.0193339, 0.1191920, 0.9503041]])
    xyz = r.reshape(-1, 3) @ mix.T / np.array([0.95047, 1.0, 1.08883])
    d = 6 / 29
    f = np.where(xyz > d ** 3, np.cbrt(xyz), xyz / (3 * d * d) + 4 / 29)
    return np.stack([116 * f[:, 1] - 16,
                     500 * (f[:, 0] - f[:, 1]),
                     200 * (f[:, 1] - f[:, 2])], 1)


def quantize(im: Image.Image, pal: Image.Image | None = None, colors: int = 48,
             mode: str = "lab", chroma: float = 1.5) -> Image.Image:
    """RGB 이미지를 양자화 (디더 없음). 공용 팔레트가 있으면 그것으로.

    mode='lab'  : 팔레트 64색에 CIELAB 최근접 배정(색상 오차에 가중치).
                  PIL 기본 RGB 최근접보다 색이 튀는(크림색 반점 등) 일이 적다.
    mode='pil'  : 기존 PIL 팔레트 양자화.
    """
    rgb = im.convert("RGB")
    if pal is not None:
        if mode == "pil":
            return rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert("RGB")
        a = np.array(rgb)
        cols = _palette_colors(pal)
        src = _rgb_to_lab(a)
        dst = _rgb_to_lab(cols)
        d = ((src[:, 0][:, None] - dst[:, 0][None, :]) ** 2
             + chroma * ((src[:, 1][:, None] - dst[:, 1][None, :]) ** 2
                         + (src[:, 2][:, None] - dst[:, 2][None, :]) ** 2))
        return Image.fromarray(cols[d.argmin(1)].reshape(a.shape).astype(np.uint8))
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


def _components(mask: np.ndarray):
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    for y in range(h):
        row = mask[y]
        for x in range(w):
            if not row[x] or seen[y, x]:
                continue
            dq = deque([(y, x)])
            seen[y, x] = True
            comp = [(y, x)]
            while dq:
                cy, cx = dq.popleft()
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        comp.append((ny, nx))
                        dq.append((ny, nx))
            yield comp


def key_enclosed_white(im: Image.Image, min_area: int = 400, min_span: int = 30,
                       tol: int = 26) -> Image.Image:
    """스프라이트 안쪽에 닫혀 버린 흰 배경(팔·곤봉 사이 빈틈)을 투명으로.

    가장자리에서 닿지 않는 흰 덩어리만 대상이라, 눈 하이라이트 같은 작은 흰 점은 남는다.
    """
    a = np.array(im.convert("RGBA"))
    h, w = a.shape[:2]
    op = a[:, :, 3] > 0
    rgb = a[:, :, :3].astype(np.int16)
    near = (rgb.min(axis=2) >= 255 - tol) & ((rgb.max(axis=2) - rgb.min(axis=2)) <= tol)
    white = op & near
    kill = []
    for comp in _components(white):
        if len(comp) < min_area:
            continue
        ys = [c[0] for c in comp]
        xs = [c[1] for c in comp]
        if max(ys) - min(ys) + 1 < min_span and max(xs) - min(xs) + 1 < min_span:
            continue
        if any(y in (0, h - 1) or x in (0, w - 1) for y, x in comp):
            continue
        kill.extend(comp)
    if kill:
        ky = np.array([c[0] for c in kill])
        kx = np.array([c[1] for c in kill])
        a[ky, kx, 3] = 0
    return Image.fromarray(a, "RGBA")


def trim(im: Image.Image) -> Image.Image:
    bbox = im.getchannel("A").getbbox()
    return im.crop(bbox) if bbox else im


def bleed_colors(im: Image.Image, passes: int = 8) -> Image.Image:
    """투명 영역의 RGB를 가장 가까운 불투명 색으로 번지게 한다.

    투명 픽셀은 RGB가 흰색으로 남아 있어서, BOX 축소 때 그 흰색이 가장자리에
    섞이며 스프라이트 안쪽 빈틈(예: 곤봉과 어깨 사이)이 뿌옇게 채워지는 문제를 막는다.
    """
    a = np.array(im.convert("RGBA"))
    rgb = a[:, :, :3].astype(np.float32)
    known = a[:, :, 3] > 0
    for _ in range(passes):
        if known.all():
            break
        avg = np.zeros_like(rgb)
        cnt = np.zeros(known.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ys = slice(max(0, dy), known.shape[0] + min(0, dy))
            xs = slice(max(0, dx), known.shape[1] + min(0, dx))
            ys2 = slice(max(0, -dy), known.shape[0] + min(0, -dy))
            xs2 = slice(max(0, -dx), known.shape[1] + min(0, -dx))
            src_known = known[ys, xs]
            avg[ys2, xs2] += np.where(src_known[..., None], rgb[ys, xs], 0)
            cnt[ys2, xs2] += src_known
        grow = (~known) & (cnt > 0)
        if not grow.any():
            break
        rgb[grow] = avg[grow] / cnt[grow][:, None]
        known = known | grow
    out = a.copy()
    out[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def clean_enclosed_white(im: Image.Image, min_area: int = 6, min_span: int = 4,
                         tol: int = 12) -> Image.Image:
    """스프라이트 안쪽에 갇힌 흰 배경 구멍을 투명으로 만든다.

    AI 생성 그림은 팔·곤봉 사이에 흰 배경이 닫힌 구멍으로 남는 경우가 있다.
    가장자리 flood fill로는 지워지지 않아 논리 해상도에서 흰 얼룩으로 보인다.
    눈동자 하이라이트처럼 작고 동그란 흰 점은 남기고, 큰 구멍만 지운다.
    """
    a = np.array(im.convert("RGBA"))
    h, w = a.shape[:2]
    op = a[:, :, 3] > 0
    white = op & (a[:, :, :3].min(axis=2) >= 255 - tol)
    seen = np.zeros((h, w), bool)
    kill = []
    for y in range(h):
        for x in range(w):
            if not white[y, x] or seen[y, x]:
                continue
            dq = deque([(y, x)])
            seen[y, x] = True
            comp = []
            edge = False
            while dq:
                cy, cx = dq.popleft()
                comp.append((cy, cx))
                if cy in (0, h - 1) or cx in (0, w - 1):
                    edge = True
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and white[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        dq.append((ny, nx))
            if edge or len(comp) < min_area:
                continue
            ys = [c[0] for c in comp]
            xs = [c[1] for c in comp]
            if max(ys) - min(ys) + 1 < min_span and max(xs) - min(xs) + 1 < min_span:
                continue
            kill.extend(comp)
    if kill:
        ky = np.array([c[0] for c in kill])
        kx = np.array([c[1] for c in kill])
        a[ky, kx, 3] = 0
    return Image.fromarray(a, "RGBA")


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
                    colors: int = 48, shadow: dict | None = None, key: bool = True,
                    qmode: str = "lab", chroma: float = 1.5,
                    hole_tol: int = 0, enclosed: bool = True) -> dict:
    im = Image.open(src).convert("RGBA")
    if key:
        im = key_border_white(im)
        if enclosed:
            im = key_enclosed_white(im)
    im = trim(im)
    im = bleed_colors(im)
    small = fit_height(im, size, max_w) if mode == "height" else fit_box(im, size, size)
    if hole_tol > 0:
        small = clean_enclosed_white(small, tol=hole_tol)
    rgb = quantize(small.convert("RGB"), pal, colors, qmode, chroma)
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
                                       job.get("colors", 48), job.get("shadow"),
                                       job.get("key", True), job.get("qmode", "lab"),
                                       job.get("chroma", 1.5), job.get("hole_tol", 0),
                                       job.get("enclosed", True)))
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    run(sys.argv[1])
