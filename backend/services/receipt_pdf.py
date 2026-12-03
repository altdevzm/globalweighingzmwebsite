import os
from datetime import datetime, timezone

try:
    import pymupdf as fitz
except ImportError:
    import fitz  # type: ignore


BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _find_company_logo() -> str | None:
    candidates = [
        os.path.join(BASE_DIR, "..", "app", "public", "assets", "img", "logo100.png"),
        os.path.join(BASE_DIR, "..", "app", "dist", "assets", "img", "logo100.png"),
        os.path.join(os.path.expanduser("~"), "public_html", "assets", "img", "logo100.png"),
        os.path.join(BASE_DIR, "static", "logo100.png"),
    ]
    for path in candidates:
        norm = os.path.normpath(path)
        if os.path.isfile(norm):
            return norm
    return None


def _fmt_zmw(val) -> str:
    try:
        return f"ZMW {float(val or 0):,.2f}"
    except (TypeError, ValueError):
        return "ZMW 0.00"


def _fmt_date(iso_str: str | None) -> str:
    if iso_str:
        try:
            dt = datetime.fromisoformat(str(iso_str).replace("Z", "+00:00"))
            return dt.strftime("%d %b %Y, %H:%M UTC")
        except Exception:
            return str(iso_str)[:19]
    return datetime.now(timezone.utc).strftime("%d %b %Y, %H:%M UTC")


def _truncate(text: str, max_len: int) -> str:
    s = str(text or "").strip()
    if len(s) <= max_len:
        return s
    return s[: max_len - 1] + "…"


def generate_official_receipt_pdf(
    order,
    payment_reference: str = "",
    external_id: str = "",
    payment_method: str = "",
) -> bytes:
    """
    Generates an official A4 PDF Payment Receipt / Tax Invoice for Global Weighing Equipments Ltd
    with embedded company logo, itemized breakdown, ZRA VAT, and Lipila payment verification.
    """
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4 portrait

    # Palette
    navy = (0.06, 0.09, 0.16)       # #0f172a
    red = (0.86, 0.15, 0.15)        # #dc2626
    green = (0.08, 0.50, 0.24)      # #15803d
    green_bg = (0.94, 0.99, 0.96)   # #f0fdf4
    slate = (0.28, 0.33, 0.41)      # #475569
    light_bg = (0.97, 0.98, 0.99)   # #f8fafc
    border = (0.88, 0.91, 0.94)     # #e2e8f0
    white = (1, 1, 1)

    # Top accent bar
    page.draw_rect(fitz.Rect(0, 0, 595, 10), color=red, fill=red)

    # Company Logo (top-left)
    logo_path = _find_company_logo()
    text_x = 40
    if logo_path:
        try:
            import io
            from PIL import Image
            with Image.open(logo_path) as im:
                im.thumbnail((320, 180))
                buf = io.BytesIO()
                im.save(buf, format="PNG", optimize=True)
                logo_bytes = buf.getvalue()
            page.insert_image(fitz.Rect(40, 28, 128, 92), stream=logo_bytes, keep_proportion=True)
            text_x = 140
        except Exception:
            text_x = 40

    # Company Header Info
    page.insert_text((text_x, 42), "GLOBAL WEIGHING EQUIPMENTS LTD", fontsize=13, fontname="helv", color=navy)
    page.insert_text((text_x, 57), "Plot 17, Chitemene Road, Northmead, Lusaka, Zambia", fontsize=8.5, fontname="helv", color=slate)
    page.insert_text((text_x, 70), "Tel: +260 972 483 006  |  Email: sales@globalweighingzm.com", fontsize=8.5, fontname="helv", color=slate)
    page.insert_text((text_x, 83), "Web: https://globalweighingzm.com", fontsize=8.5, fontname="helv", color=slate)

    # Document Title & PAID badge (top-right)
    page.insert_text((390, 42), "OFFICIAL RECEIPT", fontsize=15, fontname="helv", color=red)
    page.draw_rect(fitz.Rect(480, 50, 555, 68), color=green, fill=green_bg, width=0.8)
    page.insert_text((498, 62), "PAID", fontsize=10, fontname="helv", color=green)
    page.insert_text((390, 82), f"Date: {_fmt_date(getattr(order, 'updated_at', None) or getattr(order, 'created_at', None))}", fontsize=8, fontname="helv", color=slate)

    # Divider
    page.draw_line((40, 104), (555, 104), color=border, width=1)

    # Two-column metadata boxes
    left_box = fitz.Rect(40, 118, 290, 224)
    right_box = fitz.Rect(305, 118, 555, 224)
    page.draw_rect(left_box, color=border, fill=light_bg, width=0.8)
    page.draw_rect(right_box, color=border, fill=light_bg, width=0.8)

    # Left box: Customer & Delivery
    page.insert_text((50, 134), "BILLED TO & DELIVERY", fontsize=8, fontname="helv", color=red)
    cust_name = _truncate(getattr(order, "customer_name", "Valued Customer"), 36)
    cust_company = _truncate(getattr(order, "customer_company", "") or "", 36)
    cust_email = _truncate(getattr(order, "customer_email", "") or "", 38)
    cust_phone = _truncate(getattr(order, "customer_phone", "") or "", 30)
    city = getattr(order, "delivery_city", None) or getattr(order, "shipping_city", "Lusaka")
    prov = getattr(order, "delivery_province", None) or getattr(order, "shipping_province", "Lusaka Province")
    addr = _truncate(getattr(order, "delivery_address", "") or f"{city}, {prov}", 38)

    y_l = 149
    page.insert_text((50, y_l), cust_name, fontsize=9.5, fontname="helv", color=navy)
    y_l += 13
    if cust_company:
        page.insert_text((50, y_l), cust_company, fontsize=8.5, fontname="helv", color=slate)
        y_l += 12
    page.insert_text((50, y_l), f"Email: {cust_email}", fontsize=8.5, fontname="helv", color=slate)
    y_l += 12
    page.insert_text((50, y_l), f"Phone: {cust_phone}", fontsize=8.5, fontname="helv", color=slate)
    y_l += 12
    page.insert_text((50, y_l), f"Delivery: {addr}", fontsize=8.5, fontname="helv", color=slate)

    # Right box: Receipt & Payment Details
    ref_display = _truncate(payment_reference or getattr(order, "payment_reference", "") or order.order_number, 28)
    method_display = _truncate(payment_method or getattr(order, "payment_method", "Lipila"), 26)
    tracking_no = _truncate(getattr(order, "tracking_number", "") or "Pending Dispatch", 24)
    ext_display = _truncate(external_id or "", 26)

    page.insert_text((315, 134), "RECEIPT & PAYMENT DETAILS", fontsize=8, fontname="helv", color=red)
    page.insert_text((315, 149), f"Receipt / Order #: {order.order_number}", fontsize=9, fontname="helv", color=navy)
    page.insert_text((315, 162), f"Tracking #: {tracking_no}", fontsize=8.5, fontname="helv", color=navy)
    page.insert_text((315, 175), f"Method: {method_display}", fontsize=8.5, fontname="helv", color=slate)
    page.insert_text((315, 188), f"Payment Ref: {ref_display}", fontsize=8.5, fontname="helv", color=slate)
    if ext_display:
        page.insert_text((315, 201), f"Gateway ID: {ext_display}", fontsize=8.5, fontname="helv", color=slate)
    else:
        page.insert_text((315, 201), f"Status: {getattr(order, 'payment_status', 'Paid')}", fontsize=8.5, fontname="helv", color=green)

    # Items Table Header
    y = 244
    page.draw_rect(fitz.Rect(40, y, 555, y + 22), color=navy, fill=navy)
    page.insert_text((48, y + 14), "ITEM DESCRIPTION", fontsize=8.5, fontname="helv", color=white)
    page.insert_text((340, y + 14), "QTY", fontsize=8.5, fontname="helv", color=white)
    page.insert_text((395, y + 14), "UNIT PRICE", fontsize=8.5, fontname="helv", color=white)
    page.insert_text((485, y + 14), "LINE TOTAL", fontsize=8.5, fontname="helv", color=white)
    y += 22

    items = list(getattr(order, "items", []) or [])
    if not items:
        page.draw_rect(fitz.Rect(40, y, 555, y + 24), color=border, fill=white, width=0.5)
        page.insert_text((48, y + 15), f"Order {order.order_number} Equipment & Services", fontsize=8.5, fontname="helv", color=navy)
        page.insert_text((345, y + 15), "1", fontsize=8.5, fontname="helv", color=navy)
        page.insert_text((395, y + 15), _fmt_zmw(getattr(order, "total_amount", 0)), fontsize=8.5, fontname="helv", color=navy)
        page.insert_text((485, y + 15), _fmt_zmw(getattr(order, "total_amount", 0)), fontsize=8.5, fontname="helv", color=navy)
        y += 24
    else:
        for idx, it in enumerate(items[:14]):
            row_h = 26
            fill = light_bg if idx % 2 == 1 else white
            page.draw_rect(fitz.Rect(40, y, 555, y + row_h), color=border, fill=fill, width=0.5)
            pname = _truncate(getattr(it, "product_name", "Weighing Equipment"), 48)
            sku = getattr(it, "sku", "") or ""
            variant = getattr(it, "variant_name", "") or ""
            sub_meta = " | ".join([x for x in (sku, variant) if x])

            qty = int(getattr(it, "quantity", 1) or 1)
            unit_p = float(getattr(it, "unit_price", 0) or 0)
            line_t = float(getattr(it, "line_total", qty * unit_p) or (qty * unit_p))

            page.insert_text((48, y + 12), pname, fontsize=8.5, fontname="helv", color=navy)
            if sub_meta:
                page.insert_text((48, y + 22), _truncate(sub_meta, 52), fontsize=7, fontname="helv", color=slate)
            page.insert_text((345, y + 15), str(qty), fontsize=8.5, fontname="helv", color=navy)
            page.insert_text((395, y + 15), _fmt_zmw(unit_p), fontsize=8.5, fontname="helv", color=navy)
            page.insert_text((485, y + 15), _fmt_zmw(line_t), fontsize=8.5, fontname="helv", color=navy)
            y += row_h

    # Totals Summary Box (right-aligned)
    y += 14
    subtotal_v = float(getattr(order, "subtotal", 0) or 0)
    discount_v = float(getattr(order, "discount_amount", 0) or 0)
    tax_v = float(getattr(order, "tax_amount", 0) or 0)
    ship_v = float(getattr(order, "shipping_fee", getattr(order, "shipping_cost", 0)) or 0)
    total_v = float(getattr(order, "total_amount", 0) or 0)

    sum_x = 335
    if subtotal_v > 0:
        page.insert_text((sum_x, y), "Items Subtotal:", fontsize=9, fontname="helv", color=slate)
        page.insert_text((475, y), _fmt_zmw(subtotal_v), fontsize=9, fontname="helv", color=navy)
        y += 15
    if discount_v > 0:
        page.insert_text((sum_x, y), "Discount:", fontsize=9, fontname="helv", color=slate)
        page.insert_text((475, y), f"-{_fmt_zmw(discount_v)}", fontsize=9, fontname="helv", color=green)
        y += 15
    tax_rate_v = float(getattr(order, "tax_rate", 0) or 0)
    tax_label = f"Zambia VAT ({tax_rate_v:g}%):" if tax_v > 0 else (f"Tax ({tax_rate_v:g}% / Incl.):" if tax_rate_v > 0 else "Tax (0%):")
    page.insert_text((sum_x, y), tax_label, fontsize=9, fontname="helv", color=slate)
    page.insert_text((475, y), _fmt_zmw(tax_v), fontsize=9, fontname="helv", color=navy)
    y += 15
    page.insert_text((sum_x, y), "Shipping & Handling:", fontsize=9, fontname="helv", color=slate)
    page.insert_text((475, y), _fmt_zmw(ship_v), fontsize=9, fontname="helv", color=navy)
    y += 12

    page.draw_rect(fitz.Rect(sum_x - 8, y, 555, y + 26), color=green, fill=green_bg, width=1)
    page.insert_text((sum_x, y + 17), "TOTAL PAID:", fontsize=10.5, fontname="helv", color=green)
    page.insert_text((462, y + 17), _fmt_zmw(total_v), fontsize=10.5, fontname="helv", color=green)

    # Footer / Official Verification Note
    page.draw_line((40, 768), (555, 768), color=border, width=1)
    page.insert_text(
        (40, 784),
        "This is an electronically generated official receipt from Global Weighing Equipments Ltd.",
        fontsize=8.5,
        fontname="helv",
        color=navy,
    )
    page.insert_text(
        (40, 798),
        "Retain this document for ZRA tax records, calibration warranty support, and delivery tracking at https://globalweighingzm.com/shop.",
        fontsize=7.8,
        fontname="helv",
        color=slate,
    )
    page.draw_rect(fitz.Rect(0, 832, 595, 842), color=red, fill=red)

    pdf_bytes = doc.tobytes(deflate=True, garbage=3)
    doc.close()
    return pdf_bytes
