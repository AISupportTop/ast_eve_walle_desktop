import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(ROOT, "worker", "out", "pet-debug.png")
OUT_DIR = os.path.join(ROOT, "assets")
os.makedirs(OUT_DIR, exist_ok=True)


def tight_crop(img: Image.Image) -> Image.Image:
    bbox = img.getbbox()
    return img.crop(bbox) if bbox else img


def fit_height(img: Image.Image, target_h: int) -> Image.Image:
    ratio = target_h / max(1, img.height)
    return img.resize((max(1, int(img.width * ratio)), target_h), Image.Resampling.LANCZOS)


def make_rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def load_bold_font(px: int) -> ImageFont.FreeTypeFont:
    for path in (
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\calibrib.ttf",
    ):
        if os.path.exists(path):
            return ImageFont.truetype(path, px)
    return ImageFont.load_default()


def build_icon() -> None:
    src = Image.open(SRC).convert("RGBA")
    w, h = src.size
    walle_raw = tight_crop(src.crop((0, 0, w // 2, h)))
    eve_raw = tight_crop(src.crop((w // 2, 0, w, h)))

    S = 512
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # Rich dark sci-fi gradient background
    bg = Image.new("RGBA", (S, S), (8, 18, 34, 255))
    bg_px = bg.load()
    for y in range(S):
        for x in range(S):
            dx = (x - S * 0.58) / S
            dy = (y - S * 0.35) / S
            dist = min(1.0, (dx * dx + dy * dy) ** 0.5 * 1.45)
            r = int(20 * (1 - dist) + 7 * dist)
            g = int(52 * (1 - dist) + 14 * dist)
            b = int(90 * (1 - dist) + 28 * dist)
            bg_px[x, y] = (r, g, b, 255)

    # Soft character aura glows (amber for WALL·E bottom-left, cyan for EVE top-right)
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((18, 195, 315, 485), fill=(245, 166, 35, 78))
    gd.ellipse((215, 35, 495, 325), fill=(68, 224, 255, 88))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=42))
    bg = Image.alpha_composite(bg, glow)

    # Apply rounded-square icon mask
    mask = make_rounded_mask(S, radius=112)
    canvas.paste(bg, (0, 0), mask)

    # Place WALL·E (bottom-left) and EVE (right-upper)
    walle = fit_height(walle_raw, 275)
    eve = fit_height(eve_raw, 270)

    # Subtle drop shadows under characters
    def paste_with_shadow(base: Image.Image, sprite: Image.Image, pos: tuple[int, int]) -> None:
        alpha = sprite.getchannel("A")
        sh = Image.new("RGBA", sprite.size, (0, 0, 0, 130))
        sh.putalpha(alpha.point(lambda a: int(a * 0.55)))
        sh = sh.filter(ImageFilter.GaussianBlur(radius=10))
        base.alpha_composite(sh, (pos[0], pos[1] + 10))
        base.alpha_composite(sprite, pos)

    paste_with_shadow(canvas, walle, (26, S - walle.height - 26))
    paste_with_shadow(canvas, eve, (S - eve.width - 28, 118))

    # Crisp glowing "AI" pill badge (top-left) — readable even at 32px/48px
    badge = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(badge)
    box = (32, 30, 212, 136)
    bd.rounded_rectangle(box, radius=32, fill=(8, 22, 42, 232), outline=(92, 234, 255, 255), width=6)

    font = load_bold_font(78)
    tb = bd.textbbox((0, 0), "AI", font=font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    tx = box[0] + (box[2] - box[0] - tw) // 2 - tb[0]
    ty = box[1] + (box[3] - box[1] - th) // 2 - tb[1] - 2
    # Subtle glow behind "AI"
    text_glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    tgd = ImageDraw.Draw(text_glow)
    tgd.text((tx, ty), "AI", font=font, fill=(85, 235, 255, 190))
    text_glow = text_glow.filter(ImageFilter.GaussianBlur(radius=6))
    badge = Image.alpha_composite(badge, text_glow)
    bd = ImageDraw.Draw(badge)
    bd.text((tx, ty), "AI", font=font, fill=(238, 252, 255, 255))

    canvas = Image.alpha_composite(canvas, badge)

    # Outer glossy cyan rim border
    border = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    brd = ImageDraw.Draw(border)
    brd.rounded_rectangle((6, 6, S - 7, S - 7), radius=108, outline=(105, 232, 255, 175), width=8)
    canvas = Image.alpha_composite(canvas, border)

    # Re-mask cleanly to guarantee transparent corners
    final = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    final.paste(canvas, (0, 0), mask)

    png_path = os.path.join(OUT_DIR, "icon.png")
    ico_path = os.path.join(OUT_DIR, "icon.ico")
    final.resize((256, 256), Image.Resampling.LANCZOS).save(png_path, format="PNG")
    final.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print("CREATED:", png_path, ico_path)


if __name__ == "__main__":
    build_icon()
