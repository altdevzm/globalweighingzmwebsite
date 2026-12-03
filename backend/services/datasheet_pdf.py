import os
import io
from datetime import datetime, timezone

try:
    import pymupdf as fitz
except ImportError:
    import fitz  # type: ignore

from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _find_logo() -> str | None:
    for path in (
        os.path.join(BASE_DIR, "..", "app", "public", "assets", "img", "logo100.png"),
        os.path.join(BASE_DIR, "..", "app", "dist", "assets", "img", "logo100.png"),
        os.path.join(os.path.expanduser("~"), "public_html", "assets", "img", "logo100.png"),
    ):
        norm = os.path.normpath(path)
        if os.path.isfile(norm):
            return norm
    return None


def _resolve_product_image(img_url: str | None) -> str | None:
    if not img_url or not isinstance(img_url, str):
        return None
    clean = img_url.split("?")[0].strip()
    if clean.startswith("/api/v1/uploads/"):
        fname = clean.replace("/api/v1/uploads/", "", 1).lstrip("/")
        p = os.path.join(BASE_DIR, "minio_store", "products", fname)
        if os.path.isfile(p):
            return p
    if clean.startswith("/assets/"):
        rel = clean.lstrip("/")
        for root in (
            os.path.join(BASE_DIR, "..", "app", "public"),
            os.path.join(BASE_DIR, "..", "app", "dist"),
            os.path.join(os.path.expanduser("~"), "public_html"),
        ):
            p = os.path.normpath(os.path.join(root, rel))
            if os.path.isfile(p):
                return p
    return None


def _trunc(val: str, n: int) -> str:
    s = str(val or "").strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def _wrap_text(text: str, max_chars: int = 88) -> list[str]:
    words = str(text or "").split()
    lines, cur = [], ""
    for w in words:
        if len(cur) + len(w) + 1 <= max_chars:
            cur = f"{cur} {w}".strip()
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def generate_product_datasheet_pdf(product: dict) -> bytes:
    """Generates a branded A4 PDF Technical Datasheet with company logo, product photo, and specs."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)

    navy = (0.06, 0.09, 0.16)
    red = (0.86, 0.15, 0.15)
    slate = (0.28, 0.33, 0.41)
    light_bg = (0.97, 0.98, 0.99)
    border = (0.88, 0.91, 0.94)
    white = (1, 1, 1)

    # Top accent bar
    page.draw_rect(fitz.Rect(0, 0, 595, 10), color=red, fill=red)

    # Logo
    logo_path = _find_logo()
    text_x = 40
    if logo_path:
        try:
            with Image.open(logo_path) as im:
                im.thumbnail((320, 180))
                buf = io.BytesIO()
                im.save(buf, format="PNG", optimize=True)
                page.insert_image(fitz.Rect(40, 24, 128, 86), stream=buf.getvalue(), keep_proportion=True)
            text_x = 140
        except Exception:
            text_x = 40

    page.insert_text((text_x, 40), "GLOBAL WEIGHING EQUIPMENTS LTD", fontsize=12.5, fontname="helv", color=navy)
    page.insert_text((text_x, 54), "Plot 17, Chitemene Road, Northmead, Lusaka, Zambia", fontsize=8.5, fontname="helv", color=slate)
    page.insert_text((text_x, 67), "Tel: +260 972 483 006  |  Email: sales@globalweighingzm.com", fontsize=8.5, fontname="helv", color=slate)
    page.insert_text((text_x, 80), "Web: https://globalweighingzm.com", fontsize=8.5, fontname="helv", color=slate)

    page.insert_text((395, 40), "TECHNICAL DATASHEET", fontsize=13.5, fontname="helv", color=red)
    page.insert_text((395, 55), f"Generated: {datetime.now(timezone.utc).strftime('%d %b %Y')}", fontsize=8, fontname="helv", color=slate)
    page.insert_text((395, 68), "ZABS & OIML Compliant", fontsize=8.5, fontname="helv", color=navy)

    page.draw_line((40, 96), (555, 96), color=border, width=1)

    # Hero card: product title + photo
    title = _trunc(product.get("title") or product.get("name") or "Weighing Equipment", 60)
    sku = _trunc(product.get("modelCode") or product.get("sku") or "GWE-STD", 30)
    cat = _trunc(product.get("categoryLabel") or product.get("category_name") or "Industrial Weighing", 36)
    cap = _trunc(product.get("capacity") or product.get("capacity_label") or "Standard Industrial", 36)
    cert = _trunc(product.get("certification") or "ZABS & OIML Class III Certified", 44)
    warranty = _trunc(product.get("warranty") or "24 Months Warranty", 36)
    price = product.get("effective_price") or product.get("sale_price") or product.get("regular_price") or 0

    img_path = _resolve_product_image(product.get("image") or product.get("main_image"))
    info_right = 385 if img_path else 555

    page.insert_text((40, 118), cat.upper(), fontsize=8.5, fontname="helv", color=red)
    page.insert_text((40, 136), title, fontsize=15, fontname="helv", color=navy)
    page.insert_text((40, 152), f"Model / SKU: {sku}   |   Capacity: {cap}", fontsize=9, fontname="helv", color=slate)
    page.insert_text((40, 166), f"Certification: {cert}   |   Warranty: {warranty}", fontsize=8.5, fontname="helv", color=slate)
    try:
        if float(price) > 0:
            page.insert_text((40, 182), f"Indicative Price: ZMW {float(price):,.2f} (Excl. VAT / Custom Quote Available)", fontsize=9, fontname="helv", color=navy)
    except (TypeError, ValueError):
        pass

    if img_path:
        try:
            page.draw_rect(fitz.Rect(405, 108, 555, 212), color=border, fill=light_bg, width=0.8)
            with Image.open(img_path) as pim:
                pim.thumbnail((420, 320))
                pbuf = io.BytesIO()
                pim.save(pbuf, format="PNG", optimize=True)
                page.insert_image(fitz.Rect(410, 113, 550, 207), stream=pbuf.getvalue(), keep_proportion=True)
        except Exception:
            pass

    # Description
    y = 228
    desc = product.get("description") or product.get("full_description") or product.get("shortDesc") or product.get("short_description") or ""
    if desc:
        page.insert_text((40, y), "PRODUCT OVERVIEW", fontsize=9, fontname="helv", color=red)
        y += 14
        for line in _wrap_text(desc, max_chars=92)[:5]:
            page.insert_text((40, y), line, fontsize=8.8, fontname="helv", color=slate)
            y += 12
        y += 8

    # Key Features
    features = product.get("features") or product.get("tags") or []
    if isinstance(features, list) and features:
        page.insert_text((40, y), "KEY ENGINEERING FEATURES", fontsize=9, fontname="helv", color=red)
        y += 14
        for feat in features[:8]:
            page.insert_text((46, y), f"•  {_trunc(str(feat), 86)}", fontsize=8.5, fontname="helv", color=navy)
            y += 12
        y += 8

    # Technical Specifications Table
    specs = product.get("technicalSpecs") or product.get("specs") or []
    norm_specs = []
    if isinstance(specs, dict):
        norm_specs = [{"label": k, "value": v} for k, v in specs.items()]
    elif isinstance(specs, list):
        for s in specs:
            if isinstance(s, dict):
                norm_specs.append({"label": s.get("label") or s.get("key") or s.get("name") or "Spec", "value": s.get("value") or ""})
            elif isinstance(s, str) and ":" in s:
                k, v = s.split(":", 1)
                norm_specs.append({"label": k.strip(), "value": v.strip()})

    if not norm_specs:
        norm_specs = [
            {"label": "Model / SKU", "value": sku},
            {"label": "Capacity Range", "value": cap},
            {"label": "Compliance & Standards", "value": cert},
            {"label": "Warranty & Support", "value": warranty},
            {"label": "Service Coverage", "value": "Lusaka, Kitwe, Ndola, Choma & Nationwide"},
        ]

    page.insert_text((40, y), "TECHNICAL SPECIFICATIONS", fontsize=9, fontname="helv", color=red)
    y += 10
    page.draw_rect(fitz.Rect(40, y, 555, y + 20), color=navy, fill=navy)
    page.insert_text((48, y + 13), "PARAMETER", fontsize=8.5, fontname="helv", color=white)
    page.insert_text((240, y + 13), "SPECIFICATION", fontsize=8.5, fontname="helv", color=white)
    y += 20

    for idx, row in enumerate(norm_specs[:16]):
        if y > 740:
            break
        fill = light_bg if idx % 2 == 1 else white
        page.draw_rect(fitz.Rect(40, y, 555, y + 20), color=border, fill=fill, width=0.5)
        page.insert_text((48, y + 13), _trunc(row["label"], 34), fontsize=8.3, fontname="helv", color=navy)
        page.insert_text((240, y + 13), _trunc(row["value"], 62), fontsize=8.3, fontname="helv", color=slate)
        y += 20

    # Footer
    page.draw_line((40, 772), (555, 772), color=border, width=1)
    page.insert_text(
        (40, 788),
        "Need a Custom Quote, Site Inspection, or 20-Ton ZABS Calibration?",
        fontsize=9,
        fontname="helv",
        color=navy,
    )
    page.insert_text(
        (40, 802),
        "Contact Global Weighing Equipments Ltd: +260 972 483 006  |  sales@globalweighingzm.com  |  https://globalweighingzm.com",
        fontsize=8,
        fontname="helv",
        color=slate,
    )
    page.draw_rect(fitz.Rect(0, 832, 595, 842), color=red, fill=red)

    out = doc.tobytes(deflate=True, garbage=3)
    doc.close()
    return out
