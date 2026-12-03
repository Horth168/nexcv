r"""Generate brand PNGs (favicons, PWA icons, Telegram avatar / Mini App icon, OG image) and the real template
preview thumbnails shown in the gallery. Run from backend/:  .venv\\Scripts\\python scripts\\generate_assets.py
Outputs go to ../brand/png and ../web/public (committed, so deploys don't need Chromium for this)."""
import asyncio
import io
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from PIL import Image  # noqa: E402

from app.services import pdf  # noqa: E402
from app.services.catalog import TEMPLATES  # noqa: E402
from app.services.examples import sample_cv, sample_photo  # noqa: E402
from app.services.render import render_cv  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ICON = (ROOT / "brand" / "nexcv-icon.svg").read_text(encoding="utf-8")
ICON_DARK = (ROOT / "brand" / "nexcv-icon-dark.svg").read_text(encoding="utf-8")
PUB = ROOT / "web" / "public"
OUT = ROOT / "brand" / "png"
FONT = "<style>@import url('https://fonts.nexcv.internal/fonts.css');*{margin:0}body{font-family:'Inter Variable',sans-serif}</style>"


def page(body: str, w: int, h: int, bg: str = "transparent") -> str:
    return f"<html><head>{FONT}</head><body style='width:{w}px;height:{h}px;background:{bg};display:flex;align-items:center;justify-content:center;overflow:hidden'>{body}</body></html>"


def icon(size: int, pad: float = 0.0, dark: bool = False) -> str:
    inner = int(size * (1 - 2 * pad))
    return (ICON_DARK if dark else ICON).replace("<svg ", f"<svg width='{inner}' height='{inner}' ", 1)


async def shot(html: str, w: int, h: int, path: Path, transparent: bool = True) -> None:
    png = await pdf.html_to_png(html, width=w, height=h)
    img = Image.open(io.BytesIO(png))
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [
        (page(icon(32, 0.02), 32, 32), 32, 32, PUB / "favicon-32.png"),
        (page(icon(180, 0.08), 180, 180, "#F8FAFC"), 180, 180, PUB / "apple-touch-icon.png"),
        (page(icon(192, 0.06), 192, 192, "#F8FAFC"), 192, 192, PUB / "icon-192.png"),
        (page(icon(512, 0.06), 512, 512, "#F8FAFC"), 512, 512, PUB / "icon-512.png"),
        (page(icon(512, 0.2), 512, 512, "#F8FAFC"), 512, 512, PUB / "icon-maskable-512.png"),
        # Telegram bot avatar is shown in a circle: keep the mark inside the safe area
        (page(icon(640, 0.2), 640, 640, "#EEF3FD"), 640, 640, OUT / "telegram-bot-avatar-640.png"),
        (page(icon(512, 0.12), 512, 512, "#101827"), 512, 512, OUT / "telegram-miniapp-icon-512.png"),
        (page(f"<div style='display:flex;align-items:center;gap:28px'>{icon(150, dark=True)}<div><div style='font-size:96px;font-weight:750;letter-spacing:-3px;color:#F8FAFC'>Nex<span style=\"color:#7FA4F5\">CV</span></div><div style='font-size:30px;color:#CBD5E1;margin-top:6px'>Your Career. Your Next Move.</div><div style='margin-top:18px;height:4px;width:120px;background:#C7A66A;border-radius:4px'></div></div></div>",
              1200, 630, "radial-gradient(circle at 80% 20%, #26324A, #101827 60%)"), 1200, 630, PUB / "og-image.png"),
        (page(f"<div style='display:flex;align-items:center;gap:24px'>{icon(110)}<div style='font-size:72px;font-weight:750;letter-spacing:-2px;color:#101827'>Nex<span style=\"color:#356AE6\">CV</span></div></div>",
              640, 360, "#F8FAFC"), 640, 360, OUT / "telegram-miniapp-cover-640x360.png"),
    ]
    for html, w, h, path in jobs:
        await shot(html, w, h, path)
        print("wrote", path.relative_to(ROOT))
    for size in (512, 1024):
        await shot(page(icon(size, 0.06), size, size, "#F8FAFC"), size, size, OUT / f"nexcv-icon-{size}.png")
    # template previews: real renders of the sample CV
    (PUB / "templates").mkdir(parents=True, exist_ok=True)
    for spec in TEMPLATES:
        data = sample_cv("en")
        data["personal"]["photo"] = sample_photo()
        html = render_cv(data, spec["id"], "en", watermark=False, for_pdf=True)
        png = await pdf.html_to_png(html, width=794, height=1123)
        img = Image.open(io.BytesIO(png)).convert("RGB")
        img.thumbnail((420, 600), Image.LANCZOS)
        img.save(PUB / "templates" / f"{spec['id']}.jpg", "JPEG", quality=84, optimize=True)
        print("preview", spec["id"])
    await pdf.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
