"""
So sánh nét viết của người học với CHỮ CHUẨN để chấm điểm hình dạng và gợi ý sửa (thiếu nét, lệch nét, nét thừa).

KHÔNG liên quan tới nhận diện: model/preprocess/endpoint /recognize giữ nguyên. Module này chỉ đo trên ảnh mực đã có.

Dữ liệu chuẩn: strokes_medians.json = đường xương (median) của TỪNG NÉT theo THỨ TỰ NÉT chuẩn, lấy từ Make Me a Hanzi
(graphics.txt; dữ liệu phái sinh từ font Arphic, giấy phép Arphic Public License - xem docs/handwriting-model.md). Toạ độ 0..1024, y hướng xuống.

Cách làm (không phải học máy):
 1) chuẩn hoá mực của người dùng về khung SIZE x SIZE (cắt theo bbox, giữ tỉ lệ, chừa lề) và tính bản đồ khoảng cách tới mực;
 2) tìm biến đổi (co giãn x/y + tịnh tiến) đặt chữ chuẩn lên ảnh sao cho khoảng cách trung bình nhỏ nhất (có chặn trần để nét bị thiếu không kéo lệch cả chữ);
 3) với mỗi nét chuẩn: tỉ lệ điểm trên nét nằm gần mực = độ phủ; nét thiếu/lệch có độ phủ thấp;
 4) mực của người dùng nằm xa mọi nét chuẩn = nét thừa.
Đây là ước lượng THAM KHẢO: nét thiếu nằm sát nét khác có thể bị bỏ sót, chữ viết quá khác kiểu chuẩn có thể bị báo lệch.
"""
import json
import math
import os

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SIZE = 128                 # lưới chuẩn hoá
MARGIN = 0.12              # lề quanh chữ (giống preprocess)
STEP = 2.0                 # khoảng cách lấy mẫu điểm trên mỗi nét (đơn vị lưới)
CAP = 10.0                 # chặn trần khoảng cách khi căn chỉnh (nét thiếu không kéo lệch cả chữ)
TOL = 5.0                  # điểm trên nét chuẩn cách ĐƯỜNG XƯƠNG nét viết <= TOL coi là "được phủ"
TOL_P = 5.0                # điểm trên đường xương nét viết cách nét chuẩn > TOL_P coi là "thừa"
ALLOW = 9.0                # bán kính vùng cho phép quanh nét chuẩn; mực nằm ngoài = nét thừa
MISSING_COV = 0.5          # độ phủ của một nét < ngưỡng này = thiếu/lệch
PARTIAL_COV = 0.75         # nằm giữa hai ngưỡng = chưa khớp hoàn toàn
INK_THR = 0.25             # cùng ngưỡng mực với preprocess.py

_DATA = None
_DATA_PATH = os.environ.get("HANDWRITING_STROKES_PATH", os.path.join(os.path.dirname(os.path.abspath(__file__)), "strokes_medians.json"))


def _load():
    global _DATA
    if _DATA is None:
        try:
            _DATA = json.load(open(_DATA_PATH, encoding="utf-8"))
        except (OSError, ValueError):
            _DATA = {}
    return _DATA


def available_chars():
    return set(_load().keys())


def stroke_count(ch):
    d = _load().get(ch)
    return len(d) if d else None


# ---------------------------------------------------------------- hình học nét chuẩn
def _resample(poly, step):
    pts = np.asarray(poly, dtype=float)
    if len(pts) == 1:
        return pts
    seg = np.hypot(*np.diff(pts, axis=0).T)
    cum = np.concatenate([[0], np.cumsum(seg)])
    n = max(2, int(cum[-1] / step) + 1)
    t = np.linspace(0, cum[-1], n)
    return np.stack([np.interp(t, cum, pts[:, 0]), np.interp(t, cum, pts[:, 1])], axis=1)


def _normalize_target(strokes):
    """Đưa các nét chuẩn về khung SIZE (cắt theo bbox, giữ tỉ lệ, chừa lề). Trả về (danh sách mảng điểm theo nét, độ dài từng nét)."""
    allp = np.concatenate([np.asarray(s, float) for s in strokes])
    mn, mx = allp.min(0), allp.max(0)
    span = max(float((mx - mn).max()), 1.0)
    scale = SIZE * (1 - 2 * MARGIN) / span
    off = (SIZE - (mx - mn) * scale) / 2 - mn * scale
    out = []
    for s in strokes:
        p = np.asarray(s, float) * scale + off
        out.append(_resample(p, STEP))
    return out, scale / (SIZE / 1024.0)  # hệ số quy đổi để phân loại nét theo kích thước chữ


def _turning(poly):
    pts = np.asarray(poly, float)
    if len(pts) < 3:
        return 0.0
    v = np.diff(pts, axis=0)
    ang = np.degrees(np.arctan2(v[:, 1], v[:, 0]))
    d = np.abs((np.diff(ang) + 180) % 360 - 180)
    return float(d.sum())


def stroke_type(poly, glyph_span):
    """Phân loại nét theo hướng đường xương (toạ độ y hướng xuống). Chỉ là nhãn mô tả để người học dễ hình dung."""
    p = np.asarray(poly, float)
    v = p[-1] - p[0]
    length = float(np.hypot(*v))
    path = float(np.hypot(*np.diff(p, axis=0).T).sum()) if len(p) > 1 else 0.0
    ang = math.degrees(math.atan2(v[1], v[0]))
    if path < 0.13 * glyph_span:
        return "chấm"
    if _turning(poly) >= 75 and length > 0.05 * glyph_span:
        return "gập/móc"
    if abs(ang) <= 25 or abs(ang) >= 155:
        return "ngang"
    if 65 <= ang <= 115:
        return "sổ"
    if 115 < ang < 155:
        return "phẩy"
    if 25 < ang < 65:
        return "mác"
    if -65 <= ang < -25:
        return "hất"
    return "xiên"


def _where(cx, cy):
    col = "bên trái" if cx < SIZE / 3 else ("bên phải" if cx > 2 * SIZE / 3 else "")
    row = "phía trên" if cy < SIZE / 3 else ("phía dưới" if cy > 2 * SIZE / 3 else "")
    if not col and not row:
        return "ở giữa chữ"
    return " ".join(x for x in (row, col) if x)


# ---------------------------------------------------------------- mực của người dùng
def user_mask(ink):
    """ink: mảng float 0..1 (1 = mực) kích thước gốc. Trả về (mask SIZE x SIZE bool, thông tin khung) hoặc (None, None) nếu trống."""
    ink = np.asarray(ink, dtype=np.float32)
    m = ink > INK_THR
    if not m.any():
        return None, None
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop = ink[y0:y1, x0:x1]
    h, w = crop.shape
    s = SIZE * (1 - 2 * MARGIN) / max(h, w)
    nh, nw = max(1, round(h * s)), max(1, round(w * s))
    im = Image.fromarray((np.clip(crop, 0, 1) * 255).astype(np.uint8)).resize((nw, nh), Image.BILINEAR)
    canvas = np.zeros((SIZE, SIZE), np.float32)
    oy, ox = (SIZE - nh) // 2, (SIZE - nw) // 2
    canvas[oy:oy + nh, ox:ox + nw] = np.asarray(im, np.float32) / 255.0
    frame = {"bbox_h": float(h) / ink.shape[0], "bbox_w": float(w) / ink.shape[1]}
    return canvas > 0.35, frame



def _thin(mask):
    """Làm mỏng nét về đường xương 1 pixel (Zhang-Suen, thuần numpy) để so sánh KHÔNG phụ thuộc độ dày bút."""
    img = mask.astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            P = np.pad(img, 1)
            p2, p3, p4, p5 = P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:], P[2:, 2:]
            p6, p7, p8, p9 = P[2:, 1:-1], P[2:, :-2], P[1:-1, :-2], P[:-2, :-2]
            B = p2.astype(int) + p3 + p4 + p5 + p6 + p7 + p8 + p9
            A = ((p2 == 0) & (p3 == 1)).astype(int) + ((p3 == 0) & (p4 == 1)) + ((p4 == 0) & (p5 == 1)) + ((p5 == 0) & (p6 == 1)) \
                + ((p6 == 0) & (p7 == 1)) + ((p7 == 0) & (p8 == 1)) + ((p8 == 0) & (p9 == 1)) + ((p9 == 0) & (p2 == 1))
            if step == 0:
                c3, c4 = (p2 * p4 * p6 == 0), (p4 * p6 * p8 == 0)
            else:
                c3, c4 = (p2 * p4 * p8 == 0), (p2 * p6 * p8 == 0)
            rm = (img == 1) & (B >= 2) & (B <= 6) & (A == 1) & c3 & c4
            if rm.any():
                img[rm] = 0
                changed = True
        if not changed:
            return img.astype(bool)

# ---------------------------------------------------------------- căn chỉnh
_SCALES = (0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3)
_SHIFTS = np.arange(-16, 17, 4, dtype=float)


def _lookup(D, X, Y):
    xi = np.clip(np.rint(X).astype(int), 0, SIZE - 1)
    yi = np.clip(np.rint(Y).astype(int), 0, SIZE - 1)
    out = D[yi, xi]
    inside = (X >= 0) & (X <= SIZE - 1) & (Y >= 0) & (Y <= SIZE - 1)
    return np.where(inside, out, CAP)


_ROTS = (-8.0, 0.0, 8.0)   # độ; chữ viết tay hay bị nghiêng


def _rot(P, deg):
    c = SIZE / 2.0
    a = math.radians(deg)
    R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
    return (P - c) @ R.T + c


def _best_transform(P, D):
    """Tìm (xoay, co giãn x/y, tịnh tiến) làm khoảng cách trung bình (chặn trần CAP) từ nét chuẩn tới nét viết nhỏ nhất."""
    c = SIZE / 2.0
    best = (1e9, 1.0, 1.0, 0.0, 0.0, 0.0)

    def run(rots, scales_x, scales_y, shx, shy):
        nonlocal best
        for rot in rots:
            Pr = _rot(P, rot)
            for sx in scales_x:
                for sy in scales_y:
                    bx = c + sx * (Pr[:, 0] - c)
                    by = c + sy * (Pr[:, 1] - c)
                    X = bx[:, None, None] + shx[None, :, None]
                    Y = by[:, None, None] + shy[None, None, :]
                    cost = np.minimum(_lookup(D, X, Y), CAP).mean(axis=0)
                    i, j = np.unravel_index(np.argmin(cost), cost.shape)
                    if cost[i, j] < best[0]:
                        best = (float(cost[i, j]), sx, sy, float(shx[i]), float(shy[j]), rot)

    run(_ROTS, _SCALES, _SCALES, _SHIFTS, _SHIFTS)
    _, sx0, sy0, tx0, ty0, r0 = best
    fine = np.arange(-3, 3.1, 1.0)
    run([r0 - 3, r0, r0 + 3], [sx0 - 0.05, sx0, sx0 + 0.05], [sy0 - 0.05, sy0, sy0 + 0.05], tx0 + fine, ty0 + fine)
    return best


# ---------------------------------------------------------------- phân tích chính
def analyze_char(mask, ch):
    """So mask người dùng với chữ chuẩn `ch`. Trả về dict (hoặc None nếu thiếu dữ liệu nét của chữ)."""
    strokes = _load().get(ch)
    if not strokes:
        return None
    polys, _ = _normalize_target(strokes)
    P = np.concatenate(polys)
    skel = _thin(mask)
    if skel.sum() < 8:
        return None
    D = ndi.distance_transform_edt(~skel)               # khoảng cách tới ĐƯỜNG XƯƠNG nét viết
    cost, sx, sy, tx, ty, rot = _best_transform(P, D)
    c = SIZE / 2.0

    def tf(pts):
        pr = _rot(pts, rot)
        return np.stack([c + sx * (pr[:, 0] - c) + tx, c + sy * (pr[:, 1] - c) + ty], axis=1)

    glyph_span = SIZE * (1 - 2 * MARGIN)
    items, cov_all = [], []
    for i, poly in enumerate(polys):
        q = tf(poly)
        d = _lookup(D, q[:, 0], q[:, 1])
        cov = float((d <= TOL).mean())
        cx, cy = poly.mean(axis=0)
        items.append({"index": i + 1, "type": stroke_type(poly, glyph_span), "coverage": round(cov, 3),
                      "status": "ok" if cov >= PARTIAL_COV else ("partial" if cov >= MISSING_COV else "missing"),
                      "where": _where(cx, cy)})
        cov_all.append(d <= TOL)
    coverage = float(np.concatenate(cov_all).mean())

    # độ chính xác (precision): điểm ẢNH của nét viết nằm gần một nét chuẩn đã căn chỉnh. Dùng điểm ảnh (không dùng đường xương) và bù
    # nửa độ dày nét để nét dày/ảnh chụp không sinh "râu" bị tính nhầm là nét thừa.
    Q = tf(P)
    T = np.zeros((SIZE, SIZE), bool)
    T[np.clip(np.rint(Q[:, 1]).astype(int), 0, SIZE - 1), np.clip(np.rint(Q[:, 0]).astype(int), 0, SIZE - 1)] = True
    DT = ndi.distance_transform_edt(~T)
    half = float(np.median(ndi.distance_transform_edt(mask)[skel]))      # nửa độ dày nét của người viết
    far = mask & (DT > half + TOL_P)
    n_ink = max(int(mask.sum()), 1)
    extra_ratio = float(far.sum()) / n_ink
    precision = 1.0 - extra_ratio
    regions = []
    lab, n = ndi.label(ndi.binary_dilation(far, iterations=2), structure=np.ones((3, 3)))
    for k in range(1, n + 1):
        yy, xx = np.where((lab == k) & far)
        if len(yy) >= max(30, 0.04 * n_ink):
            regions.append({"where": _where(float(xx.mean()), float(yy.mean())), "share": round(len(yy) / n_ink, 3)})
    regions.sort(key=lambda r: -r["share"])

    return {"char": ch, "stroke_count": len(polys), "coverage": round(coverage, 3), "precision": round(precision, 3),
            "extra_ratio": round(extra_ratio, 3), "align_cost": round(cost, 2), "strokes": items,
            "extra_regions": regions[:3], "scale": [round(sx, 2), round(sy, 2)], "rotation": round(rot, 1)}


def shape_score(coverage, precision):
    """Điểm hình dạng 0-100: điểm F1 giữa độ phủ nét chuẩn và độ chính xác của nét viết, ánh xạ tuyến tính [0.50, 0.88] -> [0, 100].
    Ánh xạ được hiệu chỉnh bằng chữ in nhiều font (đúng chữ ~79-87, sai chữ ~30-40), KHÔNG phải bằng chữ viết tay thật: cần hiệu chỉnh lại
    bằng ảnh người học (tools/eval_stroke_check.py)."""
    f1 = 2 * coverage * precision / (coverage + precision + 1e-9)
    return int(round(100 * max(0.0, min(1.0, (f1 - 0.50) / 0.38))))


def build_hints(res):
    """Gợi ý sửa bằng tiếng Việt từ kết quả phân tích: chỉ nói những gì đo được (nét thiếu/lệch, nét thừa, kích thước)."""
    ch, st = res["char"], res["strokes"]
    n = len(st)
    missing = [s for s in st if s["status"] == "missing"]
    partial = [s for s in st if s["status"] == "partial"]
    hints = []
    if n and len(missing) >= max(3, math.ceil(n / 2)):
        hints.append({"kind": "structure", "text": f"Nhiều nét chưa khớp ({len(missing)}/{n} nét): hãy kiểm tra lại cấu trúc chữ và viết đủ {n} nét theo thứ tự chuẩn."})
    else:
        for s in missing[:3]:
            hints.append({"kind": "missing", "stroke": s["index"], "text": f"Nét thứ {s['index']} ({s['type']}, {s['where']}) có vẻ thiếu hoặc lệch nhiều so với chữ chuẩn."})
        for s in partial[:2]:
            hints.append({"kind": "partial", "stroke": s["index"], "text": f"Nét thứ {s['index']} ({s['type']}, {s['where']}) viết chưa sát chữ chuẩn (khớp khoảng {round(100 * s['coverage'])}%)."})
    for r in res["extra_regions"][:2]:
        hints.append({"kind": "extra", "text": f"Có nét thừa hoặc nét lạ {r['where']}: hãy kiểm tra lại."})
    if not res["extra_regions"] and res["extra_ratio"] > 0.25:
        hints.append({"kind": "extra", "text": "Có khá nhiều nét thừa hoặc nét viết lệch xa chữ chuẩn."})
    fr = res.get("frame")
    if fr and not res.get("cleanup") and max(fr["bbox_h"], fr["bbox_w"]) < 0.4:
        hints.append({"kind": "frame", "text": "Chữ hơi nhỏ so với khung: hãy viết to, rõ nét để dễ nhận diện."})
    if not hints:
        hints.append({"kind": "ok", "text": f"Các nét chính đều khớp với chữ chuẩn {ch}."})
    return hints


def analyze(ink, chars, cleanup=False):
    """Phân tích với từng chữ trong `chars` (các chữ của từ đang luyện), chọn chữ khớp nhất.
    Trả về dict {available: bool, ...}; khi available=True có: char, stroke_count, coverage, precision, shape_score, strokes[], hints[], order[]."""
    chars = [c for c in dict.fromkeys(chars) if c in _load()]
    if not chars:
        return {"available": False, "reason": "no_stroke_data"}
    mask, frame = user_mask(ink)
    if mask is None:
        return {"available": False, "reason": "blank"}
    best = None
    for ch in chars:
        r = analyze_char(mask, ch)
        if r is None:
            continue
        miss = sum(1 for x in r["strokes"] if x["status"] == "missing")
        part = sum(1 for x in r["strokes"] if x["status"] == "partial")
        # Mỗi nét thiếu/lệch bị trừ điểm riêng: một chữ thiếu nét không thể được 100 điểm dù phần còn lại khớp
        r["shape_score"] = max(0, shape_score(r["coverage"], r["precision"]) - round(max(8 * miss, 60 * miss / len(r["strokes"]))) - 3 * min(part, 5))
        if best is None or r["shape_score"] > best["shape_score"]:
            best = r
    if best is None:
        return {"available": False, "reason": "too_little_ink"}
    best.update(available=True, frame=frame, cleanup=bool(cleanup), candidates_checked=chars)
    best["hints"] = build_hints(best)
    best["order"] = [{"index": s["index"], "type": s["type"]} for s in best["strokes"]]
    return best
