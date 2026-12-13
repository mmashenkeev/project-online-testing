"""Обрезка пустого низа у скриншотов для отчёта (docs/screenshots/r_*.png)."""
from PIL import Image
import numpy as np

BG = np.array([247, 246, 242])
SHOTS = ["catalog.png", "quiz.png", "result.png", "admin.png", "login.png"]

for name in SHOTS:
    path = f"docs/screenshots/{name}"
    im = Image.open(path).convert("RGB")
    arr = np.asarray(im).astype(int)
    h, w = arr.shape[:2]

    # снизу вверх ищем первую строку, где есть что-то кроме фона
    rows = (np.abs(arr - BG).max(axis=2) > 4).any(axis=1)
    content = [y for y in range(h) if rows[y]]
    bottom = (max(content) + 32) if content else h
    out = im.crop((0, 0, w, min(bottom, h)))
    out.save(f"docs/screenshots/r_{name}")
    print(name, (w, h), "→", out.size)
