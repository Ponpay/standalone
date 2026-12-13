"""Membangun pitch deck Standalone (10 slide) mengikuti gaya referensi."""
import os
from PIL import Image, ImageDraw

BASE = r"C:\Users\Naufal\standalone\docs\demo"
IMG = os.path.join(BASE, "img")
PREP = os.path.join(BASE, "img", "prep")
os.makedirs(PREP, exist_ok=True)

# (nama, crop box relatif (l,t,r,b), radius)
JOBS = [
    ("03-dashboard.png", "shot-dashboard.png", (0.00, 0.00, 1.00, 0.93), 28),
    ("05-partners.png",  "shot-partners.png",  (0.00, 0.00, 0.66, 0.70), 28),
    ("06-courses.png",   "shot-courses.png",   (0.00, 0.00, 0.66, 0.70), 28),
    ("04-settings.png",  "shot-settings.png",  (0.00, 0.06, 0.66, 0.86), 28),
    ("08-github.png",    "shot-github.png",    (0.00, 0.00, 1.00, 0.72), 28),
    ("01-landing.png",   "shot-landing.png",   (0.00, 0.00, 1.00, 0.95), 28),
]

def round_corners(im, radius):
    im = im.convert("RGBA")
    mask = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], radius=radius, fill=255)
    im.putalpha(mask)
    return im

for src, dst, box, radius in JOBS:
    p = os.path.join(IMG, src)
    if not os.path.exists(p):
        print("lewati (tidak ada):", src); continue
    im = Image.open(p).convert("RGB")
    w, h = im.size
    l, t, r, b = box
    im = im.crop((int(w*l), int(h*t), int(w*r), int(h*b)))
    # perkecil agar file ringan (maks lebar 1800 px)
    if im.size[0] > 1800:
        ratio = 1800 / im.size[0]
        im = im.resize((1800, int(im.size[1]*ratio)), Image.LANCZOS)
    im = round_corners(im, radius)
    im.save(os.path.join(PREP, dst))
    print(f"{dst:<22} {im.size[0]}x{im.size[1]}")
print("selesai prep gambar")
