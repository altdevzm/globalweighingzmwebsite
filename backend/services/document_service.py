"""
Reusable Enterprise Document, Export (PDF/XLSX/CSV/JSON), Save, and Import Service
for Global Weighing Equipments Ltd.
"""
import base64
import csv
import html
import io
import json
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
import pymupdf
from sqlalchemy import func
from sqlalchemy.orm import Session

from models.entities import (
    AuditLog,
    Brand,
    Category,
    Customer,
    Order,
    OrderItem,
    PaymentTransaction,
    Product,
    PurchaseOrder,
    RefundRecord,
    SavedReport,
    StoreSetting,
    Supplier,
    Warehouse,
    WarehouseStock,
    utc_now_iso,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAVED_REPORTS_DIR = os.path.join(BASE_DIR, "saved_reports")
os.makedirs(SAVED_REPORTS_DIR, exist_ok=True)

DEFAULT_LOGO_CANDIDATES = [
    os.path.join(BASE_DIR, "..", "app", "public", "assets", "img", "logo100.png"),
    os.path.join(BASE_DIR, "..", "app", "public", "assets", "img", "logo100-1.png"),
]

MAX_IMPORT_BYTES = 10 * 1024 * 1024  # 10 MB


def _fmt_zmw(val: Any) -> str:
    try:
        num = float(val or 0.0)
    except (TypeError, ValueError):
        num = 0.0
    return f"ZMW {num:,.2f}"


def _sanitize_cell_str(val: Any) -> str:
    """Protect against spreadsheet formula injection (=, +, -, @, tab, cr)."""
    if val is None:
        return ""
    s = str(val).strip()
    if s and s[0] in ("=", "+", "@", "\t", "\r"):
        return "'" + s
    if s.startswith("-") and not re.match(r"^-\d+(\.\d+)?$", s):
        return "'" + s
    return s


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return s or f"item-{int(datetime.now(timezone.utc).timestamp())}"


def _parse_date_range(
    range_key: Optional[str], start_date: Optional[str], end_date: Optional[str]
) -> Tuple[Optional[datetime], Optional[datetime], str]:
    now = datetime.now(timezone.utc)
    rk = (range_key or "all").strip().lower()
    if rk == "custom" and (start_date or end_date):
        s_dt = None
        e_dt = None
        if start_date:
            try:
                s_dt = datetime.fromisoformat(start_date[:10]).replace(tzinfo=timezone.utc)
            except ValueError:
                s_dt = None
        if end_date:
            try:
                e_dt = datetime.fromisoformat(end_date[:10]).replace(
                    hour=23, minute=59, second=59, tzinfo=timezone.utc
                )
            except ValueError:
                e_dt = None
        label = f"{start_date or 'Start'} to {end_date or 'Today'}"
        return s_dt, e_dt, label

    days_map = {
        "7d": (7, "Last 7 Days"),
        "30d": (30, "Last 30 Days"),
        "90d": (90, "Last 90 Days"),
        "365d": (365, "Last 12 Months"),
        "today": (1, "Today"),
    }
    if rk in days_map:
        days, label = days_map[rk]
        return now - timedelta(days=days), now, label
    return None, None, "All Time"


def _in_date_window(iso_str: Optional[str], start_dt: Optional[datetime], end_dt: Optional[datetime]) -> bool:
    if not start_dt and not end_dt:
        return True
    if not iso_str:
        return True
    try:
        clean = iso_str.replace("Z", "+00:00")
        dt = datetime.fromisoformat(clean)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return True
    if start_dt and dt < start_dt:
        return False
    if end_dt and dt > end_dt:
        return False
    return True


def get_business_branding(db: Session) -> Dict[str, Any]:
    """Load live business profile & logo from StoreSetting DB table (never hardcoded)."""
    settings_rows = db.query(StoreSetting).all()
    merged: Dict[str, Any] = {}
    for row in settings_rows:
        try:
            val = json.loads(row.setting_value_json or "{}")
            if isinstance(val, dict):
                merged.update(val)
            else:
                merged[row.setting_key] = val
        except Exception:
            pass

    logo_path = None
    logo_data_uri = ""
    custom_logo = merged.get("logo_url") or merged.get("store_logo")
    if isinstance(custom_logo, str) and "/api/v1/media/" in custom_logo:
        m = re.search(r"/api/v1/media/([a-f0-9]{12,32})/", custom_logo)
        if m:
            from models.entities import MediaFile
            from services.minio_storage import minio_service
            rec = db.query(MediaFile).filter(MediaFile.file_uid == m.group(1)).first()
            if rec:
                try:
                    raw, mime = minio_service.download_object(rec.bucket, rec.object_key)
                    logo_data_uri = f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"
                except Exception:
                    pass
    elif isinstance(custom_logo, str) and custom_logo.startswith("/uploads/"):
        candidate = os.path.join(BASE_DIR, custom_logo.lstrip("/"))
        if os.path.isfile(candidate):
            logo_path = candidate
    if not logo_path and not logo_data_uri:
        for cand in DEFAULT_LOGO_CANDIDATES:
            if os.path.isfile(cand):
                logo_path = cand
                break

    if logo_path and not logo_data_uri:
        try:
            with open(logo_path, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            ext = os.path.splitext(logo_path)[1].lower().lstrip(".") or "png"
            mime = "image/jpeg" if ext in ("jpg", "jpeg") else f"image/{ext}"
            logo_data_uri = f"data:{mime};base64,{b64}"
        except Exception:
            logo_data_uri = ""

    return {
        "business_name": merged.get("store_name")
        or merged.get("business_name")
        or merged.get("company_name")
        or "Global Weighing Equipments Ltd",
        "address": merged.get("address")
        or merged.get("business_address")
        or merged.get("headquarters_address")
        or "Plot 10420, Lumumba Road, Lusaka, Zambia",
        "phone": merged.get("phone")
        or merged.get("support_phone")
        or merged.get("contact_phone")
        or "+260 977 826 704",
        "email": merged.get("email")
        or merged.get("support_email")
        or merged.get("contact_email")
        or "sales@globalweighing.co.zm",
        "website": merged.get("website")
        or merged.get("site_url")
        or "https://globalweighing.co.zm",
        "tpin": merged.get("tpin") or merged.get("tax_id") or "ZRA TPIN Registered",
        "currency": merged.get("currency") or "ZMW",
        "vat_rate": float(merged.get("vat_rate") or merged.get("tax_rate") or 16.0),
        "primary_color": "#F30F0F",
        "dark_color": "#121315",
        "logo_path": logo_path,
        "logo_data_uri": logo_data_uri,
    }


def build_report_dataset(
    db: Session,
    module: str,
    range_key: Optional[str] = "all",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Build real, DB-backed report dataset with KPI summary, columns, rows, totals,
    and optional extra sheets for Excel workbooks.
    """
    mod = (module or "overview").strip().lower()
    start_dt, end_dt, period_label = _parse_date_range(range_key, start_date, end_date)
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    all_orders = db.query(Order).order_by(Order.id.desc()).all()
    orders = [o for o in all_orders if _in_date_window(o.created_at, start_dt, end_dt)]
    non_cancelled_orders = [o for o in orders if (o.order_status or "").lower() != "cancelled"]

    all_refunds = db.query(RefundRecord).order_by(RefundRecord.id.desc()).all()
    refunds = [
        r
        for r in all_refunds
        if _in_date_window(r.created_at, start_dt, end_dt)
        and (r.status or "").lower() in ("approved", "processed", "completed")
    ]
    total_refunds = round(sum(float(r.amount or 0) for r in refunds), 2)
    gross_revenue = round(sum(float(o.total_amount or 0) for o in non_cancelled_orders), 2)
    net_revenue = round(max(0.0, gross_revenue - total_refunds), 2)
    total_vat = round(sum(float(o.tax_amount or 0) for o in non_cancelled_orders), 2)
    total_orders = len(orders)
    aov = round(gross_revenue / len(non_cancelled_orders), 2) if non_cancelled_orders else 0.0
    total_customers = db.query(Customer).count()

    if mod in ("overview", "dashboard"):
        products = db.query(Product).all()
        low_stock = [p for p in products if (p.stock_quantity or 0) <= (p.min_stock_level or 5)]
        rows = [
            {
                "order_number": o.order_number,
                "date": (o.created_at or "")[:10],
                "customer": o.customer_name,
                "company": o.customer_company or "-",
                "city": o.delivery_city or "-",
                "payment_method": o.payment_method,
                "payment_status": o.payment_status,
                "order_status": o.order_status,
                "total_amount": round(float(o.total_amount or 0), 2),
            }
            for o in orders
        ]
        columns = [
            {"key": "order_number", "label": "Order #", "type": "text"},
            {"key": "date", "label": "Date", "type": "date"},
            {"key": "customer", "label": "Customer", "type": "text"},
            {"key": "company", "label": "Company", "type": "text"},
            {"key": "city", "label": "City", "type": "text"},
            {"key": "payment_method", "label": "Payment", "type": "text"},
            {"key": "payment_status", "label": "Pay Status", "type": "text"},
            {"key": "order_status", "label": "Fulfilment", "type": "text"},
            {"key": "total_amount", "label": "Total (ZMW)", "type": "currency"},
        ]
        return {
            "module": "overview",
            "title": "Executive Dashboard Overview Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Gross Revenue", "value": _fmt_zmw(gross_revenue)},
                {"label": "Net Revenue", "value": _fmt_zmw(net_revenue)},
                {"label": "Total Orders", "value": str(total_orders)},
                {"label": "Average Order Value", "value": _fmt_zmw(aov)},
                {"label": "Active Customers", "value": str(total_customers)},
                {"label": "Low Stock Alerts", "value": str(len(low_stock))},
            ],
            "columns": columns,
            "rows": rows,
            "totals": {"order_number": "TOTAL", "total_amount": gross_revenue},
            "extra_sheets": [
                {
                    "name": "Low Stock Alerts",
                    "columns": [
                        {"key": "sku", "label": "SKU", "type": "text"},
                        {"key": "name", "label": "Product", "type": "text"},
                        {"key": "stock", "label": "Stock Qty", "type": "number"},
                        {"key": "min_level", "label": "Min Level", "type": "number"},
                        {"key": "price", "label": "Unit Price (ZMW)", "type": "currency"},
                    ],
                    "rows": [
                        {
                            "sku": p.sku,
                            "name": p.name,
                            "stock": int(p.stock_quantity or 0),
                            "min_level": int(p.min_stock_level or 0),
                            "price": float(p.sale_price or p.regular_price or 0),
                        }
                        for p in low_stock
                    ],
                }
            ],
        }

    if mod in ("revenue", "financial", "financial-reports", "sales", "sales-reports"):
        order_ids = [o.id for o in non_cancelled_orders]
        items = (
            db.query(OrderItem).filter(OrderItem.order_id.in_(order_ids)).all()
            if order_ids
            else []
        )
        total_cogs = round(
            sum(float(i.cost_price or 0) * int(i.quantity or 0) for i in items), 2
        )
        gross_profit = round(net_revenue - total_cogs, 2)
        rows = [
            {
                "order_number": o.order_number,
                "date": (o.created_at or "")[:10],
                "customer": o.customer_name,
                "payment_method": o.payment_method,
                "payment_status": o.payment_status,
                "subtotal": round(float(o.subtotal or 0), 2),
                "discount": round(float(o.discount_amount or 0), 2),
                "vat": round(float(o.tax_amount or 0), 2),
                "shipping": round(float(o.shipping_fee or 0), 2),
                "total": round(float(o.total_amount or 0), 2),
            }
            for o in non_cancelled_orders
        ]
        columns = [
            {"key": "order_number", "label": "Order #", "type": "text"},
            {"key": "date", "label": "Date", "type": "date"},
            {"key": "customer", "label": "Customer", "type": "text"},
            {"key": "payment_method", "label": "Method", "type": "text"},
            {"key": "payment_status", "label": "Status", "type": "text"},
            {"key": "subtotal", "label": "Subtotal", "type": "currency"},
            {"key": "discount", "label": "Discount", "type": "currency"},
            {"key": "vat", "label": "ZRA VAT", "type": "currency"},
            {"key": "shipping", "label": "Delivery", "type": "currency"},
            {"key": "total", "label": "Grand Total", "type": "currency"},
        ]
        title = (
            "Financial & Revenue Performance Report"
            if mod in ("revenue", "financial", "financial-reports")
            else "Sales Performance Report"
        )
        return {
            "module": mod,
            "title": title,
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Gross Revenue", "value": _fmt_zmw(gross_revenue)},
                {"label": "Refunds Issued", "value": _fmt_zmw(total_refunds)},
                {"label": "Net Revenue", "value": _fmt_zmw(net_revenue)},
                {"label": "ZRA VAT Collected", "value": _fmt_zmw(total_vat)},
                {"label": "Est. Gross Profit", "value": _fmt_zmw(gross_profit)},
                {"label": "Average Order Value", "value": _fmt_zmw(aov)},
            ],
            "columns": columns,
            "rows": rows,
            "totals": {
                "order_number": "TOTAL",
                "subtotal": round(sum(r["subtotal"] for r in rows), 2),
                "discount": round(sum(r["discount"] for r in rows), 2),
                "vat": round(sum(r["vat"] for r in rows), 2),
                "shipping": round(sum(r["shipping"] for r in rows), 2),
                "total": round(sum(r["total"] for r in rows), 2),
            },
        }

    if mod == "orders":
        rows = [
            {
                "order_number": o.order_number,
                "date": (o.created_at or "")[:10],
                "customer": o.customer_name,
                "phone": o.customer_phone or "-",
                "city": o.delivery_city or "-",
                "items_count": sum(int(i.quantity or 0) for i in (o.items or [])),
                "payment_method": o.payment_method,
                "payment_status": o.payment_status,
                "order_status": o.order_status,
                "total_amount": round(float(o.total_amount or 0), 2),
            }
            for o in orders
        ]
        columns = [
            {"key": "order_number", "label": "Order #", "type": "text"},
            {"key": "date", "label": "Date", "type": "date"},
            {"key": "customer", "label": "Customer", "type": "text"},
            {"key": "phone", "label": "Phone", "type": "text"},
            {"key": "city", "label": "City", "type": "text"},
            {"key": "items_count", "label": "Qty", "type": "number"},
            {"key": "payment_method", "label": "Payment", "type": "text"},
            {"key": "payment_status", "label": "Pay Status", "type": "text"},
            {"key": "order_status", "label": "Order Status", "type": "text"},
            {"key": "total_amount", "label": "Total (ZMW)", "type": "currency"},
        ]
        return {
            "module": "orders",
            "title": "Orders & Fulfilment Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Total Orders", "value": str(total_orders)},
                {"label": "Gross Order Value", "value": _fmt_zmw(gross_revenue)},
                {"label": "Average Order Value", "value": _fmt_zmw(aov)},
                {
                    "label": "Paid Orders",
                    "value": str(sum(1 for o in orders if (o.payment_status or "").lower() == "paid")),
                },
            ],
            "columns": columns,
            "rows": rows,
            "totals": {
                "order_number": "TOTAL",
                "items_count": sum(r["items_count"] for r in rows),
                "total_amount": round(sum(r["total_amount"] for r in rows), 2),
            },
        }

    if mod in ("products", "product-performance"):
        products = db.query(Product).order_by(Product.id.asc()).all()
        order_ids = [o.id for o in non_cancelled_orders]
        sold_map: Dict[int, Tuple[int, float]] = {}
        if order_ids:
            for item in db.query(OrderItem).filter(OrderItem.order_id.in_(order_ids)).all():
                qty, rev = sold_map.get(item.product_id, (0, 0.0))
                sold_map[item.product_id] = (
                    qty + int(item.quantity or 0),
                    rev + float(item.line_total or 0),
                )
        rows = []
        for p in products:
            eff = float(p.sale_price or p.regular_price or 0)
            units_sold, rev_sold = sold_map.get(p.id, (0, 0.0))
            rows.append(
                {
                    "sku": p.sku,
                    "name": p.name,
                    "category": p.category.name if p.category else "General",
                    "brand": p.brand.name if p.brand else "-",
                    "status": p.status,
                    "price": round(eff, 2),
                    "stock": int(p.stock_quantity or 0),
                    "units_sold": units_sold,
                    "sales_revenue": round(rev_sold, 2),
                }
            )
        columns = [
            {"key": "sku", "label": "SKU", "type": "text"},
            {"key": "name", "label": "Product Name", "type": "text"},
            {"key": "category", "label": "Category", "type": "text"},
            {"key": "brand", "label": "Brand", "type": "text"},
            {"key": "status", "label": "Status", "type": "text"},
            {"key": "price", "label": "Price (ZMW)", "type": "currency"},
            {"key": "stock", "label": "Stock", "type": "number"},
            {"key": "units_sold", "label": "Units Sold", "type": "number"},
            {"key": "sales_revenue", "label": "Sales (ZMW)", "type": "currency"},
        ]
        return {
            "module": "products",
            "title": "Product Catalogue & Performance Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Total Products", "value": str(len(products))},
                {
                    "label": "Published",
                    "value": str(sum(1 for p in products if p.status == "published")),
                },
                {"label": "Units Sold", "value": str(sum(r["units_sold"] for r in rows))},
                {
                    "label": "Product Sales",
                    "value": _fmt_zmw(sum(r["sales_revenue"] for r in rows)),
                },
            ],
            "columns": columns,
            "rows": rows,
            "totals": {
                "sku": "TOTAL",
                "stock": sum(r["stock"] for r in rows),
                "units_sold": sum(r["units_sold"] for r in rows),
                "sales_revenue": round(sum(r["sales_revenue"] for r in rows), 2),
            },
        }

    if mod in ("customers", "customer-analytics"):
        customers = db.query(Customer).order_by(Customer.id.asc()).all()
        rows = []
        for c in customers:
            c_orders = [
                o
                for o in non_cancelled_orders
                if (o.customer_id and o.customer_id == c.id)
                or (o.customer_email and c.email and o.customer_email.lower() == c.email.lower())
            ]
            ltv = round(sum(float(o.total_amount or 0) for o in c_orders), 2)
            rows.append(
                {
                    "name": c.full_name,
                    "company": c.company_name or "-",
                    "email": c.email,
                    "phone": c.phone or "-",
                    "city": c.city or "-",
                    "tier": c.segment or c.customer_group or "Standard",
                    "orders_count": len(c_orders),
                    "total_spent": ltv,
                }
            )
        columns = [
            {"key": "name", "label": "Customer Name", "type": "text"},
            {"key": "company", "label": "Company", "type": "text"},
            {"key": "email", "label": "Email", "type": "text"},
            {"key": "phone", "label": "Phone", "type": "text"},
            {"key": "city", "label": "City", "type": "text"},
            {"key": "tier", "label": "Tier", "type": "text"},
            {"key": "orders_count", "label": "Orders", "type": "number"},
            {"key": "total_spent", "label": "Total Spent (ZMW)", "type": "currency"},
        ]
        return {
            "module": "customers",
            "title": "Customer Analytics & LTV Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Total Customers", "value": str(len(customers))},
                {
                    "label": "Active Buyers",
                    "value": str(sum(1 for r in rows if r["orders_count"] > 0)),
                },
                {
                    "label": "Combined Customer Spend",
                    "value": _fmt_zmw(sum(r["total_spent"] for r in rows)),
                },
            ],
            "columns": columns,
            "rows": rows,
            "totals": {
                "name": "TOTAL",
                "orders_count": sum(r["orders_count"] for r in rows),
                "total_spent": round(sum(r["total_spent"] for r in rows), 2),
            },
        }

    if mod in ("inventory", "inventory-reports"):
        products = db.query(Product).order_by(Product.id.asc()).all()
        warehouses = db.query(Warehouse).all()
        wh_map = {w.id: w.name for w in warehouses}
        rows = []
        total_val = 0.0
        for p in products:
            eff = float(p.sale_price or p.regular_price or 0)
            stock_val = round(eff * int(p.stock_quantity or 0), 2)
            total_val += stock_val
            rows.append(
                {
                    "sku": p.sku,
                    "name": p.name,
                    "category": p.category.name if p.category else "General",
                    "stock": int(p.stock_quantity or 0),
                    "reserved": int(p.reserved_quantity or 0),
                    "min_level": int(p.min_stock_level or 0),
                    "unit_price": round(eff, 2),
                    "valuation": stock_val,
                    "status": "Low Stock"
                    if int(p.stock_quantity or 0) <= int(p.min_stock_level or 5)
                    else "Healthy",
                }
            )
        wh_rows = []
        for ws in db.query(WarehouseStock).all():
            prod = db.query(Product).filter(Product.id == ws.product_id).first()
            wh_rows.append(
                {
                    "warehouse": wh_map.get(ws.warehouse_id, f"WH-{ws.warehouse_id}"),
                    "sku": prod.sku if prod else "-",
                    "product": prod.name if prod else f"Product #{ws.product_id}",
                    "quantity": int(ws.quantity or 0),
                    "bin": getattr(ws, "aisle_bin", None) or getattr(ws, "bin_location", None) or "-",
                }
            )
        columns = [
            {"key": "sku", "label": "SKU", "type": "text"},
            {"key": "name", "label": "Product", "type": "text"},
            {"key": "category", "label": "Category", "type": "text"},
            {"key": "stock", "label": "On Hand", "type": "number"},
            {"key": "reserved", "label": "Reserved", "type": "number"},
            {"key": "min_level", "label": "Min Stock", "type": "number"},
            {"key": "unit_price", "label": "Unit Price", "type": "currency"},
            {"key": "valuation", "label": "Valuation (ZMW)", "type": "currency"},
            {"key": "status", "label": "Health", "type": "text"},
        ]
        return {
            "module": "inventory",
            "title": "Inventory & Warehouse Valuation Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Total SKUs", "value": str(len(products))},
                {"label": "Total Units On Hand", "value": str(sum(r["stock"] for r in rows))},
                {
                    "label": "Low Stock SKUs",
                    "value": str(sum(1 for r in rows if r["status"] == "Low Stock")),
                },
                {"label": "Inventory Valuation", "value": _fmt_zmw(total_val)},
            ],
            "columns": columns,
            "rows": rows,
            "totals": {
                "sku": "TOTAL",
                "stock": sum(r["stock"] for r in rows),
                "reserved": sum(r["reserved"] for r in rows),
                "valuation": round(total_val, 2),
            },
            "extra_sheets": [
                {
                    "name": "Warehouse Breakdown",
                    "columns": [
                        {"key": "warehouse", "label": "Warehouse", "type": "text"},
                        {"key": "sku", "label": "SKU", "type": "text"},
                        {"key": "product", "label": "Product", "type": "text"},
                        {"key": "quantity", "label": "Qty", "type": "number"},
                        {"key": "bin", "label": "Bin", "type": "text"},
                    ],
                    "rows": wh_rows,
                }
            ],
        }

    if mod == "payments":
        txns = [
            t
            for t in db.query(PaymentTransaction).order_by(PaymentTransaction.id.desc()).all()
            if _in_date_window(t.created_at, start_dt, end_dt)
        ]
        rows = [
            {
                "reference": t.transaction_ref,
                "order_number": t.order_number,
                "customer": t.customer_name or "-",
                "date": (t.created_at or "")[:10],
                "gateway": t.gateway,
                "status": t.status,
                "amount": round(float(t.amount or 0), 2),
            }
            for t in txns
        ]
        return {
            "module": "payments",
            "title": "Payments & Gateway Transactions Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Transactions", "value": str(len(txns))},
                {"label": "Total Volume", "value": _fmt_zmw(sum(r["amount"] for r in rows))},
            ],
            "columns": [
                {"key": "reference", "label": "Reference", "type": "text"},
                {"key": "order_number", "label": "Order #", "type": "text"},
                {"key": "customer", "label": "Customer", "type": "text"},
                {"key": "date", "label": "Date", "type": "date"},
                {"key": "gateway", "label": "Gateway / Method", "type": "text"},
                {"key": "status", "label": "Status", "type": "text"},
                {"key": "amount", "label": "Amount (ZMW)", "type": "currency"},
            ],
            "rows": rows,
            "totals": {"reference": "TOTAL", "amount": round(sum(r["amount"] for r in rows), 2)},
        }

    if mod == "refunds":
        rows = [
            {
                "id": r.refund_number or f"REF-{r.id}",
                "date": (r.created_at or "")[:10],
                "order_number": r.order_number or f"#{r.order_id}",
                "customer": r.customer_name or "-",
                "reason": r.reason or "-",
                "status": r.status,
                "amount": round(float(r.amount or 0), 2),
            }
            for r in all_refunds
            if _in_date_window(r.created_at, start_dt, end_dt)
        ]
        return {
            "module": "refunds",
            "title": "Refunds & Returns Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [
                {"label": "Refund Requests", "value": str(len(rows))},
                {"label": "Total Refunded", "value": _fmt_zmw(sum(r["amount"] for r in rows))},
            ],
            "columns": [
                {"key": "id", "label": "Refund #", "type": "text"},
                {"key": "date", "label": "Date", "type": "date"},
                {"key": "order_number", "label": "Order #", "type": "text"},
                {"key": "customer", "label": "Customer", "type": "text"},
                {"key": "reason", "label": "Reason", "type": "text"},
                {"key": "status", "label": "Status", "type": "text"},
                {"key": "amount", "label": "Amount (ZMW)", "type": "currency"},
            ],
            "rows": rows,
            "totals": {"id": "TOTAL", "amount": round(sum(r["amount"] for r in rows), 2)},
        }

    if mod in ("suppliers", "purchase-orders"):
        pos = db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all()
        sup_map = {s.id: s.name for s in db.query(Supplier).all()}
        rows = [
            {
                "po_number": po.po_number,
                "date": (po.created_at or "")[:10],
                "supplier": sup_map.get(po.supplier_id, f"Supplier #{po.supplier_id}"),
                "status": po.status,
                "expected_date": po.expected_date or "-",
                "total_cost": round(float(po.total_cost or 0), 2),
            }
            for po in pos
            if _in_date_window(po.created_at, start_dt, end_dt)
        ]
        return {
            "module": mod,
            "title": "Suppliers & Purchase Orders Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": False,
            "kpis": [
                {"label": "Suppliers", "value": str(len(sup_map))},
                {"label": "Purchase Orders", "value": str(len(rows))},
                {"label": "Total Procurement", "value": _fmt_zmw(sum(r["total_cost"] for r in rows))},
            ],
            "columns": [
                {"key": "po_number", "label": "PO Number", "type": "text"},
                {"key": "date", "label": "Created", "type": "date"},
                {"key": "supplier", "label": "Supplier", "type": "text"},
                {"key": "status", "label": "Status", "type": "text"},
                {"key": "expected_date", "label": "Expected", "type": "date"},
                {"key": "total_cost", "label": "Total Cost (ZMW)", "type": "currency"},
            ],
            "rows": rows,
            "totals": {
                "po_number": "TOTAL",
                "total_cost": round(sum(r["total_cost"] for r in rows), 2),
            },
        }

    if mod in ("activity-logs", "activity"):
        logs = [
            l
            for l in db.query(AuditLog).order_by(AuditLog.id.desc()).limit(500).all()
            if _in_date_window(l.created_at, start_dt, end_dt)
        ]
        rows = [
            {
                "date": (l.created_at or "")[:19].replace("T", " "),
                "actor": getattr(l, "user_name", None) or getattr(l, "actor_name", None) or "System",
                "action": l.action or "-",
                "entity": f"{l.module or ''} {l.record_id or ''}".strip(),
                "details": l.details or "-",
            }
            for l in logs
        ]
        return {
            "module": "activity-logs",
            "title": "System Activity & Audit Trail Report",
            "period_label": period_label,
            "generated_at": generated_at,
            "landscape": True,
            "kpis": [{"label": "Audit Entries", "value": str(len(rows))}],
            "columns": [
                {"key": "date", "label": "Timestamp", "type": "text"},
                {"key": "actor", "label": "Staff Member", "type": "text"},
                {"key": "action", "label": "Action", "type": "text"},
                {"key": "entity", "label": "Entity", "type": "text"},
                {"key": "details", "label": "Details", "type": "text"},
            ],
            "rows": rows,
            "totals": {},
        }

    # Default fallback -> overview
    return build_report_dataset(db, "overview", range_key, start_date, end_date)


def _format_cell_display(val: Any, col_type: str) -> str:
    if val is None or val == "":
        return "-"
    if col_type == "currency":
        return _fmt_zmw(val)
    if col_type == "number":
        try:
            return f"{int(val):,}"
        except Exception:
            return str(val)
    return str(val)


def generate_pdf_bytes(branding: Dict[str, Any], dataset: Dict[str, Any]) -> bytes:
    """
    Generate a professional, multi-page A4 vector PDF with:
    - Real business logo + live DB business header
    - KPI summary strip
    - Repeated table headers across pages
    - ZMW currency formatting & totals row
    - Page X of Y numbering & branded footer on every page
    """
    landscape = bool(dataset.get("landscape", False))
    page_w, page_h = (842, 595) if landscape else (595, 842)  # A4 in points
    margin_x = 34
    margin_top = 34
    margin_bottom = 44

    logo_html = ""
    if branding.get("logo_data_uri"):
        logo_html = (
            f'<img src="{branding["logo_data_uri"]}" '
            f'style="height:38px; width:auto; margin-bottom:4px;" />'
        )

    kpi_cells = ""
    for k in dataset.get("kpis", []):
        kpi_cells += (
            '<td class="kpi-box">'
            f'<div class="kpi-label">{html.escape(str(k["label"]))}</div>'
            f'<div class="kpi-val">{html.escape(str(k["value"]))}</div>'
            "</td>"
        )
    kpi_section = (
        f'<table class="kpi-table"><tr>{kpi_cells}</tr></table>' if kpi_cells else ""
    )

    columns = dataset.get("columns", [])
    rows = dataset.get("rows", [])
    totals = dataset.get("totals", {}) or {}

    th_html = ""
    for col in columns:
        align = "right" if col.get("type") in ("currency", "number") else "left"
        th_html += f'<th style="text-align:{align};">{html.escape(col["label"])}</th>'

    tbody_html = ""
    if not rows:
        tbody_html = (
            f'<tr><td colspan="{max(1, len(columns))}" style="text-align:center; padding:18px; color:#6b7280;">'
            "No records found for the selected reporting period."
            "</td></tr>"
        )
    else:
        for idx, row in enumerate(rows):
            cls = "alt" if idx % 2 == 1 else ""
            tds = ""
            for col in columns:
                ctype = col.get("type", "text")
                align = "right" if ctype in ("currency", "number") else "left"
                val_str = html.escape(_format_cell_display(row.get(col["key"]), ctype))
                tds += f'<td style="text-align:{align};">{val_str}</td>'
            tbody_html += f'<tr class="{cls}">{tds}</tr>'

    tfoot_html = ""
    if totals and rows:
        tds = ""
        for col in columns:
            ctype = col.get("type", "text")
            align = "right" if ctype in ("currency", "number") else "left"
            key = col["key"]
            if key in totals:
                val_str = (
                    html.escape(str(totals[key]))
                    if ctype == "text"
                    else html.escape(_format_cell_display(totals[key], ctype))
                )
            else:
                val_str = ""
            tds += f'<td style="text-align:{align};"><b>{val_str}</b></td>'
        tfoot_html = f'<tr class="totals-row">{tds}</tr>'

    html_doc = f"""
    <html>
    <head>
      <style>
        body {{
          font-family: sans-serif;
          font-size: 8.5pt;
          color: #111827;
          margin: 0;
          padding: 0;
        }}
        .header-table {{
          width: 100%;
          border-collapse: collapse;
          border-bottom: 2px solid #F30F0F;
          margin-bottom: 12px;
          padding-bottom: 8px;
        }}
        .biz-name {{
          font-size: 13pt;
          font-weight: bold;
          color: #121315;
          margin: 2px 0;
        }}
        .biz-meta {{
          font-size: 7.8pt;
          color: #4b5563;
          line-height: 1.4;
        }}
        .report-title {{
          font-size: 13.5pt;
          font-weight: bold;
          color: #121315;
          text-align: right;
        }}
        .report-meta {{
          font-size: 8pt;
          color: #4b5563;
          text-align: right;
          line-height: 1.45;
          margin-top: 4px;
        }}
        .kpi-table {{
          width: 100%;
          border-collapse: separate;
          border-spacing: 6px 0;
          margin: 0 -6px 12px -6px;
        }}
        .kpi-box {{
          background-color: #f8fafc;
          border: 1px solid #e5e7eb;
          border-top: 2.5px solid #F30F0F;
          padding: 7px 9px;
          vertical-align: top;
        }}
        .kpi-label {{
          font-size: 7pt;
          text-transform: uppercase;
          color: #6b7280;
          margin-bottom: 3px;
        }}
        .kpi-val {{
          font-size: 10pt;
          font-weight: bold;
          color: #121315;
        }}
        .data-table {{
          width: 100%;
          border-collapse: collapse;
          font-size: 8pt;
        }}
        .data-table thead th {{
          background-color: #121315;
          color: #ffffff;
          font-weight: bold;
          padding: 6px 6px;
          border: 0.5px solid #121315;
        }}
        .data-table tbody td {{
          padding: 5.5px 6px;
          border-bottom: 0.5px solid #e5e7eb;
          vertical-align: top;
          word-wrap: break-word;
        }}
        .data-table tbody tr.alt td {{
          background-color: #f9fafb;
        }}
        .totals-row td {{
          background-color: #fef2f2;
          border-top: 1.5px solid #F30F0F;
          border-bottom: 1.5px solid #121315;
          padding: 6.5px 6px;
          color: #111827;
        }}
      </style>
    </head>
    <body>
      <table class="header-table">
        <tr>
          <td style="width:55%; vertical-align:top; padding-bottom:8px;">
            {logo_html}
            <div class="biz-name">{html.escape(branding["business_name"])}</div>
            <div class="biz-meta">
              {html.escape(branding["address"])}<br/>
              Tel: {html.escape(branding["phone"])} &nbsp;|&nbsp; Email: {html.escape(branding["email"])}<br/>
              Web: {html.escape(branding["website"])} &nbsp;|&nbsp; {html.escape(branding["tpin"])}
            </div>
          </td>
          <td style="width:45%; vertical-align:top; padding-bottom:8px;">
            <div class="report-title">{html.escape(dataset["title"])}</div>
            <div class="report-meta">
              <b>Reporting Period:</b> {html.escape(dataset["period_label"])}<br/>
              <b>Generated:</b> {html.escape(dataset["generated_at"])}<br/>
              <b>Total Records:</b> {len(rows)}<br/>
              <b>Currency:</b> {html.escape(branding["currency"])}
            </div>
          </td>
        </tr>
      </table>

      {kpi_section}

      <table class="data-table">
        <thead><tr>{th_html}</tr></thead>
        <tbody>
          {tbody_html}
          {tfoot_html}
        </tbody>
      </table>
    </body>
    </html>
    """

    story = pymupdf.Story(html=html_doc)
    buf = io.BytesIO()
    writer = pymupdf.DocumentWriter(buf)
    mediabox = pymupdf.Rect(0, 0, page_w, page_h)
    content_rect = pymupdf.Rect(margin_x, margin_top, page_w - margin_x, page_h - margin_bottom)

    more = 1
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(content_rect)
        story.draw(dev)
        writer.end_page()
    writer.close()

    # Stamp clean footer + "Page X of Y" onto every page
    doc = pymupdf.open(stream=buf.getvalue(), filetype="pdf")
    total_pages = len(doc)
    footer_left = (
        f"{branding['business_name']}  •  {branding['phone']}  •  "
        f"{branding['email']}  •  {branding['website']}"
    )
    for idx, page in enumerate(doc, start=1):
        y_line = page_h - 30
        page.draw_line(
            pymupdf.Point(margin_x, y_line),
            pymupdf.Point(page_w - margin_x, y_line),
            color=(0.82, 0.84, 0.86),
            width=0.6,
        )
        page.insert_text(
            pymupdf.Point(margin_x, page_h - 18),
            footer_left,
            fontsize=7.5,
            color=(0.35, 0.39, 0.45),
        )
        page_label = f"Page {idx} of {total_pages}"
        page.insert_text(
            pymupdf.Point(page_w - margin_x - 54, page_h - 18),
            page_label,
            fontsize=7.5,
            color=(0.35, 0.39, 0.45),
        )

    out = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return out


def generate_xlsx_bytes(branding: Dict[str, Any], dataset: Dict[str, Any]) -> bytes:
    """Generate a structured multi-sheet Excel (.xlsx) workbook with formatting, frozen headers, filters & totals."""
    wb = openpyxl.Workbook()
    header_fill = PatternFill("solid", fgColor="121315")
    accent_fill = PatternFill("solid", fgColor="F30F0F")
    total_fill = PatternFill("solid", fgColor="FEF2F2")
    header_font = Font(bold=True, color="FFFFFF", size=10)
    title_font = Font(bold=True, color="121315", size=14)
    bold_font = Font(bold=True, color="111827", size=10)
    thin_border = Border(
        bottom=Side(style="thin", color="E5E7EB"),
    )

    # 1. Summary Sheet
    ws_sum = wb.active
    ws_sum.title = "Summary"
    ws_sum["A1"] = branding["business_name"]
    ws_sum["A1"].font = title_font
    ws_sum["A2"] = f"{branding['address']} | {branding['phone']} | {branding['email']}"
    ws_sum["A3"] = dataset["title"]
    ws_sum["A3"].font = Font(bold=True, color="F30F0F", size=12)
    ws_sum["A4"] = f"Reporting Period: {dataset['period_label']}"
    ws_sum["A5"] = f"Generated: {dataset['generated_at']}"

    ws_sum["A7"] = "Metric"
    ws_sum["B7"] = "Value"
    ws_sum["A7"].fill = accent_fill
    ws_sum["B7"].fill = accent_fill
    ws_sum["A7"].font = header_font
    ws_sum["B7"].font = header_font

    for idx, k in enumerate(dataset.get("kpis", []), start=8):
        ws_sum.cell(row=idx, column=1, value=k["label"]).font = bold_font
        ws_sum.cell(row=idx, column=2, value=k["value"])
    ws_sum.column_dimensions["A"].width = 30
    ws_sum.column_dimensions["B"].width = 28

    def _populate_data_sheet(sheet_name: str, columns: List[Dict], rows: List[Dict], totals: Optional[Dict] = None):
        safe_name = re.sub(r"[\[\]:*?/\\]", "", sheet_name)[:31] or "Data"
        ws = wb.create_sheet(title=safe_name)
        for c_idx, col in enumerate(columns, start=1):
            cell = ws.cell(row=1, column=c_idx, value=col["label"])
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(
                horizontal="right" if col.get("type") in ("currency", "number") else "left",
                vertical="center",
            )
        ws.freeze_panes = "A2"

        for r_idx, row in enumerate(rows, start=2):
            for c_idx, col in enumerate(columns, start=1):
                raw_val = row.get(col["key"])
                ctype = col.get("type", "text")
                if ctype in ("currency", "number"):
                    try:
                        val = float(raw_val or 0) if ctype == "currency" else int(raw_val or 0)
                    except Exception:
                        val = 0
                else:
                    val = _sanitize_cell_str(raw_val)
                cell = ws.cell(row=r_idx, column=c_idx, value=val)
                cell.border = thin_border
                if ctype == "currency":
                    cell.number_format = '#,##0.00'
                    cell.alignment = Alignment(horizontal="right")
                elif ctype == "number":
                    cell.number_format = '#,##0'
                    cell.alignment = Alignment(horizontal="right")

        if totals and rows:
            t_row = len(rows) + 2
            for c_idx, col in enumerate(columns, start=1):
                key = col["key"]
                ctype = col.get("type", "text")
                val = totals.get(key, "")
                cell = ws.cell(row=t_row, column=c_idx, value=val)
                cell.fill = total_fill
                cell.font = bold_font
                if ctype == "currency" and val != "":
                    cell.number_format = '#,##0.00'
                    cell.alignment = Alignment(horizontal="right")
                elif ctype == "number" and val != "":
                    cell.number_format = '#,##0'
                    cell.alignment = Alignment(horizontal="right")

        if columns:
            last_col = get_column_letter(len(columns))
            ws.auto_filter.ref = f"A1:{last_col}{max(1, len(rows) + 1)}"
            for c_idx, col in enumerate(columns, start=1):
                max_len = len(str(col["label"]))
                for row in rows[:200]:
                    max_len = max(max_len, len(str(row.get(col["key"], ""))))
                ws.column_dimensions[get_column_letter(c_idx)].width = min(44, max(13, max_len + 4))

    _populate_data_sheet(
        dataset.get("title", "Report Data")[:28],
        dataset.get("columns", []),
        dataset.get("rows", []),
        dataset.get("totals"),
    )
    for extra in dataset.get("extra_sheets", []):
        _populate_data_sheet(extra["name"], extra["columns"], extra["rows"], extra.get("totals"))

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def generate_csv_bytes(dataset: Dict[str, Any]) -> bytes:
    """Generate UTF-8 BOM RFC-4180 CSV compatible with Excel & Google Sheets."""
    columns = dataset.get("columns", [])
    rows = dataset.get("rows", [])
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL)
    writer.writerow([col["label"] for col in columns])
    for row in rows:
        out_row = []
        for col in columns:
            val = row.get(col["key"], "")
            ctype = col.get("type", "text")
            if ctype == "currency":
                try:
                    out_row.append(f"{float(val or 0):.2f}")
                except Exception:
                    out_row.append("0.00")
            else:
                out_row.append(_sanitize_cell_str(val))
        writer.writerow(out_row)
    return buf.getvalue().encode("utf-8-sig")


def generate_json_bytes(branding: Dict[str, Any], dataset: Dict[str, Any]) -> bytes:
    payload = {
        "business": {k: v for k, v in branding.items() if k not in ("logo_data_uri", "logo_path")},
        "report_title": dataset["title"],
        "module": dataset["module"],
        "period_label": dataset["period_label"],
        "generated_at": dataset["generated_at"],
        "kpis": dataset.get("kpis", []),
        "record_count": len(dataset.get("rows", [])),
        "totals": dataset.get("totals", {}),
        "records": dataset.get("rows", []),
    }
    return json.dumps(payload, indent=2).encode("utf-8")


def save_report_artifact(
    db: Session,
    user: Any,
    module: str,
    fmt: str,
    title: str,
    filename: str,
    content_bytes: bytes,
    period_label: str,
    record_count: int,
) -> SavedReport:
    safe_name = f"{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{re.sub(r'[^a-zA-Z0-9._-]+', '_', filename)}"
    full_path = os.path.join(SAVED_REPORTS_DIR, safe_name)
    with open(full_path, "wb") as f:
        f.write(content_bytes)

    rec = SavedReport(
        report_title=title,
        module=module,
        report_format=fmt.lower(),
        filename=filename,
        file_path=full_path,
        file_size_bytes=len(content_bytes),
        period_label=period_label,
        record_count=record_count,
        created_by_id=getattr(user, "id", None),
        created_by_name=getattr(user, "full_name", None) or getattr(user, "email", "Administrator"),
        created_at=utc_now_iso(),
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec


# ==========================================================================
# SAFE TRANSACTIONAL IMPORT ENGINE (CSV / XLSX / JSON)
# ==========================================================================

IMPORT_SCHEMAS = {
    "products": {
        "required": ["name", "sku", "regular_price"],
        "fields": [
            "name",
            "sku",
            "regular_price",
            "sale_price",
            "cost_price",
            "stock_quantity",
            "category_name",
            "brand_name",
            "capacity_label",
            "short_description",
            "status",
        ],
    },
    "customers": {
        "required": ["full_name", "email"],
        "fields": ["full_name", "email", "phone", "company_name", "city", "province", "address", "tpin", "tier"],
    },
    "inventory": {
        "required": ["sku", "stock_quantity"],
        "fields": ["sku", "stock_quantity", "min_stock_level", "warehouse_id"],
    },
}


def _parse_uploaded_records(filename: str, file_bytes: bytes) -> Tuple[List[str], List[Dict[str, Any]]]:
    if len(file_bytes) > MAX_IMPORT_BYTES:
        raise ValueError("Import file exceeds the 10 MB safety limit.")
    ext = os.path.splitext((filename or "").lower())[1]
    if ext == ".csv":
        text = file_bytes.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        headers = [h.strip() for h in (reader.fieldnames or []) if h]
        rows = [{(k or "").strip(): (v or "").strip() for k, v in r.items() if k} for r in reader]
        return headers, rows
    if ext in (".xlsx", ".xlsm"):
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True)
        ws = wb.active
        it = ws.iter_rows(values_only=True)
        first = next(it, None)
        if not first:
            return [], []
        headers = [str(h or "").strip() for h in first]
        rows = []
        for raw_row in it:
            if not any(v is not None and str(v).strip() != "" for v in raw_row):
                continue
            row_dict = {}
            for idx, h in enumerate(headers):
                if h:
                    val = raw_row[idx] if idx < len(raw_row) else ""
                    row_dict[h] = "" if val is None else str(val).strip()
            rows.append(row_dict)
        wb.close()
        return [h for h in headers if h], rows
    if ext == ".json":
        parsed = json.loads(file_bytes.decode("utf-8"))
        if isinstance(parsed, dict) and isinstance(parsed.get("records"), list):
            parsed = parsed["records"]
        if not isinstance(parsed, list):
            raise ValueError("JSON import must be an array of objects or contain a 'records' array.")
        headers_set: List[str] = []
        rows = []
        for item in parsed:
            if isinstance(item, dict):
                clean_item = {str(k).strip(): ("" if v is None else str(v).strip()) for k, v in item.items()}
                for k in clean_item:
                    if k not in headers_set:
                        headers_set.append(k)
                rows.append(clean_item)
        return headers_set, rows
    raise ValueError("Unsupported file type. Please upload .csv, .xlsx, or .json.")


def _auto_map_columns(entity: str, source_headers: List[str]) -> Dict[str, str]:
    schema = IMPORT_SCHEMAS[entity]
    aliases = {
        "name": ["name", "product name", "product", "title"],
        "sku": ["sku", "code", "model", "model code", "item code"],
        "regular_price": ["regular_price", "price", "price (zmw)", "unit price", "regular price"],
        "sale_price": ["sale_price", "sale price", "promo price"],
        "cost_price": ["cost_price", "cost", "cost price"],
        "stock_quantity": ["stock_quantity", "stock", "qty", "quantity", "on hand"],
        "min_stock_level": ["min_stock_level", "min stock", "min level", "reorder level"],
        "category_name": ["category_name", "category"],
        "brand_name": ["brand_name", "brand"],
        "capacity_label": ["capacity_label", "capacity"],
        "short_description": ["short_description", "description", "short desc"],
        "status": ["status"],
        "full_name": ["full_name", "name", "customer name", "customer"],
        "email": ["email", "email address"],
        "phone": ["phone", "phone number", "mobile", "tel"],
        "company_name": ["company_name", "company", "organization"],
        "city": ["city", "town"],
        "province": ["province", "region"],
        "address": ["address", "delivery address"],
        "tpin": ["tpin", "tax id"],
        "tier": ["tier", "segment"],
        "warehouse_id": ["warehouse_id", "warehouse"],
    }
    mapping: Dict[str, str] = {}
    lower_headers = {h.lower(): h for h in source_headers}
    for field in schema["fields"]:
        for alias in aliases.get(field, [field]):
            if alias in lower_headers:
                mapping[field] = lower_headers[alias]
                break
    return mapping


def preview_import_file(
    db: Session,
    entity: str,
    filename: str,
    file_bytes: bytes,
    column_map: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    ent = (entity or "").strip().lower()
    if ent not in IMPORT_SCHEMAS:
        raise ValueError(f"Unsupported import entity '{entity}'. Use products, customers, or inventory.")
    headers, raw_rows = _parse_uploaded_records(filename, file_bytes)
    if not raw_rows:
        raise ValueError("The uploaded file contains no data rows.")

    resolved_map = column_map if column_map else _auto_map_columns(ent, headers)
    existing_skus = {p.sku.lower() for p in db.query(Product.sku).all() if p.sku}
    existing_emails = {c.email.lower() for c in db.query(Customer.email).all() if c.email}

    seen_keys = set()
    validated_rows = []
    valid_count = 0
    duplicate_count = 0
    invalid_count = 0

    for idx, raw in enumerate(raw_rows, start=2):
        mapped = {}
        for field in IMPORT_SCHEMAS[ent]["fields"]:
            src = resolved_map.get(field)
            val = raw.get(src, "") if src else raw.get(field, "")
            mapped[field] = _sanitize_cell_str(val).lstrip("'") if isinstance(val, str) else val

        errors: List[str] = []
        is_duplicate = False

        if ent == "products":
            if not mapped.get("name"):
                errors.append("Missing required product name")
            if not mapped.get("sku"):
                errors.append("Missing required SKU")
            try:
                rp = float(str(mapped.get("regular_price", "")).replace(",", "").replace("ZMW", "").strip())
                if rp < 0:
                    errors.append("Price cannot be negative")
                mapped["regular_price"] = rp
            except Exception:
                errors.append("Invalid numeric regular_price")
            if mapped.get("stock_quantity") not in ("", None):
                try:
                    sq = int(float(str(mapped["stock_quantity"]).replace(",", "")))
                    if sq < 0:
                        errors.append("Stock quantity cannot be negative")
                    mapped["stock_quantity"] = sq
                except Exception:
                    errors.append("Invalid integer stock_quantity")
            else:
                mapped["stock_quantity"] = 0
            sku_key = (mapped.get("sku") or "").lower()
            if sku_key and (sku_key in existing_skus or sku_key in seen_keys):
                is_duplicate = True
            if sku_key:
                seen_keys.add(sku_key)

        elif ent == "customers":
            if not mapped.get("full_name"):
                errors.append("Missing required full_name")
            email = (mapped.get("email") or "").lower()
            if not email or "@" not in email:
                errors.append("Invalid or missing email address")
            mapped["email"] = email
            if email and (email in existing_emails or email in seen_keys):
                is_duplicate = True
            if email:
                seen_keys.add(email)

        elif ent == "inventory":
            sku_key = (mapped.get("sku") or "").lower()
            if not sku_key:
                errors.append("Missing required SKU")
            elif sku_key not in existing_skus:
                errors.append(f"SKU '{mapped.get('sku')}' not found in product catalogue")
            try:
                sq = int(float(str(mapped.get("stock_quantity", "")).replace(",", "")))
                if sq < 0:
                    errors.append("Stock quantity cannot be negative")
                mapped["stock_quantity"] = sq
            except Exception:
                errors.append("Invalid integer stock_quantity")

        status = "invalid" if errors else ("duplicate" if is_duplicate else "valid")
        if status == "invalid":
            invalid_count += 1
        elif status == "duplicate":
            duplicate_count += 1
        else:
            valid_count += 1

        validated_rows.append(
            {
                "row_number": idx,
                "status": status,
                "errors": errors,
                "data": mapped,
            }
        )

    return {
        "entity": ent,
        "filename": filename,
        "source_headers": headers,
        "system_fields": IMPORT_SCHEMAS[ent]["fields"],
        "required_fields": IMPORT_SCHEMAS[ent]["required"],
        "column_map": resolved_map,
        "total_rows": len(validated_rows),
        "valid_rows": valid_count,
        "duplicate_rows": duplicate_count,
        "invalid_rows": invalid_count,
        "rows": validated_rows[:500],
    }


def commit_import_records(
    db: Session,
    user: Any,
    entity: str,
    rows: List[Dict[str, Any]],
    duplicate_mode: str = "skip",
) -> Dict[str, Any]:
    """Transactionally commit validated import rows with duplicate handling & error CSV generation."""
    ent = (entity or "").strip().lower()
    if ent not in IMPORT_SCHEMAS:
        raise ValueError(f"Unsupported import entity '{entity}'.")
    dup_mode = "update" if duplicate_mode == "update" else "skip"

    imported = 0
    updated = 0
    skipped_duplicates = 0
    failed = 0
    error_rows: List[Dict[str, Any]] = []

    default_cat = db.query(Category).first()
    default_brand = db.query(Brand).first()

    try:
        for entry in rows:
            row_num = entry.get("row_number", 0)
            data = entry.get("data") or {}
            pre_errors = entry.get("errors") or []
            if pre_errors:
                failed += 1
                error_rows.append({"row_number": row_num, "errors": "; ".join(pre_errors), **data})
                continue

            if ent == "products":
                sku = str(data.get("sku") or "").strip()
                name = str(data.get("name") or "").strip()
                if not sku or not name:
                    failed += 1
                    error_rows.append({"row_number": row_num, "errors": "Missing name or SKU", **data})
                    continue
                try:
                    regular_price = float(data.get("regular_price") or 0)
                    stock_qty = int(data.get("stock_quantity") or 0)
                    if regular_price < 0 or stock_qty < 0:
                        raise ValueError("Negative values not allowed")
                except Exception as exc:
                    failed += 1
                    error_rows.append({"row_number": row_num, "errors": str(exc), **data})
                    continue

                existing = db.query(Product).filter(func.lower(Product.sku) == sku.lower()).first()
                if existing:
                    if dup_mode == "skip":
                        skipped_duplicates += 1
                        continue
                    existing.name = name
                    existing.regular_price = regular_price
                    existing.stock_quantity = stock_qty
                    if data.get("short_description"):
                        existing.short_description = str(data["short_description"])
                    existing.updated_at = utc_now_iso()
                    updated += 1
                else:
                    slug = _slugify(f"{name}-{sku}")
                    prod = Product(
                        name=name,
                        slug=slug,
                        sku=sku,
                        category_id=default_cat.id if default_cat else 1,
                        brand_id=default_brand.id if default_brand else 1,
                        short_description=str(data.get("short_description") or name),
                        full_description=str(data.get("short_description") or name),
                        regular_price=regular_price,
                        cost_price=round(regular_price * 0.65, 2),
                        stock_quantity=stock_qty,
                        capacity_label=str(data.get("capacity_label") or "Standard"),
                        status=str(data.get("status") or "published"),
                        main_image="/assets/img/heavy-duty-scale.png",
                        created_at=utc_now_iso(),
                        updated_at=utc_now_iso(),
                    )
                    db.add(prod)
                    db.flush()
                    db.add(
                        WarehouseStock(
                            product_id=prod.id,
                            warehouse_id=1,
                            quantity=stock_qty,
                        )
                    )
                    imported += 1

            elif ent == "customers":
                email = str(data.get("email") or "").strip().lower()
                full_name = str(data.get("full_name") or "").strip()
                if not email or "@" not in email or not full_name:
                    failed += 1
                    error_rows.append({"row_number": row_num, "errors": "Invalid name or email", **data})
                    continue
                existing = db.query(Customer).filter(func.lower(Customer.email) == email).first()
                if existing:
                    if dup_mode == "skip":
                        skipped_duplicates += 1
                        continue
                    existing.full_name = full_name
                    if data.get("phone"):
                        existing.phone = str(data["phone"])
                    if data.get("company_name"):
                        existing.company_name = str(data["company_name"])
                    if data.get("city"):
                        existing.city = str(data["city"])
                    updated += 1
                else:
                    db.add(
                        Customer(
                            full_name=full_name,
                            email=email,
                            phone=str(data.get("phone") or ""),
                            company_name=str(data.get("company_name") or ""),
                            city=str(data.get("city") or "Lusaka"),
                            province=str(data.get("province") or "Lusaka Province"),
                            address=str(data.get("address") or ""),
                            tpin=str(data.get("tpin") or ""),
                            segment=str(data.get("tier") or "New"),
                            created_at=utc_now_iso(),
                        )
                    )
                    imported += 1

            elif ent == "inventory":
                sku = str(data.get("sku") or "").strip()
                prod = db.query(Product).filter(func.lower(Product.sku) == sku.lower()).first()
                if not prod:
                    failed += 1
                    error_rows.append({"row_number": row_num, "errors": f"SKU '{sku}' not found", **data})
                    continue
                try:
                    new_qty = int(data.get("stock_quantity"))
                    if new_qty < 0:
                        raise ValueError("Stock cannot be negative")
                except Exception as exc:
                    failed += 1
                    error_rows.append({"row_number": row_num, "errors": str(exc), **data})
                    continue
                wh_id = int(data.get("warehouse_id") or 1)
                ws = (
                    db.query(WarehouseStock)
                    .filter(WarehouseStock.product_id == prod.id, WarehouseStock.warehouse_id == wh_id)
                    .first()
                )
                if ws:
                    ws.quantity = new_qty
                else:
                    db.add(WarehouseStock(product_id=prod.id, warehouse_id=wh_id, quantity=new_qty))
                db.flush()
                total_wh = (
                    db.query(func.coalesce(func.sum(WarehouseStock.quantity), 0))
                    .filter(WarehouseStock.product_id == prod.id)
                    .scalar()
                    or 0
                )
                prod.stock_quantity = int(total_wh)
                if data.get("min_stock_level") not in ("", None):
                    try:
                        prod.min_stock_level = max(0, int(data["min_stock_level"]))
                    except Exception:
                        pass
                prod.updated_at = utc_now_iso()
                updated += 1

        db.add(
            AuditLog(
                user_id=getattr(user, "id", None),
                user_name=getattr(user, "full_name", "Administrator"),
                action=f"import_{ent}",
                module=ent,
                record_id=str(imported + updated),
                details=f"Imported {imported}, updated {updated}, skipped {skipped_duplicates}, failed {failed}",
                created_at=utc_now_iso(),
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    # Build downloadable error CSV if any rows failed
    error_csv = ""
    if error_rows:
        ebuf = io.StringIO()
        keys = list(error_rows[0].keys())
        ewriter = csv.DictWriter(ebuf, fieldnames=keys)
        ewriter.writeheader()
        for er in error_rows:
            ewriter.writerow({k: _sanitize_cell_str(er.get(k, "")) for k in keys})
        error_csv = ebuf.getvalue()

    return {
        "entity": ent,
        "total_processed": len(rows),
        "imported": imported,
        "updated": updated,
        "skipped_duplicates": skipped_duplicates,
        "failed": failed,
        "errors": error_rows,
        "error_csv": error_csv,
    }
