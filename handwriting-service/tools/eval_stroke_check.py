"""
Đánh giá điểm hình dạng (stroke_check) trên ẢNH NGƯỜI HỌC THẬT của bạn để hiệu chỉnh ngưỡng.

Cấu trúc thư mục giống notebook: <thư_mục>/<người_viết>/<chữ>_<số>.png  (tên file bắt đầu bằng chữ Hán đúng).
Chạy (trong thư mục handwriting-service):  python tools/eval_stroke_check.py <thư_mục_ảnh_người_học>

In ra: phân bố điểm khi so ảnh với ĐÚNG chữ và khi so với một chữ KHÁC (đối chứng), AUC, tỉ lệ nét bị báo thiếu.
Nếu điểm "đúng chữ" của người học thật thấp hơn nhiều so với chữ in, hãy nới ngưỡng trong stroke_check.py (TOL, MISSING_COV, ánh xạ trong shape_score).
"""
import os
import random
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.environ.get("HANDWRITING_MODEL_DIR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "model")))
import stroke_check as sc  # noqa: E402
from photo_cleanup import clean_photo, needs_cleanup  # noqa: E402
from preprocess import load_ink  # noqa: E402

root = sys.argv[1] if len(sys.argv) > 1 else ""
if not os.path.isdir(root):
    sys.exit("Dùng: python tools/eval_stroke_check.py <thư_mục_ảnh_người_học>")
avail = sc.available_chars(); random.seed(0); items = []
for dp, _, fs in os.walk(root):
    for f in fs:
        ch = f.split("_")[0].split(".")[0]
        if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp")) and len(ch) == 1 and ch in avail:
            items.append((os.path.join(dp, f), ch))
if not items:
    sys.exit("Không có ảnh hợp lệ (tên file phải bắt đầu bằng đúng một chữ Hán có dữ liệu nét).")
chars = sorted({c for _, c in items}); ok, wr, miss, strokes = [], [], 0, 0
for path, ch in items:
    with Image.open(path) as im:
        im.load(); cl = needs_cleanup(im)
        if cl:
            im, found = clean_photo(im)
            if not found:
                continue
        ink = load_ink(im)
    r = sc.analyze(ink, [ch], cleanup=cl)
    if not r.get("available"):
        continue
    ok.append(r["shape_score"]); miss += sum(s["status"] == "missing" for s in r["strokes"]); strokes += len(r["strokes"])
    other = random.choice([c for c in chars if c != ch] or [ch]); r2 = sc.analyze(ink, [other], cleanup=cl)
    wr.append(r2["shape_score"] if r2.get("available") else 0)
ok, wr = np.array(ok), np.array(wr)
auc = np.mean([(a > b) + 0.5 * (a == b) for a in ok for b in wr])
print(f"{len(ok)} ảnh | điểm ĐÚNG chữ: TB {ok.mean():.0f}, p10 {np.percentile(ok, 10):.0f}, p50 {np.median(ok):.0f} | điểm SAI chữ: TB {wr.mean():.0f}, p90 {np.percentile(wr, 90):.0f}")
print(f"AUC đúng/sai chữ: {auc:.3f} | nét bị báo thiếu: {miss}/{strokes} ({miss / max(strokes, 1):.1%})")
