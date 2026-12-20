# Generates ProVia launcher icons + web icon from the original PNG.
# Usage: python android/make-icons.py
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "b3f1b7d9-dbb1-4709-9758-e02bbdff7505.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
WWW = ROOT / "www"
WWW.mkdir(exist_ok=True)

src = Image.open(SRC).convert("RGB")
W, H = src.size

# Rounded-square bounds of the icon inside the black canvas
X0, Y0, X1, Y1 = 75, 66, 1179, 1185
R = 238

BG = (251, 241, 228)  # cream matching the icon

def rounded_icon(size, corner_ratio=1.0, zoom=1.0):
    """Cream rounded-square icon on transparent background."""
    ss = 4
    # 1) crop the icon region and paste on cream
    crop = src.crop((X0, Y0, X1, Y1))
    cw, ch = crop.size
    # square canvas centered
    side = max(cw, ch)
    sq = Image.new("RGB", (side, side), BG)
    sq.paste(crop, ((side - cw) // 2, (side - ch) // 2))
    # 2) rounded-rect mask (supersampled)
    m = Image.new("L", (size * ss, size * ss), 0)
    d = ImageDraw.Draw(m)
    rad = int(min(size * ss * 0.215 * corner_ratio, size * ss / 2))
    d.rounded_rectangle([0, 0, size * ss - 1, size * ss - 1], radius=rad, fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    if zoom != 1.0:
        # zoom about center
        s2 = int(size * zoom)
        big = sq.resize((s2, s2), Image.LANCZOS)
        off = (s2 - size) // 2
        sq = big.crop((off, off, off + size, off + size))
        m2 = Image.new("L", (s2, s2), 0)
        d2 = ImageDraw.Draw(m2)
        r2 = int(rad * zoom)
        d2.rounded_rectangle([off, off, off + size - 1, off + size - 1], radius=r2, fill=255)
        m = m2.crop((off, off, off + size, off + size))
    else:
        sq = sq.resize((size, size), Image.LANCZOS)
    out = sq.convert("RGBA")
    out.putalpha(m)
    return out

def round_icon(size, zoom=1.0):
    ss = 4
    crop = src.crop((X0, Y0, X1, Y1))
    cw, ch = crop.size
    side = max(cw, ch)
    sq = Image.new("RGB", (side, side), BG)
    sq.paste(crop, ((side - cw) // 2, (side - ch) // 2))
    s2 = int(size * zoom)
    big = sq.resize((s2, s2), Image.LANCZOS)
    off = (s2 - size) // 2
    sq = big.crop((off, off, off + size, off + size))
    m = Image.new("L", (size * ss, size * ss), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([0, 0, size * ss - 1, size * ss - 1], fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    out = sq.convert("RGBA")
    out.putalpha(m)
    return out

# --- legacy launcher icons ---
sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for dpi, s in sizes.items():
    d = RES / f"mipmap-{dpi}"
    d.mkdir(parents=True, exist_ok=True)
    rounded_icon(s).save(d / "ic_launcher.png")
    round_icon(s, 1.18).save(d / "ic_launcher_round.png")

# --- adaptive icon foreground (432x432 = 108dp @ xxxhdpi) ---
# Artwork is scaled to 70% of the 108dp canvas (was 94% then 78%): the clock + bars stay
# comfortably inside the 72dp adaptive viewport / 66dp safe zone with generous margins on
# circle, squircle and rounded-square masks (One UI) instead of looking zoomed in.
fg_sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
for dpi, s in fg_sizes.items():
    d = RES / f"drawable-{dpi}"
    d.mkdir(parents=True, exist_ok=True)
    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    inner = int(s * 0.70)
    ic = rounded_icon(inner)
    canvas.paste(ic, ((s - inner) // 2, (s - inner) // 2), ic)
    canvas.save(d / "ic_launcher_foreground.png")

# --- web / notification icon ---
rounded_icon(192).save(WWW / "icon.png")
rounded_icon(512).save(ROOT / "www" / "icon-512.png")
print("icons generated")
