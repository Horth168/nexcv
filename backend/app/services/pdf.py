"""PDF generation with headless Chromium (Playwright).

Why Chromium: it shapes Khmer and Chinese correctly (HarfBuzz), embeds subset fonts, produces real selectable /
searchable text, and handles multi-page flow with CSS page-break rules. ReportLab (used by TicketNest for
invoices) cannot shape Khmer, so it was not reused.

Security: the page has no network access. Every request is intercepted; only our bundled font files are served
(from backend/app/assets/fonts) and everything else is aborted, so user content can't make the server fetch URLs.
"""
from __future__ import annotations

import asyncio
import logging
import mimetypes
from pathlib import Path

from app.services.render import FONT_DIR

log = logging.getLogger("nexcv.pdf")
FONT_HOST = "https://fonts.nexcv.internal/"

_pw = None
_browser = None
_loop = None
_lock: asyncio.Lock | None = None
_sem: asyncio.Semaphore | None = None
from app.config import settings

MAX_CONCURRENT = max(1, settings.PDF_MAX_CONCURRENT)   # concurrent renders per process (bounds memory)


def _bind_loop() -> None:
    """The browser belongs to one event loop. Under uvicorn there is exactly one; test clients may use several."""
    global _pw, _browser, _loop, _lock, _sem
    loop = asyncio.get_running_loop()
    if loop is not _loop:
        _pw = _browser = None
        _loop, _lock, _sem = loop, asyncio.Lock(), asyncio.Semaphore(MAX_CONCURRENT)


async def _get_browser():
    global _pw, _browser
    async with _lock:
        if _browser is None or not _browser.is_connected():
            from playwright.async_api import async_playwright
            _pw = await async_playwright().start()
            _browser = await _pw.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu",
                                                        "--no-zygote", "--disable-extensions"])
    return _browser


async def _route(route):
    url = route.request.url
    if url.startswith(FONT_HOST):
        name = Path(url[len(FONT_HOST):].split("?")[0]).name
        path = FONT_DIR / name
        if path.is_file() and path.resolve().parent == FONT_DIR.resolve():
            ctype = "text/css" if name.endswith(".css") else (mimetypes.guess_type(name)[0] or "font/woff2")
            await route.fulfill(status=200, body=path.read_bytes(), headers={"content-type": ctype,
                                                                             "access-control-allow-origin": "*"})
            return
    if url.startswith("data:"):
        await route.continue_()
        return
    await route.abort()


async def html_to_pdf(html: str, *, title: str = "CV") -> bytes:
    _bind_loop()
    async with _sem:
        browser = await _get_browser()
        ctx = await browser.new_context()   # our templates contain no scripts; user text is HTML-escaped
        try:
            page = await ctx.new_page()
            await page.route("**/*", _route)
            await page.set_content(html, wait_until="load")
            await page.evaluate("document.fonts.ready")
            await page.emulate_media(media="print")
            return await page.pdf(format="A4", print_background=True, prefer_css_page_size=True, tagged=True,
                                  outline=False)
        finally:
            await ctx.close()


async def html_to_png(html: str, *, width: int = 794, height: int = 1123) -> bytes:
    """Thumbnail of the first page (template gallery previews)."""
    _bind_loop()
    async with _sem:
        browser = await _get_browser()
        ctx = await browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1)
        try:
            page = await ctx.new_page()
            await page.route("**/*", _route)
            await page.set_content(html, wait_until="load")
            await page.evaluate("document.fonts.ready")
            await page.emulate_media(media="print")
            return await page.screenshot(clip={"x": 0, "y": 0, "width": width, "height": height}, type="png")
        finally:
            await ctx.close()


async def shutdown() -> None:
    global _pw, _browser
    try:
        if _browser and asyncio.get_running_loop() is _loop:
            await _browser.close()
            if _pw:
                await _pw.stop()
    except Exception:  # noqa: BLE001
        pass
    _browser = _pw = None
