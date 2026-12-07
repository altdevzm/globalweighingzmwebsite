import os
import io
import re
import time
import json
import uuid
import base64
import hmac
import secrets
from datetime import datetime, timezone, timedelta
from PIL import Image
from starlette.applications import Starlette
from starlette.routing import Route, Mount
from starlette.responses import JSONResponse, Response
from xml.sax.saxutils import escape as xml_escape
from starlette.requests import Request
from starlette.middleware import Middleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles
from sqlalchemy import desc, func, text
from sqlalchemy.orm import joinedload

from core.config import (
    Base,
    engine,
    SessionLocal,
    UPLOAD_DIR,
    cache,
    hash_password,
    verify_password,
    create_jwt_token,
    decode_jwt_token,
    utc_now_iso,
)
from models.entities import (
    Role,
    User,
    AuditLog,
    Category,
    Brand,
    Product,
    ProductVariant,
    Warehouse,
    WarehouseStock,
    InventoryMovement,
    Supplier,
    PurchaseOrder,
    Customer,
    Order,
    OrderItem,
    PaymentTransaction,
    RefundRecord,
    ShippingZone,
    PromotionalBanner,
    MarketingCampaign,
    PromotionRule,
    Coupon,
    NewsletterSubscriber,
    AbandonedCart,
    ProductReview,
    Notification,
    TaxRate,
    StoreSetting,
    SavedReport,
    MediaFile,
    PageSeo,
    SeoRedirect,
    BlogArticle,
    SeoAuditRecord,
    EmailLog,
    StaffInvitation,
)
from services.email_service import (
    get_smtp_config,
    send_email,
    send_order_confirmation_email,
    send_payment_receipt_email,
    send_payment_failed_email,
    send_order_status_email,
    send_password_reset_email,
    send_staff_invite_email,
)
from services.seeder import seed_initial_data
from services.seo_service import (
    ensure_seo_schema_and_defaults,
    invalidate_seo_caches,
    get_seo_settings_dict,
    build_robots_txt,
    build_sitemap_index_xml,
    build_pages_sitemap_xml,
    build_categories_sitemap_xml,
    build_products_sitemap_xml,
    build_blog_sitemap_xml,
    run_seo_audit,
    render_ssr_html,
)
from services.minio_storage import (
    minio_service,
    MinioStorageService,
    process_and_store_image,
    serialize_media_file,
    delete_media_file,
    cleanup_orphaned_media,
    migrate_existing_local_uploads,
    get_minio_config,
)
from services.document_service import (
    get_business_branding,
    build_report_dataset,
    generate_pdf_bytes,
    generate_xlsx_bytes,
    generate_csv_bytes,
    generate_json_bytes,
    save_report_artifact,
    preview_import_file,
    commit_import_records,
)
from integrations.lipila import (
    LipilaClient,
    verify_lipila_webhook_signature,
    build_lipila_webhook_signature,
    mask_secret,
    normalize_zambia_phone,
    classify_lipila_failure,
)

DEFAULT_LIPILA_DEMO_WEBHOOK_SECRET = base64.b64encode(b"gwe-zambia-lipila-hmac-32bytekey").decode("ascii")


def get_lipila_config(db) -> dict:
    row = db.query(StoreSetting).filter(StoreSetting.setting_key == "lipila_gateway").first()
    saved = json.loads(row.setting_value_json or "{}") if row else {}
    env_mode = (os.getenv("ENV") or "development").lower()
    wh_secret = (saved.get("webhook_secret") or os.getenv("LIPILA_WEBHOOK_SECRET") or "").strip()
    if not wh_secret and env_mode != "production":
        wh_secret = DEFAULT_LIPILA_DEMO_WEBHOOK_SECRET
    return {
        "environment": saved.get("environment") or os.getenv("LIPILA_ENV") or "sandbox",
        "api_key": saved.get("api_key") or os.getenv("LIPILA_API_KEY") or "",
        "webhook_secret": wh_secret,
        "callback_url": saved.get("callback_url") or os.getenv("LIPILA_CALLBACK_URL") or "https://globalweighingzm.com/api/v1/public/webhooks/lipila",
        "back_url": saved.get("back_url") or os.getenv("LIPILA_BACK_URL") or "https://globalweighingzm.com/shop",
        "till_number": saved.get("till_number") or os.getenv("LIPILA_TILL_NUMBER") or "488019",
    }


def get_lipila_client(db) -> LipilaClient:
    return LipilaClient(get_lipila_config(db))


# ==========================================================================
# SERIALIZERS & HELPERS
# ==========================================================================
def serialize_product(p: Product) -> dict:
    margin = 0.0
    effective_price = p.sale_price if p.sale_price else p.regular_price
    if effective_price and effective_price > 0:
        margin = round(((effective_price - p.cost_price) / effective_price) * 100, 1)

    return {
        "id": p.id,
        "name": p.name,
        "slug": p.slug,
        "sku": p.sku,
        "barcode": p.barcode,
        "category_id": p.category_id,
        "category_name": p.category.name if p.category else "Industrial Products",
        "category_slug": p.category.slug if p.category else "industrial",
        "brand_id": p.brand_id,
        "brand_name": p.brand.name if p.brand else "GWE Precision",
        "short_description": p.short_description,
        "full_description": p.full_description,
        "main_image": p.main_image,
        "gallery": json.loads(p.gallery_json or "[]"),
        "tags": json.loads(p.tags_json or "[]"),
        "specs": json.loads(p.specs_json or "[]"),
        "regular_price": p.regular_price,
        "sale_price": p.sale_price,
        "effective_price": effective_price,
        "cost_price": p.cost_price,
        "profit_margin_percent": margin,
        "stock_quantity": p.stock_quantity,
        "reserved_quantity": p.reserved_quantity,
        "available_stock": max(0, p.stock_quantity - p.reserved_quantity),
        "min_stock_level": p.min_stock_level,
        "is_low_stock": p.stock_quantity <= p.min_stock_level,
        "weight_kg": p.weight_kg,
        "dimensions": p.dimensions,
        "capacity_label": p.capacity_label,
        "certification": p.certification,
        "warranty": p.warranty,
        "status": p.status,
        "is_featured": p.is_featured,
        "seo_title": p.seo_title,
        "seo_description": p.seo_description,
        "seo_keywords": getattr(p, "seo_keywords", "") or "",
        "image_alt": getattr(p, "image_alt", "") or "",
        "canonical_url": getattr(p, "canonical_url", "") or "",
        "product_condition": getattr(p, "product_condition", "NewCondition") or "NewCondition",
        "variants": [
            {
                "id": v.id,
                "name": v.name,
                "sku": v.sku,
                "attribute_type": v.attribute_type,
                "attribute_value": v.attribute_value,
                "price": v.price,
                "sale_price": v.sale_price,
                "stock_quantity": v.stock_quantity,
                "image": v.image,
            }
            for v in (p.variants or [])
        ],
        "created_at": p.created_at,
        "updated_at": p.updated_at,
    }


def serialize_public_product(p: Product) -> dict:
    """Sanitized public product serializer — NEVER exposes cost_price, profit_margin, or internal stock thresholds."""
    effective_price = p.sale_price if p.sale_price else p.regular_price
    avail = max(0, p.stock_quantity - p.reserved_quantity)
    return {
        "id": p.id,
        "name": p.name,
        "slug": p.slug,
        "sku": p.sku,
        "category_id": p.category_id,
        "category_name": p.category.name if p.category else "Industrial Products",
        "category_slug": p.category.slug if p.category else "industrial",
        "brand_id": p.brand_id,
        "brand_name": p.brand.name if p.brand else "GWE Precision",
        "short_description": p.short_description,
        "full_description": p.full_description,
        "main_image": p.main_image,
        "gallery": json.loads(p.gallery_json or "[]"),
        "tags": json.loads(p.tags_json or "[]"),
        "specs": json.loads(p.specs_json or "[]"),
        "regular_price": p.regular_price,
        "sale_price": p.sale_price if (p.sale_price and p.sale_price < p.regular_price) else None,
        "effective_price": effective_price,
        "stock_quantity": avail,
        "available_stock": avail,
        "in_stock": avail > 0,
        "is_low_stock": 0 < avail <= p.min_stock_level,
        "weight_kg": p.weight_kg,
        "dimensions": p.dimensions,
        "capacity_label": p.capacity_label,
        "certification": p.certification,
        "warranty": p.warranty,
        "is_featured": p.is_featured,
        "seo_title": p.seo_title,
        "seo_description": p.seo_description,
        "seo_keywords": getattr(p, "seo_keywords", "") or "",
        "image_alt": getattr(p, "image_alt", "") or "",
        "canonical_url": getattr(p, "canonical_url", "") or "",
        "product_condition": getattr(p, "product_condition", "NewCondition") or "NewCondition",
        "variants": [
            {
                "id": v.id,
                "name": v.name,
                "sku": v.sku,
                "attribute_type": v.attribute_type,
                "attribute_value": v.attribute_value,
                "price": v.price,
                "sale_price": v.sale_price,
                "in_stock": (v.stock_quantity or 0) > 0,
                "image": v.image,
            }
            for v in (p.variants or [])
        ],
    }


def serialize_public_order(o: Order) -> dict:
    """Sanitized public order receipt — strips internal_notes and item cost_price."""
    return {
        "order_number": o.order_number,
        "customer_name": o.customer_name,
        "customer_company": o.customer_company,
        "delivery_city": o.delivery_city,
        "delivery_province": o.delivery_province,
        "shipping_method": o.shipping_method,
        "tracking_number": o.tracking_number,
        "courier_name": o.courier_name,
        "subtotal": o.subtotal,
        "discount_amount": o.discount_amount,
        "coupon_code": o.coupon_code,
        "tax_rate": o.tax_rate,
        "tax_amount": o.tax_amount,
        "shipping_fee": o.shipping_fee,
        "total_amount": o.total_amount,
        "payment_method": o.payment_method,
        "payment_status": o.payment_status,
        "payment_reference": o.payment_reference,
        "order_status": o.order_status,
        "timeline": json.loads(o.timeline_json or "[]"),
        "items": [
            {
                "product_id": item.product_id,
                "product_name": item.product_name,
                "sku": item.sku,
                "variant_name": item.variant_name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "line_total": item.line_total,
                "image": item.image,
            }
            for item in (o.items or [])
        ],
        "created_at": o.created_at,
    }


def serialize_banner(b: PromotionalBanner) -> dict:
    ctr = round((b.clicks_count / b.impressions_count) * 100, 2) if b.impressions_count > 0 else 0.0
    return {
        "id": b.id,
        "internal_name": b.internal_name,
        "headline": b.headline,
        "subtitle": b.subtitle,
        "description": b.description,
        "cta_text": b.cta_text,
        "destination_url": b.destination_url,
        "campaign_id": b.campaign_id,
        "campaign_name": b.campaign_name,
        "placement": b.placement,
        "display_order": b.display_order,
        "status": b.status,
        "desktop_image": b.desktop_image,
        "tablet_image": b.tablet_image,
        "mobile_image": b.mobile_image,
        "focal_point": b.focal_point,
        "text_alignment": b.text_alignment,
        "text_position": b.text_position,
        "text_color": b.text_color,
        "background_color": b.background_color,
        "overlay_color": b.overlay_color,
        "overlay_opacity": b.overlay_opacity,
        "banner_height": b.banner_height,
        "cta_bg_color": b.cta_bg_color,
        "cta_text_color": b.cta_text_color,
        "cta_style": b.cta_style,
        "start_at": b.start_at,
        "end_at": b.end_at,
        "impressions_count": b.impressions_count,
        "clicks_count": b.clicks_count,
        "ctr_percent": ctr,
        "conversions_count": b.conversions_count,
        "revenue_attributed": b.revenue_attributed,
        "updated_at": b.updated_at,
        "created_at": b.created_at,
    }


def serialize_order(o: Order) -> dict:
    return {
        "id": o.id,
        "order_number": o.order_number,
        "customer_id": o.customer_id,
        "customer_name": o.customer_name,
        "customer_company": o.customer_company,
        "customer_email": o.customer_email,
        "customer_phone": o.customer_phone,
        "delivery_city": o.delivery_city,
        "delivery_province": o.delivery_province,
        "delivery_address": o.delivery_address,
        "shipping_method": o.shipping_method,
        "shipping_zone": o.shipping_Zone,
        "tracking_number": o.tracking_number,
        "courier_name": o.courier_name,
        "subtotal": o.subtotal,
        "discount_amount": o.discount_amount,
        "coupon_code": o.coupon_code,
        "tax_rate": o.tax_rate,
        "tax_amount": o.tax_amount,
        "shipping_fee": o.shipping_fee,
        "total_amount": o.total_amount,
        "payment_method": o.payment_method,
        "payment_status": o.payment_status,
        "payment_reference": o.payment_reference,
        "order_status": o.order_status,
        "notes": o.notes,
        "internal_notes": o.internal_notes,
        "timeline": json.loads(o.timeline_json or "[]"),
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_name": item.product_name,
                "sku": item.sku,
                "variant_name": item.variant_name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "cost_price": item.cost_price,
                "line_total": item.line_total,
                "image": item.image,
            }
            for item in (o.items or [])
        ],
        "created_at": o.created_at,
        "updated_at": o.updated_at,
    }


def sync_scheduled_banners(db):
    """Automatically promotes Scheduled banners whose start_at has passed and expires banners past end_at."""
    now_str = utc_now_iso()
    banners = db.query(PromotionalBanner).all()
    changed = False
    for b in banners:
        if b.status == "Scheduled" and b.start_at and b.start_at <= now_str:
            if not b.end_at or b.end_at > now_str:
                b.status = "Published"
                b.updated_at = now_str
                changed = True
        if b.status == "Published" and b.end_at and b.end_at < now_str:
            b.status = "Expired"
            b.updated_at = now_str
            changed = True
    if changed:
        db.commit()
        cache.delete("public_banners")


SESSION_INACTIVITY_TTL = int(os.getenv("ADMIN_SESSION_INACTIVITY_SECONDS", "1800"))  # 30 minutes sliding timeout
LOGIN_RATE_LIMIT_MAX = 5
LOGIN_RATE_LIMIT_WINDOW = 900  # 15 minutes


TRUSTED_PROXY_PREFIXES = ("127.0.0.1", "::1", "172.", "10.", "192.168.")


def get_client_ip(request: Request) -> str:
    peer = request.client.host if request.client else "127.0.0.1"
    # Only trust X-Forwarded-For when the immediate TCP peer is a trusted reverse proxy
    if peer.startswith(TRUSTED_PROXY_PREFIXES):
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return peer


def get_current_user(request: Request, db) -> User | None:
    """Strictly validates Bearer ACCESS JWT token, checks revocation, password-change invalidation & sliding inactivity timeout."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header.replace("Bearer ", "").strip()
    if not token:
        return None
    payload = decode_jwt_token(token)
    if not payload or not payload.get("user_id"):
        return None
    # Strictly reject refresh tokens used as access tokens
    if payload.get("type") == "refresh":
        return None

    jti = payload.get("jti")
    if jti:
        if cache.get(f"revoked_token:{jti}"):
            return None
        # Enforce sliding inactivity window: if session TTL expired (None), reject
        sess_state = cache.get(f"session_active:{jti}")
        if not sess_state or sess_state == "expired":
            return None
        cache.set(
            f"session_active:{jti}",
            {"user_id": payload["user_id"], "last_active": utc_now_iso()},
            ttl=SESSION_INACTIVITY_TTL,
        )

    # Invalidate tokens issued before a password change
    pw_changed_ts = cache.get(f"pw_changed:{payload['user_id']}")
    if pw_changed_ts and int(payload.get("iat") or 0) < int(pw_changed_ts):
        return None

    u = db.query(User).filter(User.id == payload["user_id"], User.is_active == True).first()
    return u


PERMISSION_ALIASES = {
    "payments.manage": ["payments.manage", "payments.view", "finance.manage"],
    "orders.view": ["orders.view"],
    "reviews.manage": ["reviews.manage", "reviews.moderate"],
    "taxes.manage": ["taxes.manage", "finance.manage"],
    "reports.view": ["reports.view", "dashboard.view"],
}


def user_has_permission(user: User | None, required_permission: str | list[str] | None) -> bool:
    if not user:
        return False
    if not required_permission:
        return True
    raw_perms = json.loads(user.role.permissions_json or "[]") if user.role else []
    if "*" in raw_perms:
        return True
    expanded = set(raw_perms)
    for p in list(raw_perms):
        expanded.update(PERMISSION_ALIASES.get(p, []))
    if isinstance(required_permission, str):
        required_list = [required_permission]
    else:
        required_list = list(required_permission)
    return any(req in expanded for req in required_list)


def check_admin_access(request: Request, db, required_permission: str | list[str] | None = None):
    """Returns (user, error_response). Enforces 401 for unauthenticated and 403 for unauthorized roles."""
    user = get_current_user(request, db)
    if not user:
        return None, JSONResponse(
            {
                "error": "401 Unauthorized: Valid administrator authentication token required.",
                "code": "AUTH_REQUIRED",
            },
            status_code=401,
            headers={"X-Robots-Tag": "noindex, nofollow, noarchive"},
        )
    if required_permission and not user_has_permission(user, required_permission):
        record_audit(
            db,
            user,
            "403 Unauthorized Access Blocked",
            "Security / RBAC",
            request.url.path,
            f"Role '{user.role.name if user.role else 'Staff'}' lacked permission '{required_permission}'",
        )
        db.commit()
        return user, JSONResponse(
            {
                "error": f"403 Forbidden: Your role ({user.role.name if user.role else 'Staff'}) is not authorized for this operation.",
                "code": "FORBIDDEN_RBAC",
                "required_permission": required_permission,
                "user_role": user.role.name if user.role else "Staff",
            },
            status_code=403,
            headers={"X-Robots-Tag": "noindex, nofollow, noarchive"},
        )
    return user, None


def record_audit(db, user: User | None, action: str, module: str, record_id: str, details: str):
    db.add(
        AuditLog(
            user_id=user.id if user else 1,
            user_name=user.full_name if user else "System Security",
            user_role=user.role.name if (user and user.role) else "Security Gate",
            action=action,
            module=module,
            record_id=str(record_id),
            details=details,
            created_at=utc_now_iso(),
        )
    )


# ==========================================================================
# 1. AUTHENTICATION, RATE LIMITING, 2FA & RBAC ENDPOINTS
# ==========================================================================
async def api_login(request: Request):
    body = await request.json()
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    otp_code = (body.get("otp_code") or "").strip()
    client_ip = get_client_ip(request)

    rate_key = f"login_rate:{client_ip}:{email}"
    email_rate_key = f"login_rate_email:{email}"
    attempts_data = cache.get(rate_key) or {"count": 0}
    email_attempts = cache.get(email_rate_key) or {"count": 0}
    if (
        attempts_data.get("count", 0) >= LOGIN_RATE_LIMIT_MAX
        or email_attempts.get("count", 0) >= LOGIN_RATE_LIMIT_MAX
    ):
        return JSONResponse(
            {
                "error": "Too many failed login attempts. Access temporarily locked for 15 minutes.",
                "code": "RATE_LIMITED",
                "retry_after_seconds": LOGIN_RATE_LIMIT_WINDOW,
            },
            status_code=429,
            headers={"X-Robots-Tag": "noindex, nofollow, noarchive"},
        )

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user or not user.is_active or not verify_password(password, user.password_hash):
            attempts_data["count"] = attempts_data.get("count", 0) + 1
            email_attempts["count"] = email_attempts.get("count", 0) + 1
            cache.set(rate_key, attempts_data, ttl=LOGIN_RATE_LIMIT_WINDOW)
            cache.set(email_rate_key, email_attempts, ttl=LOGIN_RATE_LIMIT_WINDOW)
            if user:
                user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
                record_audit(
                    db,
                    user,
                    "Failed Login Attempt",
                    "Authentication",
                    f"USR-{user.id}",
                    f"IP: {client_ip} | Attempt #{email_attempts['count']}",
                )
                db.commit()
            return JSONResponse({"error": "Invalid email or password"}, status_code=401)

        # Check optional Two-Factor Authentication (2FA) if enabled on account (no static backdoor)
        two_fa_enabled = bool(cache.get(f"2fa_enabled:{user.id}"))
        if two_fa_enabled:
            otp_key = f"2fa_code:{user.id}"
            otp_fail_key = f"2fa_fail:{user.id}"
            if (cache.get(otp_fail_key) or 0) >= 5:
                return JSONResponse(
                    {"error": "Too many invalid 2FA attempts. Please request a new code later."},
                    status_code=429,
                )
            if not otp_code:
                fresh_otp = f"{secrets.randbelow(1000000):06d}"
                cache.set(otp_key, fresh_otp, ttl=300)
                cache.delete(otp_fail_key)
                return JSONResponse({
                    "requires_2fa": True,
                    "message": "Enter the 6-digit security verification code generated for your account.",
                    "email": user.email,
                })
            expected_otp = cache.get(otp_key)
            totp_sec = cache.get(f"totp_secret:{user.id}")
            otp_valid = bool(expected_otp and hmac.compare_digest(str(otp_code), str(expected_otp)))
            if not otp_valid and totp_sec:
                otp_valid = verify_totp_code(str(totp_sec), str(otp_code))
            if not otp_valid:
                cache.set(otp_fail_key, (cache.get(otp_fail_key) or 0) + 1, ttl=300)
                record_audit(db, user, "Failed 2FA Verification", "Authentication", f"USR-{user.id}", f"IP: {client_ip}")
                db.commit()
                return JSONResponse({"error": "Invalid or expired 6-digit Two-Factor Authentication code"}, status_code=401)
            # Single-use OTP invalidation
            cache.delete(otp_key)
            cache.delete(otp_fail_key)

        # Successful authentication: clear rate limit counters
        cache.delete(rate_key)
        cache.delete(email_rate_key)
        user.failed_login_attempts = 0
        user.last_login_at = utc_now_iso()
        record_audit(db, user, "Staff Login", "Authentication", f"USR-{user.id}", f"Logged in from {user.branch} (IP: {client_ip})")
        db.commit()

        perms = json.loads(user.role.permissions_json or "[]") if user.role else ["*"]
        access_token = create_jwt_token(
            {
                "type": "access",
                "user_id": user.id,
                "email": user.email,
                "role": user.role.slug if user.role else "super_admin",
                "permissions": perms,
            },
            expires_in_seconds=28800,  # 8 hours max token lifetime
        )
        decoded = decode_jwt_token(access_token)
        if decoded and decoded.get("jti"):
            cache.set(
                f"session_active:{decoded['jti']}",
                {"user_id": user.id, "ip": client_ip, "last_active": utc_now_iso()},
                ttl=SESSION_INACTIVITY_TTL,
            )

        refresh_token = create_jwt_token({"user_id": user.id, "type": "refresh"}, expires_in_seconds=604800)
        decoded_ref = decode_jwt_token(refresh_token)
        if decoded_ref and decoded_ref.get("jti"):
            cache.set(f"refresh_valid:{decoded_ref['jti']}", {"user_id": user.id}, ttl=604800)

        return JSONResponse(
            {
                "access_token": access_token,
                "refresh_token": refresh_token,
                "session_timeout_seconds": SESSION_INACTIVITY_TTL,
                "user": {
                    "id": user.id,
                    "full_name": user.full_name,
                    "email": user.email,
                    "phone": user.phone,
                    "branch": user.branch,
                    "role_name": user.role.name if user.role else "Super Administrator",
                    "role_slug": user.role.slug if user.role else "super_admin",
                    "permissions": perms,
                    "two_factor_enabled": two_fa_enabled,
                },
            },
            headers={"X-Robots-Tag": "noindex, nofollow, noarchive"},
        )
    finally:
        db.close()


async def api_refresh_token(request: Request):
    """Single-use refresh token rotation with reuse protection."""
    body = await request.json()
    ref_token = (body.get("refresh_token") or "").strip()
    payload = decode_jwt_token(ref_token)
    if not payload or payload.get("type") != "refresh" or not payload.get("jti"):
        return JSONResponse({"error": "Invalid or expired refresh token"}, status_code=401)

    jti = payload["jti"]
    if not cache.get(f"refresh_valid:{jti}"):
        return JSONResponse({"error": "Refresh token already used or revoked"}, status_code=401)
    # Single-use: immediately consume old refresh token
    cache.delete(f"refresh_valid:{jti}")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == payload["user_id"], User.is_active == True).first()
        if not user:
            return JSONResponse({"error": "Account unavailable"}, status_code=401)
        perms = json.loads(user.role.permissions_json or "[]") if user.role else ["*"]
        new_access = create_jwt_token(
            {
                "type": "access",
                "user_id": user.id,
                "email": user.email,
                "role": user.role.slug if user.role else "super_admin",
                "permissions": perms,
            },
            expires_in_seconds=28800,
        )
        dec_a = decode_jwt_token(new_access)
        if dec_a and dec_a.get("jti"):
            cache.set(
                f"session_active:{dec_a['jti']}",
                {"user_id": user.id, "last_active": utc_now_iso()},
                ttl=SESSION_INACTIVITY_TTL,
            )
        new_refresh = create_jwt_token({"user_id": user.id, "type": "refresh"}, expires_in_seconds=604800)
        dec_r = decode_jwt_token(new_refresh)
        if dec_r and dec_r.get("jti"):
            cache.set(f"refresh_valid:{dec_r['jti']}", {"user_id": user.id}, ttl=604800)
        return JSONResponse({"access_token": new_access, "refresh_token": new_refresh})
    finally:
        db.close()


async def api_logout(request: Request):
    db = SessionLocal()
    try:
        auth_header = request.headers.get("Authorization", "")
        user = get_current_user(request, db)
        if auth_header.startswith("Bearer "):
            token = auth_header.replace("Bearer ", "").strip()
            payload = decode_jwt_token(token)
            if payload and payload.get("jti"):
                cache.set(f"revoked_token:{payload['jti']}", True, ttl=86400)
                cache.delete(f"session_active:{payload['jti']}")
        if user:
            record_audit(db, user, "Staff Logout", "Authentication", f"USR-{user.id}", "Session terminated and JWT revoked")
            db.commit()
        return JSONResponse({"logged_out": True, "message": "Session terminated"})
    finally:
        db.close()


def _totp_code_at(secret_b32: str, time_step: int) -> str:
    """RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30s step) using Python stdlib."""
    pad = "=" * (-len(secret_b32) % 8)
    key = base64.b32decode(secret_b32.upper() + pad, casefold=True)
    msg = time_step.to_bytes(8, "big")
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (int.from_bytes(digest[offset : offset + 4], "big") & 0x7FFFFFFF) % 1000000
    return f"{code_int:06d}"


def verify_totp_code(secret_b32: str, code: str, window: int = 1) -> bool:
    if not secret_b32 or not code or not code.isdigit() or len(code) != 6:
        return False
    now_step = int(time.time() // 30)
    for delta in range(-window, window + 1):
        if hmac.compare_digest(_totp_code_at(secret_b32, now_step + delta), code):
            return True
    return False


async def api_toggle_2fa(request: Request):
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db)
        if err:
            return err
        body = await request.json()
        enabled = bool(body.get("enabled", True))
        cache.set(f"2fa_enabled:{user.id}", enabled, ttl=86400 * 30)
        totp_secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
        recovery_codes = [f"GWE-{secrets.token_hex(3).upper()}" for _ in range(8)]
        mfa_key = f"mfa_user_{user.id}"
        mfa_doc = {
            "enabled": enabled,
            "totp_secret": totp_secret if enabled else "",
            "recovery_hashes": [hash_password(c) for c in recovery_codes] if enabled else [],
            "updated_at": utc_now_iso(),
        }
        row = db.query(StoreSetting).filter(StoreSetting.setting_key == mfa_key).first()
        if row:
            row.setting_value_json = json.dumps(mfa_doc)
        else:
            db.add(StoreSetting(setting_key=mfa_key, setting_group="security_mfa", setting_value_json=json.dumps(mfa_doc)))
        cache.set(f"totp_secret:{user.id}", totp_secret if enabled else "", ttl=86400 * 30)
        record_audit(
            db,
            user,
            f"{'Enabled' if enabled else 'Disabled'} Two-Factor Auth (TOTP MFA)",
            "Security / 2FA",
            f"USR-{user.id}",
            f"2FA status set to {enabled}",
        )
        db.commit()
        otpauth_uri = (
            f"otpauth://totp/GlobalWeighing:{user.email}?secret={totp_secret}&issuer=GlobalWeighing"
            if enabled
            else None
        )
        return JSONResponse({
            "two_factor_enabled": enabled,
            "totp_secret": totp_secret if enabled else None,
            "otpauth_uri": otpauth_uri,
            "recovery_codes": recovery_codes if enabled else [],
            "message": "Authenticator App (TOTP) MFA enabled. Save your recovery codes securely." if enabled else "Two-Factor Authentication disabled",
        })
    finally:
        db.close()


async def api_me(request: Request):
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db)
        if err:
            return err
        perms = json.loads(user.role.permissions_json or "[]") if user.role else ["*"]
        two_fa_enabled = bool(cache.get(f"2fa_enabled:{user.id}"))
        return JSONResponse({
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "branch": user.branch,
            "role_name": user.role.name if user.role else "Super Administrator",
            "role_slug": user.role.slug if user.role else "super_admin",
            "permissions": perms,
            "two_factor_enabled": two_fa_enabled,
            "session_timeout_seconds": SESSION_INACTIVITY_TTL,
        })
    finally:
        db.close()


# ==========================================================================
# 2. DASHBOARD KPI & ANALYTICS ENDPOINT (Section 5 & 18)
# ==========================================================================
def _slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return s


def _sync_warehouse_stock(db, product_id: int, warehouse_id: int, delta: int):
    """Atomically adjusts WarehouseStock for (product_id, warehouse_id)."""
    wh_id = int(warehouse_id or 1)
    ws = (
        db.query(WarehouseStock)
        .filter(WarehouseStock.product_id == product_id, WarehouseStock.warehouse_id == wh_id)
        .first()
    )
    if ws:
        ws.quantity = max(0, ws.quantity + delta)
    else:
        db.add(WarehouseStock(warehouse_id=wh_id, product_id=product_id, quantity=max(0, delta)))


def _parse_iso_dt(iso_str: str):
    if not iso_str:
        return None
    try:
        s = iso_str.strip().replace("Z", "+00:00")
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return None


def _resolve_date_bounds(range_param: str, start_param: str = "", end_param: str = ""):
    """Returns (start_dt, end_dt, prev_start_dt, prev_end_dt, bucket_mode, label)."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    r = (range_param or "30d").strip().lower()

    if r in ("today",):
        start_dt = today_start
        end_dt = now
        prev_start = start_dt - timedelta(days=1)
        prev_end = start_dt
        return start_dt, end_dt, prev_start, prev_end, "day", "Today"
    if r in ("yesterday",):
        start_dt = today_start - timedelta(days=1)
        end_dt = today_start
        prev_start = start_dt - timedelta(days=1)
        prev_end = start_dt
        return start_dt, end_dt, prev_start, prev_end, "day", "Yesterday"
    if r in ("7d", "week", "last 7 days"):
        start_dt = today_start - timedelta(days=6)
        end_dt = now
        prev_start = start_dt - timedelta(days=7)
        prev_end = start_dt
        return start_dt, end_dt, prev_start, prev_end, "day", "Last 7 days"
    if r in ("this_month", "this month"):
        start_dt = today_start.replace(day=1)
        end_dt = now
        prev_end = start_dt
        prev_start = (start_dt - timedelta(days=1)).replace(day=1)
        return start_dt, end_dt, prev_start, prev_end, "day", "This month"
    if r in ("last_month", "last month"):
        this_m = today_start.replace(day=1)
        prev_m_last = this_m - timedelta(days=1)
        start_dt = prev_m_last.replace(day=1)
        end_dt = this_m
        prev_end = start_dt
        prev_start = (start_dt - timedelta(days=1)).replace(day=1)
        return start_dt, end_dt, prev_start, prev_end, "day", "Last month"
    if r in ("90d", "quarter", "last 90 days"):
        start_dt = today_start - timedelta(days=89)
        end_dt = now
        prev_start = start_dt - timedelta(days=90)
        prev_end = start_dt
        return start_dt, end_dt, prev_start, prev_end, "month", "Last 90 days"
    if r in ("this_year", "year", "this year", "2026"):
        start_dt = today_start.replace(month=1, day=1)
        end_dt = now
        prev_start = start_dt.replace(year=start_dt.year - 1)
        prev_end = start_dt
        return start_dt, end_dt, prev_start, prev_end, "month", "This year"
    if r == "custom" and start_param and end_param:
        s_dt = _parse_iso_dt(start_param[:10] + "T00:00:00Z")
        e_dt = _parse_iso_dt(end_param[:10] + "T23:59:59Z")
        if s_dt and e_dt and e_dt >= s_dt:
            span = max(timedelta(days=1), e_dt - s_dt)
            mode = "day" if span.days <= 45 else "month"
            return s_dt, e_dt, s_dt - span, s_dt, mode, f"{start_param[:10]} to {end_param[:10]}"

    # Default: Last 30 days
    start_dt = today_start - timedelta(days=29)
    end_dt = now
    prev_start = start_dt - timedelta(days=30)
    prev_end = start_dt
    return start_dt, end_dt, prev_start, prev_end, "day", "Last 30 days"


def _pct_change(current: float, previous: float):
    if previous == 0:
        return 100.0 if current > 0 else 0.0
    return round(((current - previous) / abs(previous)) * 100.0, 1)


async def api_dashboard_overview(request: Request):
    db = SessionLocal()
    try:
        sync_scheduled_banners(db)
        range_param = request.query_params.get("range") or "30d"
        start_param = request.query_params.get("start_date") or ""
        end_param = request.query_params.get("end_date") or ""
        start_dt, end_dt, prev_start, prev_end, bucket_mode, range_label = _resolve_date_bounds(
            range_param, start_param, end_param
        )

        all_orders = (
            db.query(Order)
            .options(joinedload(Order.items))
            .order_by(desc(Order.id))
            .all()
        )
        products = db.query(Product).options(joinedload(Product.category)).all()
        prod_by_id = {p.id: p for p in products}
        customers = db.query(Customer).all()
        banners = db.query(PromotionalBanner).all()
        all_refunds = db.query(RefundRecord).all()

        def in_window(iso_str, s_dt, e_dt):
            dt = _parse_iso_dt(iso_str)
            if not dt:
                return False
            return s_dt <= dt <= e_dt

        orders = [o for o in all_orders if in_window(o.created_at, start_dt, end_dt)]
        prev_orders = [o for o in all_orders if in_window(o.created_at, prev_start, prev_end)]

        refunds_by_order = {}
        for r in all_refunds:
            if r.status in ("Approved", "Processed"):
                refunds_by_order[r.order_id] = refunds_by_order.get(r.order_id, 0.0) + float(r.amount or 0.0)

        period_refunds = [
            r for r in all_refunds
            if r.status in ("Approved", "Processed") and in_window(r.created_at, start_dt, end_dt)
        ]

        def compute_financials(order_list, refund_list):
            # Recognized revenue orders include Paid, Partially Refunded, and Refunded (excluding Cancelled/Pending)
            # Accounting rule: Gross Revenue = sum(total_amount of paid/refunded orders);
            # Realized Gross = max(0, total_amount - refunded_amount_for_order);
            # Realized Tax = tax_amount * (realized_gross / total_amount);
            # Net Realized Revenue = sum(realized_gross - realized_tax).
            # This guarantees a 100% refund yields 0.00 net revenue delta (no double-subtraction!).
            recognized = [
                o for o in order_list
                if o.payment_status in ("Paid", "Partially Refunded", "Refunded")
                and o.order_status != "Cancelled"
            ]
            gross_rev = 0.0
            realized_tax = 0.0
            net_rev = 0.0
            for o in recognized:
                tot = float(o.total_amount or 0.0)
                tax = float(o.tax_amount or 0.0)
                ref_amt = min(tot, refunds_by_order.get(o.id, 0.0))
                realized = max(0.0, tot - ref_amt)
                ratio = (realized / tot) if tot > 0 else 0.0
                r_tax = tax * ratio
                gross_rev += tot
                realized_tax += r_tax
                net_rev += (realized - r_tax)
            total_ref = sum(float(r.amount or 0.0) for r in refund_list)
            active_paid = [o for o in recognized if o.payment_status in ("Paid", "Partially Refunded")]
            aov = round((gross_rev - total_ref) / len(active_paid), 2) if active_paid else 0.0
            return (
                recognized,
                active_paid,
                round(gross_rev, 2),
                round(net_rev, 2),
                round(realized_tax, 2),
                round(total_ref, 2),
                aov,
            )

        recognized_orders, active_paid_orders, total_revenue, net_revenue, total_tax, total_refunds, avg_order_value = (
            compute_financials(orders, period_refunds)
        )
        prev_refunds = [
            r for r in all_refunds
            if r.status in ("Approved", "Processed") and in_window(r.created_at, prev_start, prev_end)
        ]
        _, _, prev_gross, prev_net, _, _, prev_aov = compute_financials(prev_orders, prev_refunds)

        total_orders_count = len(orders)
        pending_orders = [
            o for o in orders
            if o.order_status in ("Pending Payment", "Confirmed", "Processing", "Ready for Dispatch")
        ]
        shipped_orders = [o for o in orders if o.order_status == "Shipped"]
        delivered_orders = [o for o in orders if o.order_status == "Delivered"]
        completed_orders = shipped_orders + delivered_orders
        cancelled_orders = [o for o in orders if o.order_status == "Cancelled"]

        low_stock_products = [p for p in products if 0 < p.stock_quantity <= p.min_stock_level]
        out_of_stock_products = [p for p in products if p.stock_quantity <= 0]

        new_customers_period = [c for c in customers if in_window(c.created_at, start_dt, end_dt)]
        prev_new_customers = [c for c in customers if in_window(c.created_at, prev_start, prev_end)]
        returning_customers = [c for c in customers if (c.orders_count or 0) > 1]

        # Real time-bucketed Revenue & Orders series (zero mock data)
        buckets = {}
        for o in orders:
            dt = _parse_iso_dt(o.created_at)
            if not dt:
                continue
            key = dt.strftime("%Y-%m") if bucket_mode == "month" else dt.strftime("%Y-%m-%d")
            label = dt.strftime("%b %Y") if bucket_mode == "month" else dt.strftime("%d %b")
            if key not in buckets:
                buckets[key] = {"key": key, "period": label, "gross_revenue": 0.0, "net_revenue": 0.0, "orders": 0}
            buckets[key]["orders"] += 1
            if o.payment_status in ("Paid", "Partially Refunded", "Refunded") and o.order_status != "Cancelled":
                tot = float(o.total_amount or 0.0)
                tax = float(o.tax_amount or 0.0)
                ref_amt = min(tot, refunds_by_order.get(o.id, 0.0))
                realized = max(0.0, tot - ref_amt)
                ratio = (realized / tot) if tot > 0 else 0.0
                buckets[key]["gross_revenue"] = round(buckets[key]["gross_revenue"] + tot, 2)
                buckets[key]["net_revenue"] = round(buckets[key]["net_revenue"] + (realized - tax * ratio), 2)

        revenue_series = [
            {
                "period": b["period"],
                "gross_revenue": b["gross_revenue"],
                "net_revenue": b["net_revenue"],
                "orders": b["orders"],
            }
            for _, b in sorted(buckets.items(), key=lambda x: x[0])
        ]

        # Sales by Category, Payment Method, Location, Top Products — strictly over recognized paid orders
        cat_totals = {}
        pay_totals = {}
        loc_totals = {}
        prod_sales = {}
        for o in active_paid_orders:
            pay_totals[o.payment_method] = pay_totals.get(o.payment_method, 0.0) + float(o.total_amount or 0.0)
            loc_totals[o.delivery_city] = loc_totals.get(o.delivery_city, 0.0) + float(o.total_amount or 0.0)
            for item in o.items:
                p = prod_by_id.get(item.product_id)
                cname = p.category.name if (p and p.category) else "Weighbridges"
                cat_totals[cname] = cat_totals.get(cname, 0.0) + float(item.line_total or 0.0)
                pkey = item.product_id or item.product_name
                if pkey not in prod_sales:
                    prod_sales[pkey] = {
                        "id": item.product_id,
                        "name": item.product_name,
                        "sku": item.sku or (p.sku if p else ""),
                        "units_sold": 0,
                        "revenue_zmw": 0.0,
                        "stock_quantity": p.stock_quantity if p else 0,
                    }
                prod_sales[pkey]["units_sold"] += int(item.quantity or 0)
                prod_sales[pkey]["revenue_zmw"] = round(
                    prod_sales[pkey]["revenue_zmw"] + float(item.line_total or 0.0), 2
                )

        sales_by_category = [
            {"name": k, "value": round(v, 2)} for k, v in sorted(cat_totals.items(), key=lambda x: -x[1])
        ]
        sales_by_payment = [
            {"name": k, "value": round(v, 2)} for k, v in sorted(pay_totals.items(), key=lambda x: -x[1])
        ]
        sales_by_location = [
            {"city": k, "revenue": round(v, 2)} for k, v in sorted(loc_totals.items(), key=lambda x: -x[1])
        ]
        top_products = sorted(prod_sales.values(), key=lambda x: (-x["revenue_zmw"], -x["units_sold"]))[:5]

        # Real Regional Hub Dispatch Matrix (Mon-Fri counts by city from actual orders)
        hub_cities = ["Lusaka", "Kitwe", "Ndola"]
        hub_matrix = {city: [0, 0, 0, 0, 0] for city in hub_cities}
        for o in orders:
            dt = _parse_iso_dt(o.created_at)
            if not dt:
                continue
            wd = dt.weekday()  # 0=Mon .. 4=Fri
            if wd < 5:
                city_match = next((c for c in hub_cities if c.lower() in (o.delivery_city or "").lower()), None)
                if city_match:
                    hub_matrix[city_match][wd] += 1

        checkout_completion_pct = (
            round((len(active_paid_orders) / total_orders_count) * 100.0, 1) if total_orders_count else 0.0
        )

        return JSONResponse({
            "period": {
                "range": range_param,
                "label": range_label,
                "start_date": start_dt.strftime("%Y-%m-%d"),
                "end_date": end_dt.strftime("%Y-%m-%d"),
            },
            "kpis": {
                "total_revenue_zmw": total_revenue,
                "net_revenue_zmw": net_revenue,
                "total_tax_zmw": total_tax,
                "total_orders": total_orders_count,
                "average_order_value_zmw": avg_order_value,
                "total_customers": len(customers),
                "new_customers": len(new_customers_period),
                "returning_customers": len(returning_customers),
                "total_products": len(products),
                "low_stock_products": len(low_stock_products),
                "out_of_stock_products": len(out_of_stock_products),
                "pending_orders": len(pending_orders),
                "shipped_orders": len(shipped_orders),
                "delivered_orders": len(delivered_orders),
                "completed_orders": len(completed_orders),
                "cancelled_orders": len(cancelled_orders),
                "refunds_zmw": total_refunds,
                "conversion_rate_percent": checkout_completion_pct,
                "revenue_change_pct": _pct_change(total_revenue, prev_gross),
                "net_revenue_change_pct": _pct_change(net_revenue, prev_net),
                "orders_change_pct": _pct_change(total_orders_count, len(prev_orders)),
                "aov_change_pct": _pct_change(avg_order_value, prev_aov),
                "customers_change_pct": _pct_change(len(new_customers_period), len(prev_new_customers)),
                "active_banners": sum(1 for b in banners if b.status == "Published"),
            },
            "charts": {
                "revenue_over_time": revenue_series,
                "sales_by_category": sales_by_category,
                "sales_by_payment": sales_by_payment,
                "sales_by_location": sales_by_location,
                "hub_dispatch_matrix": [
                    {"city": city, "days": hub_matrix[city]} for city in hub_cities
                ],
            },
            "top_products": top_products,
            "recent_orders": [serialize_order(o) for o in orders[:6]],
            "low_stock_list": [serialize_product(p) for p in low_stock_products],
        })
    finally:
        db.close()


# ==========================================================================
# 3. PRODUCTS, CATEGORIES & BRANDS ENDPOINTS (Section 6 & 16)
# ==========================================================================
async def api_products_list(request: Request):
    db = SessionLocal()
    try:
        q = (request.query_params.get("q") or "").strip().lower()
        cat = (request.query_params.get("category") or "").strip().lower()
        status = (request.query_params.get("status") or "").strip().lower()

        products = db.query(Product).order_by(desc(Product.id)).all()
        results = []
        for p in products:
            if status and status != "all" and p.status.lower() != status:
                continue
            if cat and cat != "all":
                cslug = p.category.slug.lower() if p.category else ""
                if cslug != cat and str(p.category_id) != cat:
                    continue
            if q:
                haystack = f"{p.name} {p.sku} {p.short_description} {p.capacity_label}".lower()
                if q not in haystack:
                    continue
            results.append(serialize_product(p))
        return JSONResponse({"items": results, "total": len(results)})
    finally:
        db.close()


async def api_product_create(request: Request):
    body = await request.json()
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        name = (body.get("name") or "").strip()
        sku = (body.get("sku") or f"GWE-{uuid.uuid4().hex[:6].upper()}").strip()
        if not name:
            return JSONResponse({"error": "Product name is required"}, status_code=400)

        slug = body.get("slug") or name.lower().replace(" ", "-").replace("/", "-")
        if db.query(Product).filter(Product.sku == sku).first():
            sku = f"{sku}-{uuid.uuid4().hex[:3].upper()}"
        if db.query(Product).filter(Product.slug == slug).first():
            slug = f"{slug}-{uuid.uuid4().hex[:3]}"

        reg_val = float(body.get("regular_price") or 0)
        raw_sale = body.get("sale_price")
        sale_val = float(raw_sale) if raw_sale not in (None, "", 0, "0") else None
        if sale_val is not None and (sale_val <= 0 or sale_val >= reg_val):
            sale_val = None

        p = Product(
            name=name,
            slug=slug,
            sku=sku,
            barcode=body.get("barcode") or f"6009800{uuid.uuid4().int % 1000000:06d}",
            category_id=int(body.get("category_id") or 1),
            brand_id=int(body.get("brand_id") or 1),
            short_description=body.get("short_description") or "",
            full_description=body.get("full_description") or "",
            main_image=body.get("main_image") or "/assets/img/industrial-scales.png",
            gallery_json=json.dumps(body.get("gallery") or [body.get("main_image") or "/assets/img/industrial-scales.png"]),
            tags_json=json.dumps(body.get("tags") or ["ZABS Certified"]),
            specs_json=json.dumps(body.get("specs") or []),
            regular_price=reg_val,
            sale_price=sale_val,
            cost_price=float(body.get("cost_price") or 0),
            stock_quantity=int(body.get("stock_quantity") or 0),
            min_stock_level=int(body.get("min_stock_level") or 3),
            weight_kg=float(body.get("weight_kg") or 0),
            dimensions=body.get("dimensions") or "",
            capacity_label=body.get("capacity_label") or "Custom Capacity",
            certification=body.get("certification") or "ZABS & OIML Class III Certified",
            warranty=body.get("warranty") or "24 Months Warranty",
            status=body.get("status") or "published",
            is_featured=bool(body.get("is_featured", False)),
            seo_title=body.get("seo_title") or f"{name} | Global Weighing Equipments Ltd",
            seo_description=body.get("seo_description") or body.get("short_description") or "",
            seo_keywords=body.get("seo_keywords") or "",
            image_alt=body.get("image_alt") or f"{name} — Global Weighing Equipments Ltd",
            canonical_url=body.get("canonical_url") or "",
            product_condition=body.get("product_condition") or "NewCondition",
        )
        db.add(p)
        db.flush()

        for v in body.get("variants") or []:
            if v.get("name"):
                db.add(
                    ProductVariant(
                        product_id=p.id,
                        name=v["name"],
                        sku=v.get("sku") or f"{p.sku}-V",
                        attribute_type=v.get("attribute_type") or "Capacity / Size",
                        attribute_value=v.get("attribute_value") or v["name"],
                        price=float(v.get("price") or p.regular_price),
                        sale_price=float(v["sale_price"]) if v.get("sale_price") else None,
                        stock_quantity=int(v.get("stock_quantity") or 5),
                        image=p.main_image,
                    )
                )

        wh = db.query(Warehouse).first()
        if wh:
            db.add(WarehouseStock(warehouse_id=wh.id, product_id=p.id, quantity=p.stock_quantity, reserved=0))
            db.add(
                InventoryMovement(
                    product_id=p.id,
                    warehouse_id=wh.id,
                    movement_type="receipt",
                    quantity_change=p.stock_quantity,
                    previous_quantity=0,
                    new_quantity=p.stock_quantity,
                    reason="New product created in catalogue",
                    reference=p.sku,
                    performed_by=user.full_name if user else "Admin",
                )
            )

        record_audit(db, user, "Created Product", "Products", p.sku, f"Created product '{p.name}' at ZMW {p.regular_price}")
        db.commit()
        invalidate_seo_caches(cache)
        db.refresh(p)
        return JSONResponse(serialize_product(p), status_code=201)
    finally:
        db.close()


async def api_product_detail_or_mutate(request: Request):
    pid = request.path_params["id"]
    db = SessionLocal()
    try:
        p = (
            db.query(Product).filter(Product.id == int(pid)).first()
            if str(pid).isdigit()
            else db.query(Product).filter(Product.slug == pid).first()
        )
        if not p:
            return JSONResponse({"error": "Product not found"}, status_code=404)

        if request.method == "GET":
            return JSONResponse(serialize_product(p))

        user = get_current_user(request, db)
        if request.method == "DELETE":
            sku = p.sku
            name = p.name
            db.query(WarehouseStock).filter(WarehouseStock.product_id == p.id).delete()
            db.delete(p)
            record_audit(db, user, "Deleted Product", "Products", sku, f"Deleted product '{name}'")
            db.commit()
            invalidate_seo_caches(cache)
            return JSONResponse({"deleted": True, "id": pid})

        # PUT / Update Product (with automatic price-reduction discount detection)
        old_regular_price = float(p.regular_price or 0.0)
        old_sale_price = float(p.sale_price) if p.sale_price else None
        body = await request.json()
        if "slug" in body and body["slug"]:
            new_slug = _slugify(body["slug"])
            if new_slug and not db.query(Product).filter(Product.slug == new_slug, Product.id != p.id).first():
                p.slug = new_slug
        for field in [
            "name",
            "sku",
            "barcode",
            "short_description",
            "full_description",
            "main_image",
            "dimensions",
            "capacity_label",
            "certification",
            "warranty",
            "status",
            "seo_title",
            "seo_description",
            "seo_keywords",
            "image_alt",
            "canonical_url",
            "product_condition",
        ]:
            if field in body:
                setattr(p, field, body[field])
        if "gallery" in body and isinstance(body["gallery"], list):
            clean_gal = [str(u).strip() for u in body["gallery"] if u and str(u).strip()]
            p.gallery_json = json.dumps(clean_gal)
        for num_field in ["cost_price", "weight_kg"]:
            if num_field in body and body[num_field] is not None:
                setattr(p, num_field, float(body[num_field]))

        incoming_reg = (
            float(body["regular_price"])
            if ("regular_price" in body and body["regular_price"] not in (None, ""))
            else old_regular_price
        )
        raw_sp = body.get("sale_price") if "sale_price" in body else old_sale_price
        incoming_sale = float(raw_sp) if raw_sp not in (None, "", 0, "0") else None
        clear_discount = bool(body.get("clear_discount", False))

        if clear_discount:
            p.regular_price = incoming_reg
            p.sale_price = None
        elif (
            old_regular_price > 0
            and incoming_reg > 0
            and incoming_reg < old_regular_price
            and (incoming_sale is None or incoming_sale == old_sale_price)
        ):
            # Admin reduced the price directly: keep previous regular_price as "Was" and set reduced price as "Now" (sale_price)
            p.regular_price = old_regular_price
            p.sale_price = incoming_reg
        else:
            p.regular_price = incoming_reg
            if incoming_sale is not None and 0 < incoming_sale < p.regular_price:
                p.sale_price = incoming_sale
            else:
                p.sale_price = None
        if "category_id" in body and body["category_id"]:
            p.category_id = int(body["category_id"])
        if "brand_id" in body and body["brand_id"]:
            p.brand_id = int(body["brand_id"])
        if "stock_quantity" in body and body["stock_quantity"] is not None:
            old_q = p.stock_quantity
            new_q = max(0, int(body["stock_quantity"]))
            if old_q != new_q:
                p.stock_quantity = new_q
                _sync_warehouse_stock(db, p.id, 1, new_q - old_q)
                db.add(
                    InventoryMovement(
                        product_id=p.id,
                        warehouse_id=1,
                        movement_type="adjustment",
                        quantity_change=new_q - old_q,
                        previous_quantity=old_q,
                        new_quantity=new_q,
                        reason="Product edit stock update",
                        reference=p.sku,
                        performed_by=user.full_name if user else "Admin",
                    )
                )
        if "min_stock_level" in body and body["min_stock_level"] is not None:
            p.min_stock_level = int(body["min_stock_level"])
        if "is_featured" in body:
            p.is_featured = bool(body["is_featured"])
        if "tags" in body:
            p.tags_json = json.dumps(body["tags"])
        if "specs" in body:
            p.specs_json = json.dumps(body["specs"])

        p.updated_at = utc_now_iso()
        record_audit(db, user, "Updated Product", "Products", p.sku, f"Updated '{p.name}'")
        db.commit()
        invalidate_seo_caches(cache)
        db.refresh(p)
        return JSONResponse(serialize_product(p))
    finally:
        db.close()


async def api_product_duplicate(request: Request):
    pid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        orig = db.query(Product).filter(Product.id == pid).first()
        if not orig:
            return JSONResponse({"error": "Product not found"}, status_code=404)
        suffix = uuid.uuid4().hex[:4].upper()
        copy_p = Product(
            name=f"{orig.name} (Copy)",
            slug=f"{orig.slug}-copy-{suffix.lower()}",
            sku=f"{orig.sku}-CP{suffix}",
            barcode=orig.barcode,
            category_id=orig.category_id,
            brand_id=orig.brand_id,
            short_description=orig.short_description,
            full_description=orig.full_description,
            main_image=orig.main_image,
            gallery_json=orig.gallery_json,
            tags_json=orig.tags_json,
            specs_json=orig.specs_json,
            regular_price=orig.regular_price,
            sale_price=orig.sale_price,
            cost_price=orig.cost_price,
            stock_quantity=orig.stock_quantity,
            min_stock_level=orig.min_stock_level,
            weight_kg=orig.weight_kg,
            dimensions=orig.dimensions,
            capacity_label=orig.capacity_label,
            certification=orig.certification,
            warranty=orig.warranty,
            status="draft",
            is_featured=False,
            seo_title=orig.seo_title,
            seo_description=orig.seo_description,
        )
        db.add(copy_p)
        record_audit(db, user, "Duplicated Product", "Products", copy_p.sku, f"Duplicated from {orig.sku}")
        db.commit()
        db.refresh(copy_p)
        return JSONResponse(serialize_product(copy_p), status_code=201)
    finally:
        db.close()


async def api_categories(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            is_public = request.url.path.startswith("/api/v1/public/")
            q_cats = db.query(Category)
            if is_public:
                q_cats = q_cats.filter(Category.is_visible == True)
            cats = q_cats.order_by(Category.display_order, Category.id).all()

            count_q = db.query(Product.category_id, func.count(Product.id))
            if is_public:
                count_q = count_q.filter(Product.status == "published")
            counts = dict(count_q.group_by(Product.category_id).all())

            return JSONResponse([
                {
                    "id": c.id,
                    "name": c.name,
                    "slug": c.slug,
                    "description": c.description,
                    "image": c.image,
                    "is_visible": c.is_visible,
                    "seo_title": c.seo_title,
                    "seo_description": c.seo_description,
                    "seo_keywords": getattr(c, "seo_keywords", "") or "",
                    "image_alt": getattr(c, "image_alt", "") or "",
                    "canonical_url": getattr(c, "canonical_url", "") or "",
                    "display_order": c.display_order,
                    "product_count": counts.get(c.id, 0),
                }
                for c in cats
            ])
        body = await request.json()
        user = get_current_user(request, db)
        name = (body.get("name") or "").strip()
        if not name:
            return JSONResponse({"error": "Category name is required"}, status_code=400)
        slug = _slugify(body.get("slug") or name)
        if not slug:
            return JSONResponse({"error": "Valid category name/slug is required"}, status_code=400)
        if db.query(Category).filter(Category.slug == slug).first():
            return JSONResponse({"error": f"Category with slug '{slug}' already exists"}, status_code=409)
        c = Category(
            name=name,
            slug=slug,
            description=body.get("description") or "",
            image=body.get("image") or "/assets/img/industrial-scales.png",
            is_visible=bool(body.get("is_visible", True)),
            seo_title=body.get("seo_title") or f"{name} | Global Weighing Equipments Ltd",
            seo_description=body.get("seo_description") or "",
            seo_keywords=body.get("seo_keywords") or "",
            image_alt=body.get("image_alt") or f"{name} — Global Weighing Equipments Ltd",
            canonical_url=body.get("canonical_url") or "",
            display_order=int(body.get("display_order") or 10),
        )
        db.add(c)
        record_audit(db, user, "Created Category", "Categories", slug, f"Created category '{name}'")
        db.commit()
        invalidate_seo_caches(cache)
        db.refresh(c)
        return JSONResponse({"id": c.id, "name": c.name, "slug": c.slug, "is_visible": c.is_visible}, status_code=201)
    finally:
        db.close()


async def api_brands(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            brands = db.query(Brand).order_by(Brand.id).all()
            counts = dict(db.query(Product.brand_id, func.count(Product.id)).group_by(Product.brand_id).all())
            return JSONResponse([
                {
                    "id": b.id,
                    "name": b.name,
                    "slug": b.slug,
                    "logo": b.logo,
                    "description": b.description,
                    "country_origin": b.country_origin,
                    "is_visible": b.is_visible,
                    "product_count": counts.get(b.id, 0),
                }
                for b in brands
            ])
        body = await request.json()
        user = get_current_user(request, db)
        name = (body.get("name") or "").strip()
        if not name:
            return JSONResponse({"error": "Brand name is required"}, status_code=400)
        slug = _slugify(body.get("slug") or name)
        if not slug:
            return JSONResponse({"error": "Valid brand name/slug is required"}, status_code=400)
        if db.query(Brand).filter(Brand.slug == slug).first():
            return JSONResponse({"error": f"Brand with slug '{slug}' already exists"}, status_code=409)
        b = Brand(
            name=name,
            slug=slug,
            logo=body.get("logo") or "/assets/img/logo100-1.png",
            description=body.get("description") or "",
            country_origin=body.get("country_origin") or "Zambia",
            is_visible=bool(body.get("is_visible", True)),
        )
        db.add(b)
        record_audit(db, user, "Created Brand", "Brands", slug, f"Added brand '{name}'")
        db.commit()
        db.refresh(b)
        return JSONResponse({"id": b.id, "name": b.name, "slug": b.slug, "is_visible": b.is_visible}, status_code=201)
    finally:
        db.close()


# ==========================================================================
# 4. INVENTORY, WAREHOUSES, SUPPLIERS & PURCHASE ORDERS (Section 7)
# ==========================================================================
async def api_inventory_overview(request: Request):
    db = SessionLocal()
    try:
        warehouse_filter = request.query_params.get("warehouse_id")
        type_filter = (request.query_params.get("movement_type") or "").strip().lower()
        limit = min(200, max(10, int(request.query_params.get("limit") or 50)))

        warehouses = db.query(Warehouse).order_by(Warehouse.id).all()
        mov_q = db.query(InventoryMovement).options(
            joinedload(InventoryMovement.product),
            joinedload(InventoryMovement.warehouse),
        )
        if warehouse_filter and warehouse_filter.isdigit():
            mov_q = mov_q.filter(InventoryMovement.warehouse_id == int(warehouse_filter))
        if type_filter and type_filter != "all":
            mov_q = mov_q.filter(InventoryMovement.movement_type == type_filter)
        movements = mov_q.order_by(desc(InventoryMovement.id)).limit(limit).all()

        products = db.query(Product).all()
        wh_stocks = db.query(WarehouseStock).all()

        total_units = sum(p.stock_quantity for p in products)
        total_cost_valuation = round(sum(p.stock_quantity * p.cost_price for p in products), 2)
        total_retail_valuation = round(
            sum(p.stock_quantity * (p.sale_price or p.regular_price) for p in products), 2
        )

        return JSONResponse({
            "summary": {
                "total_units_in_stock": total_units,
                "inventory_cost_valuation_zmw": total_cost_valuation,
                "inventory_retail_valuation_zmw": total_retail_valuation,
                "low_stock_count": sum(1 for p in products if 0 < p.stock_quantity <= p.min_stock_level),
                "out_of_stock_count": sum(1 for p in products if p.stock_quantity <= 0),
                "warehouses_count": len(warehouses),
            },
            "warehouses": [
                {
                    "id": w.id,
                    "name": w.name,
                    "code": w.code,
                    "city": w.city,
                    "address": w.address,
                    "manager_name": w.manager_name,
                    "phone": w.phone,
                    "total_units": sum(ws.quantity for ws in wh_stocks if ws.warehouse_id == w.id),
                }
                for w in warehouses
            ],
            "movements": [
                {
                    "id": m.id,
                    "product_id": m.product_id,
                    "product_name": m.product.name if m.product else "Equipment",
                    "sku": m.product.sku if m.product else "",
                    "warehouse_name": m.warehouse.name if m.warehouse else "Lusaka HQ",
                    "movement_type": m.movement_type,
                    "quantity_change": m.quantity_change,
                    "previous_quantity": m.previous_quantity,
                    "new_quantity": m.new_quantity,
                    "reason": m.reason,
                    "reference": m.reference,
                    "performed_by": m.performed_by,
                    "created_at": m.created_at,
                }
                for m in movements
            ],
        })
    finally:
        db.close()


async def api_inventory_adjust(request: Request):
    body = await request.json()
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        product_id = int(body["product_id"])
        warehouse_id = int(body.get("warehouse_id") or 1)
        movement_type = (body.get("movement_type") or "adjustment").strip().lower()
        raw_qty = int(body.get("quantity_change") or 0)
        reason = (body.get("reason") or "Audited manual stock adjustment").strip()
        reference = body.get("reference") or f"ADJ-{uuid.uuid4().hex[:5].upper()}"

        if raw_qty == 0:
            return JSONResponse({"error": "Quantity change must be non-zero"}, status_code=400)

        product = db.query(Product).filter(Product.id == product_id).first()
        if not product:
            return JSONResponse({"error": "Product not found"}, status_code=404)

        src_wh = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
        if not src_wh:
            return JSONResponse({"error": "Source warehouse not found"}, status_code=404)

        # True two-warehouse transfer (zero net change to Product.stock_quantity)
        if movement_type == "transfer":
            dest_wh_id = int(body.get("destination_warehouse_id") or 0)
            if not dest_wh_id or dest_wh_id == warehouse_id:
                return JSONResponse(
                    {"error": "Warehouse transfer requires a different destination_warehouse_id"},
                    status_code=400,
                )
            dest_wh = db.query(Warehouse).filter(Warehouse.id == dest_wh_id).first()
            if not dest_wh:
                return JSONResponse({"error": "Destination warehouse not found"}, status_code=404)
            qty = abs(raw_qty)
            src_ws = (
                db.query(WarehouseStock)
                .filter(WarehouseStock.product_id == product_id, WarehouseStock.warehouse_id == warehouse_id)
                .first()
            )
            avail = src_ws.quantity if src_ws else 0
            if avail < qty:
                return JSONResponse(
                    {"error": f"Insufficient stock in {src_wh.name} (available: {avail}, requested: {qty})"},
                    status_code=400,
                )
            src_ws.quantity = avail - qty
            _sync_warehouse_stock(db, product_id, dest_wh_id, qty)
            actor = user.full_name if user else "Inventory Manager"
            db.add(
                InventoryMovement(
                    product_id=product_id,
                    warehouse_id=warehouse_id,
                    movement_type="transfer",
                    quantity_change=-qty,
                    previous_quantity=avail,
                    new_quantity=avail - qty,
                    reason=f"Transfer out to {dest_wh.name}: {reason}",
                    reference=reference,
                    performed_by=actor,
                )
            )
            db.add(
                InventoryMovement(
                    product_id=product_id,
                    warehouse_id=dest_wh_id,
                    movement_type="transfer",
                    quantity_change=qty,
                    previous_quantity=product.stock_quantity,
                    new_quantity=product.stock_quantity,
                    reason=f"Transfer in from {src_wh.name}: {reason}",
                    reference=reference,
                    performed_by=actor,
                )
            )
            record_audit(
                db, user, "Stock Transfer", "Inventory", product.sku,
                f"Transferred {qty} units of {product.name}: {src_wh.code} -> {dest_wh.code}"
            )
            db.commit()
            return JSONResponse({"success": True, "new_quantity": product.stock_quantity, "sku": product.sku})

        # Enforce sign strictly by movement_type
        if movement_type == "deduction":
            qty_change = -abs(raw_qty)
        elif movement_type == "receipt":
            qty_change = abs(raw_qty)
        else:
            qty_change = raw_qty

        prev_qty = product.stock_quantity
        if prev_qty + qty_change < 0:
            return JSONResponse(
                {"error": f"Insufficient stock for deduction (available: {prev_qty}, requested: {abs(qty_change)})"},
                status_code=400,
            )

        ws = (
            db.query(WarehouseStock)
            .filter(WarehouseStock.product_id == product_id, WarehouseStock.warehouse_id == warehouse_id)
            .first()
        )
        if qty_change < 0 and ws and ws.quantity + qty_change < 0:
            return JSONResponse(
                {"error": f"Insufficient stock in {src_wh.name} (available: {ws.quantity}, requested: {abs(qty_change)})"},
                status_code=400,
            )

        new_qty = prev_qty + qty_change
        product.stock_quantity = new_qty
        _sync_warehouse_stock(db, product_id, warehouse_id, qty_change)

        movement = InventoryMovement(
            product_id=product_id,
            warehouse_id=warehouse_id,
            movement_type=movement_type,
            quantity_change=qty_change,
            previous_quantity=prev_qty,
            new_quantity=new_qty,
            reason=reason,
            reference=reference,
            performed_by=user.full_name if user else "Inventory Manager",
        )
        db.add(movement)
        record_audit(
            db,
            user,
            f"Stock {movement_type.title()}",
            "Inventory",
            product.sku,
            f"{product.name}: {prev_qty} -> {new_qty} ({qty_change:+d}) | {reason}",
        )
        db.commit()
        return JSONResponse({"success": True, "new_quantity": new_qty, "sku": product.sku})
    finally:
        db.close()


def _create_purchase_order_validated(db, body: dict, user):
    supplier_id = int(body.get("supplier_id") or 0)
    warehouse_id = int(body.get("warehouse_id") or 1)
    product_id = int(body.get("product_id") or 0)
    qty = int(body.get("qty") or 0)

    if qty < 1:
        return None, JSONResponse({"error": "Purchase Order quantity must be at least 1"}, status_code=400)
    sup = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not sup:
        return None, JSONResponse({"error": "Selected supplier not found"}, status_code=404)
    wh = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
    if not wh:
        return None, JSONResponse({"error": "Selected warehouse not found"}, status_code=404)
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        return None, JSONResponse({"error": "Selected product not found"}, status_code=404)

    unit_cost = float(body["unit_cost"]) if body.get("unit_cost") not in (None, "") else float(prod.cost_price or 0.0)
    if unit_cost < 0:
        return None, JSONResponse({"error": "Unit cost cannot be negative"}, status_code=400)

    max_id = db.query(func.max(PurchaseOrder.id)).scalar() or 0
    po_num = f"PO-{datetime.now(timezone.utc).year}-{105 + max_id}"
    while db.query(PurchaseOrder).filter(PurchaseOrder.po_number == po_num).first():
        max_id += 1
        po_num = f"PO-{datetime.now(timezone.utc).year}-{105 + max_id}"

    total_cost = round(qty * unit_cost, 2)
    po = PurchaseOrder(
        po_number=po_num,
        supplier_id=sup.id,
        warehouse_id=wh.id,
        status="ordered",
        items_json=json.dumps([
            {
                "product_id": prod.id,
                "product_name": prod.name,
                "sku": prod.sku,
                "qty": qty,
                "unit_cost": unit_cost,
            }
        ]),
        total_cost=total_cost,
        expected_date=body.get("expected_date") or "2026-12-15",
        notes=body.get("notes") or "",
        created_by=user.full_name if user else "Inventory Manager",
    )
    db.add(po)
    record_audit(db, user, "Created Purchase Order", "Purchase Orders", po_num, f"Total ZMW {total_cost}")
    db.commit()
    db.refresh(po)
    return po, None


def _serialize_po(po: PurchaseOrder) -> dict:
    return {
        "id": po.id,
        "po_number": po.po_number,
        "supplier_id": po.supplier_id,
        "warehouse_id": po.warehouse_id,
        "supplier_name": po.supplier.name if po.supplier else "",
        "warehouse_name": po.warehouse.name if po.warehouse else "Lusaka HQ",
        "status": po.status,
        "items": json.loads(po.items_json or "[]"),
        "total_cost": po.total_cost,
        "expected_date": po.expected_date,
        "notes": po.notes,
        "created_by": po.created_by,
        "created_at": po.created_at,
    }


async def api_purchase_orders(request: Request):
    """Dedicated GET/POST /api/v1/purchase-orders endpoint."""
    db = SessionLocal()
    try:
        if request.method == "GET":
            pos = (
                db.query(PurchaseOrder)
                .options(joinedload(PurchaseOrder.supplier), joinedload(PurchaseOrder.warehouse))
                .order_by(desc(PurchaseOrder.id))
                .all()
            )
            return JSONResponse([_serialize_po(po) for po in pos])
        body = await request.json()
        user = get_current_user(request, db)
        po, err = _create_purchase_order_validated(db, body, user)
        if err:
            return err
        return JSONResponse({"success": True, "id": po.id, "po_number": po.po_number}, status_code=201)
    finally:
        db.close()


async def api_suppliers_and_pos(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            suppliers = db.query(Supplier).order_by(Supplier.id).all()
            pos = (
                db.query(PurchaseOrder)
                .options(joinedload(PurchaseOrder.supplier), joinedload(PurchaseOrder.warehouse))
                .order_by(desc(PurchaseOrder.id))
                .all()
            )
            return JSONResponse({
                "suppliers": [
                    {
                        "id": s.id,
                        "name": s.name,
                        "contact_person": s.contact_person,
                        "email": s.email,
                        "phone": s.phone,
                        "country": s.country,
                        "category_supplied": s.category_supplied,
                        "lead_time_days": s.lead_time_days,
                        "status": s.status,
                    }
                    for s in suppliers
                ],
                "purchase_orders": [_serialize_po(po) for po in pos],
            })
        body = await request.json()
        user = get_current_user(request, db)
        kind = body.get("kind") or "supplier"
        if kind == "supplier":
            name = (body.get("name") or "").strip()
            if not name:
                return JSONResponse({"error": "Supplier name is required"}, status_code=400)
            lead_days = int(body.get("lead_time_days") or 10)
            if lead_days < 1:
                return JSONResponse({"error": "Lead time must be at least 1 day"}, status_code=400)
            s = Supplier(
                name=name,
                contact_person=body.get("contact_person") or "",
                email=body.get("email") or "",
                phone=body.get("phone") or "",
                country=body.get("country") or "Zambia",
                category_supplied=body.get("category_supplied") or "Weighing Equipment",
                lead_time_days=lead_days,
                status=body.get("status") or "Active",
            )
            db.add(s)
            record_audit(db, user, "Added Supplier", "Suppliers", s.name, f"Added supplier {s.name}")
            db.commit()
            db.refresh(s)
            return JSONResponse({"success": True, "id": s.id}, status_code=201)
        else:
            po, err = _create_purchase_order_validated(db, body, user)
            if err:
                return err
            return JSONResponse({"success": True, "id": po.id, "po_number": po.po_number}, status_code=201)
    finally:
        db.close()


# ==========================================================================
# 5. PROMOTIONAL BANNER MANAGER & PUBLIC STOREFRONT BANNERS (Section 10)
# ==========================================================================
async def api_banners_list_or_create(request: Request):
    db = SessionLocal()
    try:
        sync_scheduled_banners(db)
        if request.method == "GET":
            placement = request.query_params.get("placement")
            status = request.query_params.get("status")
            q = (request.query_params.get("q") or "").strip().lower()
            banners = db.query(PromotionalBanner).order_by(PromotionalBanner.display_order, desc(PromotionalBanner.id)).all()
            out = []
            for b in banners:
                if placement and placement != "all" and b.placement != placement:
                    continue
                if status and status != "all" and b.status.lower() != status.lower():
                    continue
                if q and q not in f"{b.internal_name} {b.headline} {b.campaign_name}".lower():
                    continue
                out.append(serialize_banner(b))
            return JSONResponse({"items": out, "total": len(out)})

        body = await request.json()
        user = get_current_user(request, db)
        b = PromotionalBanner(
            internal_name=body.get("internal_name") or body.get("headline") or "New Promotional Banner",
            headline=body.get("headline") or "Precision Weighing Promotion",
            subtitle=body.get("subtitle") or "",
            description=body.get("description") or "",
            cta_text=body.get("cta_text") or "Shop Equipment",
            destination_url=body.get("destination_url") or "/shop",
            campaign_name=body.get("campaign_name") or "2026 Mining & Harvest Weighbridge Campaign",
            placement=body.get("placement") or "homepage_hero",
            display_order=int(body.get("display_order") or 1),
            status=body.get("status") or "Published",
            desktop_image=body.get("desktop_image") or "/assets/img/home-page.jpg",
            tablet_image=body.get("tablet_image") or body.get("desktop_image") or "/assets/img/weighing-equipment-3-slider-1500w.jpg",
            mobile_image=body.get("mobile_image") or body.get("desktop_image") or "/assets/img/project1.jpg",
            focal_point=body.get("focal_point") or "center center",
            text_alignment=body.get("text_alignment") or "left",
            text_position=body.get("text_position") or "middle-left",
            text_color=body.get("text_color") or "#FFFFFF",
            background_color=body.get("background_color") or "#121315",
            overlay_color=body.get("overlay_color") or "#0B0E14",
            overlay_opacity=float(body.get("overlay_opacity") if body.get("overlay_opacity") is not None else 0.72),
            banner_height=body.get("banner_height") or "420px",
            cta_bg_color=body.get("cta_bg_color") or "#F30F0F",
            cta_text_color=body.get("cta_text_color") or "#FFFFFF",
            cta_style=body.get("cta_style") or "solid",
            start_at=body.get("start_at") or None,
            end_at=body.get("end_at") or None,
        )
        db.add(b)
        record_audit(
            db,
            user,
            "Created Promotional Banner",
            "Banner Manager",
            b.internal_name,
            f"Placement: {b.placement} | Status: {b.status}",
        )
        db.commit()
        db.refresh(b)
        cache.delete("public_banners")
        return JSONResponse(serialize_banner(b), status_code=201)
    finally:
        db.close()


async def api_banner_mutate(request: Request):
    bid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        b = db.query(PromotionalBanner).filter(PromotionalBanner.id == bid).first()
        if not b:
            return JSONResponse({"error": "Banner not found"}, status_code=404)

        if request.method == "GET":
            return JSONResponse(serialize_banner(b))

        user = get_current_user(request, db)
        if request.method == "DELETE":
            name = b.internal_name
            db.delete(b)
            record_audit(db, user, "Deleted Banner", "Banner Manager", f"BAN-{bid}", f"Deleted banner '{name}'")
            db.commit()
            cache.delete("public_banners")
            return JSONResponse({"deleted": True, "id": bid})

        body = await request.json()
        if "internal_name" in body and body["internal_name"] is not None:
            if not str(body["internal_name"]).strip():
                return JSONResponse({"error": "Banner internal name cannot be empty"}, status_code=400)
        dest_url = body.get("destination_url") or body.get("cta_link")
        if dest_url:
            low_u = str(dest_url).strip().lower()
            if not (low_u.startswith("/") or low_u.startswith("http://") or low_u.startswith("https://")):
                return JSONResponse({"error": "Destination URL must start with /, http://, or https://"}, status_code=400)
        for field in [
            "internal_name",
            "headline",
            "subtitle",
            "description",
            "cta_text",
            "destination_url",
            "campaign_name",
            "placement",
            "status",
            "desktop_image",
            "tablet_image",
            "mobile_image",
            "focal_point",
            "text_alignment",
            "text_position",
            "text_color",
            "background_color",
            "overlay_color",
            "banner_height",
            "cta_bg_color",
            "cta_text_color",
            "cta_style",
            "start_at",
            "end_at",
        ]:
            if field in body:
                setattr(b, field, body[field])
        if "display_order" in body and body["display_order"] is not None:
            b.display_order = int(body["display_order"])
        if "overlay_opacity" in body and body["overlay_opacity"] is not None:
            b.overlay_opacity = float(body["overlay_opacity"])

        b.updated_at = utc_now_iso()
        record_audit(db, user, f"Updated Banner ({b.status})", "Banner Manager", f"BAN-{bid}", b.internal_name)
        db.commit()
        db.refresh(b)
        cache.delete("public_banners")
        return JSONResponse(serialize_banner(b))
    finally:
        db.close()


async def api_banner_status_action(request: Request):
    bid = int(request.path_params["id"])
    action = request.path_params["action"]  # publish, unpublish, archive, duplicate
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        b = db.query(PromotionalBanner).filter(PromotionalBanner.id == bid).first()
        if not b:
            return JSONResponse({"error": "Banner not found"}, status_code=404)

        if action == "duplicate":
            copy_b = PromotionalBanner(
                internal_name=f"{b.internal_name} (Copy)",
                headline=b.headline,
                subtitle=b.subtitle,
                description=b.description,
                cta_text=b.cta_text,
                destination_url=b.destination_url,
                campaign_name=b.campaign_name,
                placement=b.placement,
                display_order=b.display_order + 1,
                status="Draft",
                desktop_image=b.desktop_image,
                tablet_image=b.tablet_image,
                mobile_image=b.mobile_image,
                focal_point=b.focal_point,
                text_alignment=b.text_alignment,
                text_position=b.text_position,
                text_color=b.text_color,
                background_color=b.background_color,
                overlay_color=b.overlay_color,
                overlay_opacity=b.overlay_opacity,
                banner_height=b.banner_height,
                cta_bg_color=b.cta_bg_color,
                cta_text_color=b.cta_text_color,
            )
            db.add(copy_b)
            record_audit(db, user, "Duplicated Banner", "Banner Manager", f"BAN-{bid}", copy_b.internal_name)
            db.commit()
            db.refresh(copy_b)
            return JSONResponse(serialize_banner(copy_b), status_code=201)

        status_map = {
            "publish": "Published",
            "unpublish": "Paused",
            "pause": "Paused",
            "archive": "Archived",
            "draft": "Draft",
        }
        if action not in status_map:
            return JSONResponse({"error": f"Unknown banner action '{action}'"}, status_code=400)
        b.status = status_map[action]
        b.updated_at = utc_now_iso()
        record_audit(db, user, f"Banner {b.status}", "Banner Manager", f"BAN-{bid}", f"{b.internal_name} -> {b.status}")
        db.commit()
        db.refresh(b)
        cache.delete("public_banners")
        return JSONResponse(serialize_banner(b))
    finally:
        db.close()


async def api_public_banners(request: Request):
    """Public storefront endpoint: ONLY returns Published banners within their valid schedule."""
    placement = request.query_params.get("placement")
    db = SessionLocal()
    try:
        sync_scheduled_banners(db)
        now_str = utc_now_iso()
        banners = (
            db.query(PromotionalBanner)
            .filter(PromotionalBanner.status == "Published")
            .order_by(PromotionalBanner.display_order, desc(PromotionalBanner.id))
            .all()
        )
        active = []
        for b in banners:
            if b.start_at and b.start_at > now_str:
                continue
            if b.end_at and b.end_at < now_str:
                continue
            if placement and b.placement != placement:
                continue
            active.append(serialize_banner(b))
        return JSONResponse({"items": active})
    finally:
        db.close()


async def api_banner_track_event(request: Request):
    """Records impression or click on a published banner for attribution analytics."""
    bid = int(request.path_params["id"])
    body = await request.json()
    event_type = body.get("event_type") or "click"  # impression or click
    db = SessionLocal()
    try:
        b = db.query(PromotionalBanner).filter(PromotionalBanner.id == bid).first()
        if not b:
            return JSONResponse({"error": "Banner not found"}, status_code=404)
        if event_type == "impression":
            b.impressions_count = (b.impressions_count or 0) + 1
            if b.campaign_id:
                mc = db.query(MarketingCampaign).filter(MarketingCampaign.id == b.campaign_id).first()
                if mc:
                    mc.impressions = (mc.impressions or 0) + 1
        elif event_type == "click":
            b.clicks_count = (b.clicks_count or 0) + 1
            if b.campaign_id:
                mc = db.query(MarketingCampaign).filter(MarketingCampaign.id == b.campaign_id).first()
                if mc:
                    mc.clicks = (mc.clicks or 0) + 1
        db.commit()
        return JSONResponse({"id": b.id, "impressions": b.impressions_count, "clicks": b.clicks_count})
    finally:
        db.close()


async def api_public_campaign_track(request: Request):
    """Tracks campaign impressions & clicks from ?campaign=ID or campaign links."""
    cid = int(request.path_params["id"])
    body = await request.json() if request.headers.get("content-type", "").startswith("application/json") else {}
    event_type = (body.get("event_type") or "click").lower()
    db = SessionLocal()
    try:
        mc = db.query(MarketingCampaign).filter(MarketingCampaign.id == cid).first()
        if not mc:
            return JSONResponse({"error": "Campaign not found"}, status_code=404)
        if event_type == "impression":
            mc.impressions = (mc.impressions or 0) + 1
        elif event_type == "click":
            mc.clicks = (mc.clicks or 0) + 1
        db.commit()
        return JSONResponse({"id": mc.id, "impressions": mc.impressions, "clicks": mc.clicks})
    finally:
        db.close()


# ==========================================================================
# 6. ORDERS, CHECKOUT, COUPON VALIDATION, PAYMENTS & REFUNDS (Section 8, 12, 14)
# ==========================================================================
async def api_validate_coupon(request: Request):
    body = await request.json()
    code = (body.get("code") or "").strip().upper()
    subtotal = float(body.get("subtotal") or 0.0)
    db = SessionLocal()
    try:
        coupon = db.query(Coupon).filter(Coupon.code == code, Coupon.is_active == True).first()
        if not coupon:
            return JSONResponse({"valid": False, "error": "Invalid or expired coupon code"}, status_code=400)
        if coupon.usage_limit and coupon.used_count >= coupon.usage_limit:
            return JSONResponse({"valid": False, "error": "Coupon usage limit has been reached"}, status_code=400)
        if subtotal < coupon.min_order_zmw:
            return JSONResponse({
                "valid": False,
                "error": f"Minimum order of ZMW {coupon.min_order_zmw:,.2f} required for code {code}",
            }, status_code=400)

        discount = 0.0
        free_shipping = False
        if coupon.discount_type == "percentage":
            discount = round(subtotal * (coupon.discount_value / 100.0), 2)
            if coupon.max_discount_zmw:
                discount = min(discount, coupon.max_discount_zmw)
        elif coupon.discount_type == "fixed":
            discount = min(subtotal, coupon.discount_value)
        elif coupon.discount_type == "free_shipping":
            free_shipping = True

        return JSONResponse({
            "valid": True,
            "code": coupon.code,
            "description": coupon.description,
            "discount_type": coupon.discount_type,
            "discount_amount": discount,
            "free_shipping": free_shipping,
        })
    finally:
        db.close()


async def api_orders_list_or_create(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            status = request.query_params.get("status")
            q = (request.query_params.get("q") or "").strip().lower()
            orders = db.query(Order).options(joinedload(Order.items)).order_by(desc(Order.id)).all()
            out = []
            for o in orders:
                if status and status != "all" and o.order_status.lower() != status.lower():
                    continue
                if q and q not in f"{o.order_number} {o.customer_name} {o.customer_company} {o.customer_phone}".lower():
                    continue
                out.append(serialize_order(o))
            return JSONResponse({"items": out, "total": len(out)})

        # POST: Create verified order (Transactional Stock Reservation + Backend Price Calculation)
        body = await request.json()
        items_in = body.get("items") or []
        if not items_in:
            return JSONResponse({"error": "Order must contain at least one item"}, status_code=400)

        customer_name = (body.get("customer_name") or "").strip()
        customer_email = (body.get("customer_email") or "").strip().lower()
        customer_phone = (body.get("customer_phone") or "").strip()
        if not customer_name or not customer_phone:
            return JSONResponse({"error": "Customer name and phone number are required"}, status_code=400)

        # Verify all product prices & stock on the backend (never trust frontend price; reject qty<=0 or oversell)
        subtotal = 0.0
        verified_items = []
        requested_by_product = {}
        for item_req in items_in:
            pid = int(item_req["product_id"])
            qty = int(item_req.get("quantity") or 0)
            if qty < 1 or qty > 1000:
                return JSONResponse({"error": "Order item quantity must be between 1 and 1000"}, status_code=400)
            prod = db.query(Product).filter(Product.id == pid).first()
            if not prod:
                return JSONResponse({"error": f"Product ID {pid} not found"}, status_code=404)
            if request.url.path.startswith("/api/v1/public/") and prod.status != "published":
                return JSONResponse({"error": f"Product '{prod.name}' is not available for public purchase"}, status_code=400)

            requested_by_product[pid] = requested_by_product.get(pid, 0) + qty
            if requested_by_product[pid] > (prod.stock_quantity or 0):
                return JSONResponse(
                    {
                        "error": f"Insufficient stock for '{prod.name}' ({prod.sku}): available {prod.stock_quantity}, requested {requested_by_product[pid]}"
                    },
                    status_code=400,
                )

            unit_price = prod.sale_price if prod.sale_price else prod.regular_price
            variant_name = item_req.get("variant_name") or ""
            if item_req.get("variant_id"):
                v = (
                    db.query(ProductVariant)
                    .filter(
                        ProductVariant.id == int(item_req["variant_id"]),
                        ProductVariant.product_id == prod.id,
                    )
                    .first()
                )
                if not v:
                    return JSONResponse(
                        {"error": f"Invalid variant ID {item_req['variant_id']} for product '{prod.name}'"},
                        status_code=400,
                    )
                unit_price = v.sale_price if v.sale_price else v.price
                variant_name = v.name

            line_total = round(unit_price * qty, 2)
            subtotal += line_total
            verified_items.append((prod, qty, unit_price, line_total, variant_name))

        # Apply coupon if provided (enforcing usage_limit & expiry_date), or auto-apply best active PromotionRule
        coupon_code = (body.get("coupon_code") or "").strip().upper()
        discount_amount = 0.0
        free_shipping_coupon = False
        today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if coupon_code:
            coupon = db.query(Coupon).filter(Coupon.code == coupon_code, Coupon.is_active == True).first()
            valid_dates = (
                coupon
                and (not coupon.start_date or coupon.start_date <= today_str)
                and (not coupon.expiry_date or coupon.expiry_date >= today_str)
            )
            under_limit = coupon and (not coupon.usage_limit or (coupon.used_count or 0) < coupon.usage_limit)
            if coupon and valid_dates and under_limit and subtotal >= (coupon.min_order_zmw or 0):
                if coupon.discount_type == "percentage":
                    discount_amount = round(subtotal * (coupon.discount_value / 100.0), 2)
                    if coupon.max_discount_zmw:
                        discount_amount = min(discount_amount, coupon.max_discount_zmw)
                elif coupon.discount_type == "fixed":
                    discount_amount = min(subtotal, coupon.discount_value)
                elif coupon.discount_type == "free_shipping":
                    free_shipping_coupon = True
                coupon.used_count = (coupon.used_count or 0) + 1
                coupon.total_discount_given_zmw = round((coupon.total_discount_given_zmw or 0) + discount_amount, 2)

        if discount_amount == 0.0:
            active_promos = db.query(PromotionRule).filter(PromotionRule.status == "Active").all()
            cart_cat_names = {(p.category.name.lower() if (p and p.category) else "") for p, *_ in verified_items}
            best_promo = None
            best_disc = 0.0
            for pr in active_promos:
                if pr.start_date and pr.start_date > today_str:
                    continue
                if pr.end_date and pr.end_date < today_str:
                    continue
                if pr.usage_limit and (pr.used_count or 0) >= pr.usage_limit:
                    continue
                if subtotal < float(pr.min_purchase_zmw or 0.0):
                    continue
                elig_pids = []
                try:
                    raw_pids = json.loads(getattr(pr, "eligible_product_ids", "[]") or "[]")
                    if isinstance(raw_pids, list):
                        elig_pids = [int(x) for x in raw_pids if str(x).isdigit()]
                except Exception:
                    elig_pids = []
                if elig_pids:
                    matching_subtotal = round(
                        sum(float(lt) for prod_obj, _qty, _up, lt, _vn in verified_items if prod_obj and prod_obj.id in elig_pids),
                        2,
                    )
                    if matching_subtotal <= 0:
                        continue
                    promo_base = matching_subtotal
                else:
                    elig = (pr.eligible_category or "All").strip().lower()
                    if elig not in ("all", "all categories", "") and elig not in cart_cat_names:
                        continue
                    promo_base = subtotal
                disc = (
                    round(promo_base * (float(pr.discount_value or 0.0) / 100.0), 2)
                    if pr.promo_type == "percentage"
                    else min(promo_base, float(pr.discount_value or 0.0))
                )
                if pr.max_discount_zmw:
                    disc = min(disc, float(pr.max_discount_zmw))
                if disc > best_disc:
                    best_disc = disc
                    best_promo = pr
            if best_promo and best_disc > 0:
                discount_amount = round(best_disc, 2)
                best_promo.used_count = (best_promo.used_count or 0) + 1

        # Shipping calculation based on selected zone
        delivery_city = body.get("delivery_city") or "Lusaka"
        delivery_province = body.get("delivery_province") or "Lusaka Province"
        shipping_method = body.get("shipping_method") or "Lusaka Metro Delivery"
        shipping_fee = 0.0
        if not free_shipping_coupon and "Pickup" not in shipping_method:
            zone = db.query(ShippingZone).filter(ShippingZone.provinces_covered.ilike(f"%{delivery_city}%")).first()
            if not zone:
                zone = db.query(ShippingZone).first()
            if zone:
                if zone.free_shipping_threshold_zmw and subtotal >= zone.free_shipping_threshold_zmw:
                    shipping_fee = 0.0
                else:
                    shipping_fee = zone.flat_rate_zmw

        taxable_amount = max(0.0, subtotal - discount_amount)
        tax_cfg = _get_tax_config(db)
        tax_rate = float(tax_cfg["tax_rate"])
        if tax_cfg["tax_regime"] == "VAT" and tax_cfg["tax_pricing_mode"] == "exclusive" and tax_rate > 0:
            tax_amount = round(taxable_amount * (tax_rate / 100.0), 2)
        else:
            # TOT (Turnover Tax), None, 0% VAT, or Tax-Inclusive pricing do not add extra tax at checkout
            tax_amount = 0.0
        total_amount = round(taxable_amount + tax_amount + shipping_fee, 2)

        # Upsert Customer record
        cust = db.query(Customer).filter(Customer.email == customer_email).first() if customer_email else None
        if not cust:
            cust = Customer(
                full_name=customer_name,
                company_name=body.get("customer_company") or "",
                email=customer_email or f"client-{uuid.uuid4().hex[:5]}@company.co.zm",
                phone=customer_phone,
                city=delivery_city,
                province=delivery_province,
                address=body.get("delivery_address") or "",
                tpin=body.get("tpin") or "",
                customer_group="Corporate" if body.get("customer_company") else "Retail",
                segment="New",
                total_spent=total_amount,
                orders_count=1,
            )
            db.add(cust)
            db.flush()
        else:
            cust.total_spent = round((cust.total_spent or 0) + total_amount, 2)
            cust.orders_count = (cust.orders_count or 0) + 1
            if cust.orders_count >= 2:
                cust.segment = "Returning"

        max_ord_id = db.query(func.max(Order.id)).scalar() or 0
        order_num = f"GWE-{datetime.now(timezone.utc).year}-{1001 + max_ord_id}"
        while db.query(Order).filter(Order.order_number == order_num).first():
            max_ord_id += 1
            order_num = f"GWE-{datetime.now(timezone.utc).year}-{1001 + max_ord_id}"
        payment_method = body.get("payment_method") or "MTN Mobile Money"
        pay_ref = f"LPL-{order_num}-{uuid.uuid4().hex[:6].upper()}"
        pm_lower = payment_method.lower()
        is_lipila_momo = any(k in pm_lower for k in ("mtn", "airtel", "zamtel", "mobile money", "momo"))
        is_lipila_card = any(k in pm_lower for k in ("card", "visa", "mastercard", "amex"))

        lipila_resp = None
        lipila_client = get_lipila_client(db)
        if is_lipila_momo:
            lipila_resp = lipila_client.initiate_mobile_money_collection(
                reference_id=pay_ref,
                amount=total_amount,
                phone=customer_phone,
                narration=f"Global Weighing Order {order_num}",
                email=cust.email,
                reference_data=order_num,
                payment_method=payment_method,
            )
            payment_status = "Paid" if lipila_resp.get("status") == "Successful" else "Pending"
        elif is_lipila_card:
            lipila_resp = lipila_client.initiate_card_collection(
                reference_id=pay_ref,
                amount=total_amount,
                customer_name=customer_name,
                phone=customer_phone,
                email=cust.email,
                city=delivery_city,
                address=body.get("delivery_address") or "",
                narration=f"Global Weighing Order {order_num}",
                reference_data=order_num,
            )
            payment_status = "Paid" if lipila_resp.get("status") == "Successful" else "Pending"
        else:
            payment_status = "Pending"

        if lipila_resp and (
            lipila_resp.get("mode") == "live_api_error"
            or lipila_resp.get("status") == "Failed"
            or (lipila_resp.get("http_status") and int(lipila_resp.get("http_status")) >= 400)
        ):
            db.rollback()
            return JSONResponse(
                {
                    "error": lipila_resp.get("message")
                    or "Lipila payment gateway rejected the request. Please check the phone number or gateway API key."
                },
                status_code=400,
            )

        now_iso = utc_now_iso()
        gateway_note = (
            f"Lipila {lipila_resp.get('paymentType', payment_method)} initiated | Ref: {pay_ref} | ID: {lipila_resp.get('identifier', 'Pending')}"
            if lipila_resp
            else f"Ref: {pay_ref} | Amount: ZMW {total_amount:,.2f}"
        )
        timeline = [
            {
                "status": "Order Created",
                "timestamp": now_iso,
                "actor": customer_name,
                "note": f"Order submitted via Storefront ({payment_method})",
            },
            {
                "status": f"Payment {payment_status}",
                "timestamp": now_iso,
                "actor": "Lipila Payment Gateway" if lipila_resp else "Payment Gateway Verification",
                "note": gateway_note,
            },
        ]

        raw_cid = body.get("campaign_id")
        attributed_campaign_id = None
        if raw_cid is not None and str(raw_cid).isdigit():
            mc_check = db.query(MarketingCampaign).filter(MarketingCampaign.id == int(raw_cid)).first()
            if mc_check:
                attributed_campaign_id = mc_check.id

        order_obj = Order(
            order_number=order_num,
            customer_id=cust.id,
            customer_name=customer_name,
            customer_company=body.get("customer_company") or "",
            customer_email=cust.email,
            customer_phone=customer_phone,
            delivery_city=delivery_city,
            delivery_province=delivery_province,
            delivery_address=body.get("delivery_address") or "",
            shipping_method=shipping_method,
            shipping_Zone=delivery_city,
            tracking_number=f"GWE-TRK-{88400 + db.query(Order).count()}",
            courier_name="GWE Technical Dispatch Fleet",
            subtotal=round(subtotal, 2),
            discount_amount=discount_amount,
            coupon_code=coupon_code,
            tax_rate=tax_rate,
            tax_amount=tax_amount,
            shipping_fee=shipping_fee,
            total_amount=total_amount,
            payment_method=payment_method,
            payment_status=payment_status,
            payment_reference=pay_ref,
            order_status="Confirmed" if payment_status == "Paid" else "Pending Payment",
            notes=body.get("notes") or "",
            campaign_id=attributed_campaign_id,
            timeline_json=json.dumps(timeline),
            created_at=now_iso,
            updated_at=now_iso,
        )
        db.add(order_obj)
        db.flush()

        # Deduct / reserve stock and record ledger entries
        for prod, qty, unit_price, line_total, variant_name in verified_items:
            db.add(
                OrderItem(
                    order_id=order_obj.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    sku=prod.sku,
                    variant_name=variant_name,
                    quantity=qty,
                    unit_price=unit_price,
                    cost_price=prod.cost_price,
                    line_total=line_total,
                    image=prod.main_image,
                )
            )
            prev_stock = prod.stock_quantity
            prod.stock_quantity = max(0, prev_stock - qty)
            _sync_warehouse_stock(db, prod.id, 1, -qty)
            db.add(
                InventoryMovement(
                    product_id=prod.id,
                    warehouse_id=1,
                    movement_type="order_deduction",
                    quantity_change=-qty,
                    previous_quantity=prev_stock,
                    new_quantity=prod.stock_quantity,
                    reason=f"Reserved & deducted for Order {order_num}",
                    reference=order_num,
                    performed_by="Storefront Checkout",
                )
            )

        db.add(
            PaymentTransaction(
                transaction_ref=pay_ref,
                order_id=order_obj.id,
                order_number=order_num,
                customer_name=f"{customer_name} ({body.get('customer_company') or 'Direct'})",
                gateway=payment_method,
                amount=total_amount,
                currency="ZMW",
                status="Verified" if payment_status == "Paid" else "Pending",
                payer_phone_or_account=customer_phone,
                verified_by="Automated Gateway Callback",
                created_at=now_iso,
            )
        )

        if payment_status == "Paid":
            db.add(
                Notification(
                    category="order",
                    severity="success",
                    title=f"New Order {order_num} (ZMW {total_amount:,.2f})",
                    message=f"{customer_name} placed and paid an order via {payment_method}.",
                    link="/admin?tab=orders",
                    is_read=False,
                )
            )

        db.commit()
        if order_obj.payment_status == "Paid" and attributed_campaign_id:
            mc_hit = db.query(MarketingCampaign).filter(MarketingCampaign.id == attributed_campaign_id).first()
            if mc_hit:
                mc_hit.conversions = (mc_hit.conversions or 0) + 1
                mc_hit.revenue_zmw = round(float(mc_hit.revenue_zmw or 0.0) + float(order_obj.total_amount or 0.0), 2)
                db.commit()
        db.refresh(order_obj)
        if order_obj.payment_status == "Paid":
            try:
                send_order_confirmation_email(db, order_obj)
                send_payment_receipt_email(db, order_obj)
            except Exception:
                pass
        serialized = serialize_order(order_obj)
        if order_obj.payment_status != "Paid":
            serialized["tracking_number"] = None
        if lipila_resp:
            serialized["lipila"] = lipila_resp
            cache.set(f"lipila_tx:{pay_ref}", lipila_resp, ttl=86400)
        return JSONResponse(serialized, status_code=201)
    finally:
        db.close()


VALID_ORDER_STATUSES = {
    "Pending Payment",
    "Payment Processing",
    "Confirmed",
    "Processing",
    "Packed",
    "Ready for Dispatch",
    "Shipped",
    "Delivered",
    "Cancelled",
    "Partially Refunded",
    "Refunded",
}
VALID_PAYMENT_STATUSES = {"Pending", "Paid", "Partially Refunded", "Refunded", "Failed"}


async def api_order_status_update(request: Request):
    oid = request.path_params["id"]
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        o = (
            db.query(Order).options(joinedload(Order.items)).filter(Order.id == int(oid)).first()
            if str(oid).isdigit()
            else db.query(Order).options(joinedload(Order.items)).filter(Order.order_number == oid).first()
        )
        if not o:
            return JSONResponse({"error": "Order not found"}, status_code=404)

        if request.method == "GET":
            return JSONResponse(serialize_order(o))

        body = await request.json()
        new_status = body.get("order_status")
        new_pay_status = body.get("payment_status")
        internal_notes = body.get("internal_notes")
        tracking = body.get("tracking_number")

        if new_status and new_status not in VALID_ORDER_STATUSES:
            return JSONResponse({"error": f"Invalid order_status '{new_status}'"}, status_code=400)
        if new_pay_status and new_pay_status not in VALID_PAYMENT_STATUSES:
            return JSONResponse({"error": f"Invalid payment_status '{new_pay_status}'"}, status_code=400)

        # Lock terminal Cancelled / Refunded orders against reopening
        if new_status and new_status != o.order_status:
            if o.order_status in ("Cancelled", "Refunded"):
                return JSONResponse(
                    {"error": f"Order {o.order_number} is {o.order_status} and cannot be reopened to '{new_status}'"},
                    status_code=409,
                )

        timeline = json.loads(o.timeline_json or "[]")
        if new_status and new_status != o.order_status:
            prev_status = o.order_status
            o.order_status = new_status
            # Auto-restock Product + WarehouseStock once when transitioning into Cancelled
            if new_status == "Cancelled" and prev_status not in ("Cancelled", "Refunded"):
                for item in o.items:
                    if item.product_id and (item.quantity or 0) > 0:
                        prod = db.query(Product).filter(Product.id == item.product_id).first()
                        if prod:
                            prev_q = prod.stock_quantity
                            prod.stock_quantity = prev_q + int(item.quantity)
                            _sync_warehouse_stock(db, prod.id, 1, int(item.quantity))
                            db.add(
                                InventoryMovement(
                                    product_id=prod.id,
                                    warehouse_id=1,
                                    movement_type="cancellation_restock",
                                    quantity_change=int(item.quantity),
                                    previous_quantity=prev_q,
                                    new_quantity=prod.stock_quantity,
                                    reason=f"Restocked from cancelled order {o.order_number}",
                                    reference=o.order_number,
                                    performed_by=user.full_name if user else "Order Manager",
                                )
                            )
            timeline.append({
                "status": new_status,
                "timestamp": utc_now_iso(),
                "actor": user.full_name if user else "Order Manager",
                "note": body.get("note") or f"Order status updated to {new_status}",
            })
        if new_pay_status and new_pay_status != o.payment_status:
            o.payment_status = new_pay_status
            tx = db.query(PaymentTransaction).filter(PaymentTransaction.order_id == o.id).first()
            if tx:
                tx.status = "Verified" if new_pay_status == "Paid" else new_pay_status
            timeline.append({
                "status": f"Payment {new_pay_status}",
                "timestamp": utc_now_iso(),
                "actor": user.full_name if user else "Order Manager",
                "note": f"Payment status manually updated to {new_pay_status}",
            })
            if new_pay_status == "Paid":
                if o.order_status == "Pending Payment":
                    o.order_status = "Confirmed"
                try:
                    send_payment_receipt_email(db, o, force=True)
                except Exception:
                    pass
        if internal_notes is not None:
            o.internal_notes = internal_notes
        if tracking is not None:
            o.tracking_number = tracking

        o.timeline_json = json.dumps(timeline)
        o.updated_at = utc_now_iso()
        record_audit(db, user, f"Updated Order ({o.order_status})", "Orders", o.order_number, f"Status: {o.order_status} | Pay: {o.payment_status}")
        db.commit()
        db.refresh(o)
        try:
            if new_pay_status == "Paid":
                send_payment_receipt_email(db, o)
            elif new_status and new_status in ("Confirmed", "Ready for Dispatch", "Shipped", "Delivered"):
                send_order_status_email(db, o, new_status)
        except Exception:
            pass
        return JSONResponse(serialize_order(o))
    finally:
        db.close()


async def api_payments_and_refunds(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            txs = db.query(PaymentTransaction).order_by(desc(PaymentTransaction.id)).all()
            refunds = db.query(RefundRecord).order_by(desc(RefundRecord.id)).all()
            return JSONResponse({
                "transactions": [
                    {
                        "id": t.id,
                        "transaction_ref": t.transaction_ref,
                        "order_id": t.order_id,
                        "order_number": t.order_number,
                        "customer_name": t.customer_name,
                        "gateway": t.gateway,
                        "amount": t.amount,
                        "currency": t.currency,
                        "status": t.status,
                        "payer_phone_or_account": t.payer_phone_or_account,
                        "verified_by": t.verified_by,
                        "created_at": t.created_at,
                    }
                    for t in txs
                ],
                "refunds": [
                    {
                        "id": r.id,
                        "refund_number": r.refund_number,
                        "order_id": r.order_id,
                        "order_number": r.order_number,
                        "customer_name": r.customer_name,
                        "amount": r.amount,
                        "reason": r.reason,
                        "status": r.status,
                        "restock_items": r.restock_items,
                        "processed_by": r.processed_by,
                        "created_at": r.created_at,
                    }
                    for r in refunds
                ],
            })

        # POST: Create Refund (strict financial validation + RBAC refund permission + WarehouseStock & PaymentTransaction sync)
        user, err = check_admin_access(request, db, ["refunds.manage", "finance.manage"])
        if err is not None:
            return err
        body = await request.json()
        order_id = int(body["order_id"])
        o = db.query(Order).options(joinedload(Order.items)).filter(Order.id == order_id).first()
        if not o:
            return JSONResponse({"error": "Order not found"}, status_code=404)

        if o.payment_status not in ("Paid", "Partially Refunded"):
            return JSONResponse(
                {"error": f"Order {o.order_number} cannot be refunded while payment status is '{o.payment_status}'"},
                status_code=409,
            )

        amount = float(body.get("amount") if body.get("amount") is not None else o.total_amount)
        if amount <= 0:
            return JSONResponse({"error": "Refund amount must be greater than 0"}, status_code=400)

        already_refunded = (
            db.query(func.coalesce(func.sum(RefundRecord.amount), 0.0))
            .filter(RefundRecord.order_id == o.id, RefundRecord.status.in_(["Approved", "Processed"]))
            .scalar()
            or 0.0
        )
        refundable_remaining = round(max(0.0, float(o.total_amount or 0.0) - float(already_refunded)), 2)
        if refundable_remaining <= 0:
            return JSONResponse(
                {"error": f"Order {o.order_number} has already been fully refunded"},
                status_code=409,
            )
        if amount > refundable_remaining + 0.01:
            return JSONResponse(
                {"error": f"Refund amount ZMW {amount:,.2f} exceeds remaining refundable balance ZMW {refundable_remaining:,.2f}"},
                status_code=400,
            )

        reason = (body.get("reason") or "Customer requested refund").strip()
        restock = bool(body.get("restock_items", True))

        # Prevent double-restocking if a previous refund already restocked this order
        already_restocked = (
            db.query(RefundRecord)
            .filter(RefundRecord.order_id == o.id, RefundRecord.restock_items == True)
            .count()
            > 0
        )
        do_restock = restock and not already_restocked

        max_ref_id = db.query(func.max(RefundRecord.id)).scalar() or 0
        ref_num = f"RFD-{datetime.now(timezone.utc).year}-{100 + max_ref_id + 1}"
        while db.query(RefundRecord).filter(RefundRecord.refund_number == ref_num).first():
            max_ref_id += 1
            ref_num = f"RFD-{datetime.now(timezone.utc).year}-{100 + max_ref_id + 1}"

        r = RefundRecord(
            refund_number=ref_num,
            order_id=o.id,
            order_number=o.order_number,
            customer_name=o.customer_name,
            amount=round(amount, 2),
            reason=reason,
            status="Processed",
            restock_items=do_restock,
            processed_by=user.full_name if user else "Accountant",
        )
        db.add(r)

        new_total_refunded = round(float(already_refunded) + amount, 2)
        is_full_refund = new_total_refunded >= float(o.total_amount or 0.0) - 0.01
        o.payment_status = "Refunded" if is_full_refund else "Partially Refunded"
        if is_full_refund:
            o.order_status = "Refunded"

        tx = db.query(PaymentTransaction).filter(PaymentTransaction.order_id == o.id).first()
        if tx:
            tx.status = o.payment_status

        tl = json.loads(o.timeline_json or "[]")
        tl.append({
            "status": f"Refund Processed ({ref_num})",
            "timestamp": utc_now_iso(),
            "actor": user.full_name if user else "Accountant",
            "note": f"Refunded ZMW {amount:,.2f} | {reason}" + (" (Inventory restocked)" if do_restock else ""),
        })
        o.timeline_json = json.dumps(tl)
        o.updated_at = utc_now_iso()

        if do_restock:
            for item in o.items:
                if item.product_id and (item.quantity or 0) > 0:
                    p = db.query(Product).filter(Product.id == item.product_id).first()
                    if p:
                        prev_q = p.stock_quantity
                        p.stock_quantity = prev_q + int(item.quantity)
                        _sync_warehouse_stock(db, p.id, 1, int(item.quantity))
                        db.add(
                            InventoryMovement(
                                product_id=p.id,
                                warehouse_id=1,
                                movement_type="return",
                                quantity_change=int(item.quantity),
                                previous_quantity=prev_q,
                                new_quantity=p.stock_quantity,
                                reason=f"Restocked from Refund {ref_num}",
                                reference=o.order_number,
                                performed_by=user.full_name if user else "Accountant",
                            )
                        )

        record_audit(db, user, "Processed Refund", "Refunds", ref_num, f"Refunded ZMW {amount:,.2f} on {o.order_number}")
        db.commit()
        return JSONResponse({"success": True, "refund_number": ref_num, "payment_status": o.payment_status}, status_code=201)
    finally:
        db.close()


# ==========================================================================
# 7. CUSTOMERS, MARKETING, SHIPPING, REVIEWS, STAFF & SETTINGS
# ==========================================================================
async def api_customers(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            segment = request.query_params.get("segment")
            q = (request.query_params.get("q") or "").strip().lower()
            custs = db.query(Customer).all()
            all_orders = db.query(Order).all()
            all_refunds = db.query(RefundRecord).filter(RefundRecord.status.in_(["Approved", "Processed"])).all()
            refunds_by_order = {}
            for r in all_refunds:
                refunds_by_order[r.order_id] = refunds_by_order.get(r.order_id, 0.0) + float(r.amount or 0.0)

            orders_by_cust = {}
            for o in all_orders:
                if o.customer_id:
                    orders_by_cust.setdefault(o.customer_id, []).append(o)

            out = []
            for c in custs:
                if segment and segment != "all" and (c.segment or "").lower() != segment.lower():
                    continue
                if q and q not in f"{c.full_name} {c.company_name} {c.email} {c.phone} {c.city}".lower():
                    continue
                c_orders = orders_by_cust.get(c.id, [])
                real_orders_count = len(c_orders)
                paid_orders = [
                    o for o in c_orders
                    if o.payment_status in ("Paid", "Partially Refunded", "Refunded")
                    and o.order_status != "Cancelled"
                ]
                real_spent = round(
                    sum(max(0.0, float(o.total_amount or 0.0) - refunds_by_order.get(o.id, 0.0)) for o in paid_orders),
                    2,
                )
                active_paid_cnt = sum(1 for o in paid_orders if o.payment_status in ("Paid", "Partially Refunded"))
                aov = round(real_spent / active_paid_cnt, 2) if active_paid_cnt > 0 else 0.0
                out.append({
                    "id": c.id,
                    "full_name": c.full_name,
                    "company_name": c.company_name,
                    "email": c.email,
                    "phone": c.phone,
                    "city": c.city,
                    "province": c.province,
                    "address": c.address,
                    "tpin": c.tpin,
                    "customer_group": c.customer_group,
                    "segment": c.segment,
                    "total_spent": real_spent,
                    "orders_count": real_orders_count,
                    "average_order_value": aov,
                    "notes": c.notes,
                    "status": c.status,
                    "created_at": c.created_at,
                })
            out.sort(key=lambda x: (-x["total_spent"], -x["orders_count"]))
            return JSONResponse({"items": out, "total": len(out)})

        body = await request.json()
        user = get_current_user(request, db)
        full_name = (body.get("full_name") or "").strip()
        email = (body.get("email") or "").strip().lower()
        phone = (body.get("phone") or "").strip()
        if not full_name:
            return JSONResponse({"error": "Customer full name is required"}, status_code=400)
        if not email or "@" not in email:
            return JSONResponse({"error": "Valid customer email is required"}, status_code=400)
        if db.query(Customer).filter(func.lower(Customer.email) == email).first():
            return JSONResponse({"error": f"A customer account with email '{email}' already exists"}, status_code=409)

        c = Customer(
            full_name=full_name,
            company_name=body.get("company_name") or "",
            email=email,
            phone=phone,
            city=body.get("city") or "Lusaka",
            province=body.get("province") or "Lusaka Province",
            address=body.get("address") or "",
            tpin=body.get("tpin") or "",
            customer_group=body.get("customer_group") or "Corporate",
            segment=body.get("segment") or "New",
            notes=body.get("notes") or "",
        )
        db.add(c)
        record_audit(db, user, "Created Customer", "Customers", c.email, f"Added {c.full_name} ({c.company_name})")
        db.commit()
        db.refresh(c)
        return JSONResponse({"id": c.id, "full_name": c.full_name, "email": c.email}, status_code=201)
    finally:
        db.close()


async def api_marketing_hub(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            campaigns = db.query(MarketingCampaign).order_by(desc(MarketingCampaign.id)).all()
            promotions = db.query(PromotionRule).order_by(desc(PromotionRule.id)).all()
            all_prod_names = {p.id: p.name for p in db.query(Product.id, Product.name).all()}
            coupons = db.query(Coupon).order_by(desc(Coupon.id)).all()
            subscribers = db.query(NewsletterSubscriber).order_by(desc(NewsletterSubscriber.id)).all()
            abandoned = db.query(AbandonedCart).order_by(desc(AbandonedCart.id)).all()
            return JSONResponse({
                "campaigns": [
                    {
                        "id": c.id,
                        "name": c.name,
                        "description": c.description,
                        "image": c.image,
                        "target_categories": c.target_categories,
                        "discount_summary": c.discount_summary,
                        "start_date": c.start_date,
                        "end_date": c.end_date,
                        "status": c.status,
                        "budget_zmw": c.budget_zmw,
                        "impressions": c.impressions,
                        "clicks": c.clicks,
                        "conversions": c.conversions,
                        "revenue_zmw": c.revenue_zmw,
                    }
                    for c in campaigns
                ],
                "promotions": [
                    {
                        "id": p.id,
                        "name": p.name,
                        "description": p.description,
                        "promo_type": p.promo_type,
                        "discount_value": p.discount_value,
                        "min_purchase_zmw": p.min_purchase_zmw,
                        "max_discount_zmw": p.max_discount_zmw,
                        "eligible_category": p.eligible_category,
                        "eligible_product_ids": (
                            json.loads(getattr(p, "eligible_product_ids", "[]") or "[]")
                            if (getattr(p, "eligible_product_ids", "") or "").startswith("[")
                            else []
                        ),
                        "eligible_product_names": [
                            all_prod_names[int(pid)]
                            for pid in (
                                json.loads(getattr(p, "eligible_product_ids", "[]") or "[]")
                                if (getattr(p, "eligible_product_ids", "") or "").startswith("[")
                                else []
                            )
                            if str(pid).isdigit() and int(pid) in all_prod_names
                        ],
                        "stackable": p.stackable,
                        "usage_limit": p.usage_limit,
                        "used_count": p.used_count,
                        "start_date": p.start_date,
                        "end_date": p.end_date,
                        "status": p.status,
                    }
                    for p in promotions
                ],
                "coupons": [
                    {
                        "id": cp.id,
                        "code": cp.code,
                        "description": cp.description,
                        "discount_type": cp.discount_type,
                        "discount_value": cp.discount_value,
                        "min_order_zmw": cp.min_order_zmw,
                        "max_discount_zmw": cp.max_discount_zmw,
                        "usage_limit": cp.usage_limit,
                        "per_customer_limit": cp.per_customer_limit,
                        "used_count": cp.used_count,
                        "total_discount_given_zmw": cp.total_discount_given_zmw,
                        "start_date": cp.start_date,
                        "expiry_date": cp.expiry_date,
                        "is_active": cp.is_active,
                    }
                    for cp in coupons
                ],
                "subscribers": [
                    {
                        "id": s.id,
                        "email": s.email,
                        "full_name": s.full_name,
                        "company": s.company,
                        "sector": s.sector,
                        "status": s.status,
                        "subscribed_at": s.subscribed_at,
                    }
                    for s in subscribers
                ],
                "abandoned_carts": [
                    {
                        "id": a.id,
                        "customer_name": a.customer_name,
                        "customer_email": a.customer_email,
                        "customer_phone": a.customer_phone,
                        "items_summary": a.items_summary,
                        "cart_total_zmw": a.cart_total_zmw,
                        "recovery_status": a.recovery_status,
                        "last_active_at": a.last_active_at,
                    }
                    for a in abandoned
                ],
            })

        body = await request.json()
        user = get_current_user(request, db)
        kind = body.get("kind")
        if kind == "coupon":
            code = (body.get("code") or "").strip().upper()
            if not code:
                return JSONResponse({"error": "Coupon code is required"}, status_code=400)
            if db.query(Coupon).filter(func.upper(Coupon.code) == code).first():
                return JSONResponse({"error": f"Coupon code '{code}' already exists"}, status_code=409)
            dtype = body.get("discount_type") or "percentage"
            dval = float(body.get("discount_value") if body.get("discount_value") is not None else 10.0)
            if dtype != "free_shipping" and (dval <= 0 or (dtype == "percentage" and dval > 100)):
                return JSONResponse({"error": "Discount value must be > 0 (and <= 100 for percentage)"}, status_code=400)
            cp = Coupon(
                code=code,
                description=body.get("description") or "",
                discount_type=dtype,
                discount_value=dval,
                min_order_zmw=max(0.0, float(body.get("min_order_zmw") or 0.0)),
                max_discount_zmw=float(body["max_discount_zmw"]) if body.get("max_discount_zmw") else None,
                usage_limit=max(1, int(body.get("usage_limit") or 100)),
                start_date=body.get("start_date") or "2026-11-26",
                expiry_date=body.get("expiry_date") or "2027-06-30",
                is_active=bool(body.get("is_active", True)),
            )
            db.add(cp)
            record_audit(db, user, "Created Coupon", "Coupons", code, f"{cp.discount_type}: {cp.discount_value}")
            db.commit()
            return JSONResponse({"success": True, "id": cp.id, "code": code}, status_code=201)
        elif kind == "promotion":
            name = (body.get("name") or "").strip()
            if not name:
                return JSONResponse({"error": "Promotion name is required"}, status_code=400)
            ptype = body.get("promo_type") or "percentage"
            dval = float(body.get("discount_value") if body.get("discount_value") is not None else 10.0)
            if dval <= 0 or (ptype == "percentage" and dval > 100):
                return JSONResponse({"error": "Promotion discount must be > 0 (and <= 100% for percentage)"}, status_code=400)
            min_p = float(body.get("min_purchase_zmw") or 0.0)
            if min_p < 0:
                return JSONResponse({"error": "Minimum purchase cannot be negative"}, status_code=400)
            raw_pids = body.get("eligible_product_ids") or []
            clean_pids = [int(x) for x in raw_pids if str(x).isdigit()] if isinstance(raw_pids, list) else []
            pr = PromotionRule(
                name=name,
                description=body.get("description") or "",
                promo_type=ptype,
                discount_value=dval,
                min_purchase_zmw=min_p,
                eligible_category=body.get("eligible_category") or ("Selected Products" if clean_pids else "All"),
                eligible_product_ids=json.dumps(clean_pids),
                start_date=body.get("start_date") or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                end_date=body.get("end_date") or "2027-03-31",
                status=body.get("status") or "Active",
            )
            db.add(pr)
            record_audit(db, user, "Created Promotion Rule", "Promotions", pr.name, f"{pr.promo_type}: {pr.discount_value}")
            db.commit()
            return JSONResponse({"success": True, "id": pr.id}, status_code=201)
        elif kind == "campaign":
            name = (body.get("name") or "").strip()
            if not name:
                return JSONResponse({"error": "Campaign name is required"}, status_code=400)
            budget = float(body.get("budget_zmw") if body.get("budget_zmw") is not None else 20000.0)
            if budget < 0:
                return JSONResponse({"error": "Campaign budget cannot be negative"}, status_code=400)
            sdate = body.get("start_date") or "2026-11-26"
            edate = body.get("end_date") or "2027-03-31"
            if edate < sdate:
                return JSONResponse({"error": "Campaign end_date cannot be earlier than start_date"}, status_code=400)
            mc = MarketingCampaign(
                name=name,
                description=body.get("description") or "",
                target_categories=body.get("target_categories") or "All Categories",
                discount_summary=body.get("discount_summary") or "",
                start_date=sdate,
                end_date=edate,
                budget_zmw=budget,
                status=body.get("status") or "Active",
            )
            db.add(mc)
            record_audit(db, user, "Created Campaign", "Campaigns", mc.name, f"Budget ZMW {mc.budget_zmw}")
            db.commit()
            return JSONResponse({"success": True, "id": mc.id}, status_code=201)

        elif kind == "subscriber":
            email = (body.get("email") or "").strip().lower()
            if not email or "@" not in email or "." not in email.split("@")[-1]:
                return JSONResponse({"error": "Valid subscriber email address is required"}, status_code=400)
            if db.query(NewsletterSubscriber).filter(func.lower(NewsletterSubscriber.email) == email).first():
                return JSONResponse({"error": f"Subscriber '{email}' is already subscribed"}, status_code=409)
            sub = NewsletterSubscriber(
                email=email,
                full_name=body.get("full_name") or "",
                company=body.get("company") or "",
                sector=body.get("sector") or "Industrial",
                status=body.get("status") or "Subscribed",
            )
            db.add(sub)
            record_audit(db, user, "Added Newsletter Subscriber", "Newsletter", sub.email, sub.company)
            db.commit()
            return JSONResponse({"success": True, "id": sub.id}, status_code=201)

        return JSONResponse({"error": "Invalid marketing kind"}, status_code=400)
    finally:
        db.close()


async def api_marketing_mutate(request: Request):
    """PUT/DELETE /api/v1/marketing/{kind}/{id} for promotions, coupons, campaigns, subscribers, abandoned-carts."""
    kind = (request.path_params.get("kind") or "").strip().lower()
    item_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        model_map = {
            "promotion": PromotionRule,
            "coupon": Coupon,
            "campaign": MarketingCampaign,
            "subscriber": NewsletterSubscriber,
            "abandoned-cart": AbandonedCart,
        }
        model = model_map.get(kind)
        if not model:
            return JSONResponse({"error": "Unsupported marketing entity"}, status_code=400)
        obj = db.query(model).filter(model.id == item_id).first()
        if not obj:
            return JSONResponse({"error": f"{kind.title()} not found"}, status_code=404)

        if request.method == "DELETE":
            ref = getattr(obj, "code", None) or getattr(obj, "name", None) or getattr(obj, "email", None) or str(obj.id)
            db.delete(obj)
            record_audit(db, user, f"Deleted {kind.title()}", "Marketing", str(ref), f"Removed {kind} #{item_id}")
            db.commit()
            return JSONResponse({"success": True, "deleted_id": item_id})

        body = await request.json()
        if kind == "promotion":
            if body.get("name"):
                obj.name = body["name"].strip()
            if "description" in body:
                obj.description = body["description"]
            if body.get("promo_type"):
                obj.promo_type = body["promo_type"]
            if body.get("discount_value") is not None:
                obj.discount_value = float(body["discount_value"])
            if body.get("min_purchase_zmw") is not None:
                obj.min_purchase_zmw = float(body["min_purchase_zmw"])
            if "eligible_category" in body:
                obj.eligible_category = body["eligible_category"]
            if "eligible_product_ids" in body and isinstance(body["eligible_product_ids"], list):
                clean_pids = [int(x) for x in body["eligible_product_ids"] if str(x).isdigit()]
                obj.eligible_product_ids = json.dumps(clean_pids)
                if clean_pids and (not obj.eligible_category or obj.eligible_category == "All"):
                    obj.eligible_category = "Selected Products"
            if "start_date" in body:
                obj.start_date = body["start_date"] or ""
            if "end_date" in body:
                obj.end_date = body["end_date"] or ""
            if "status" in body:
                obj.status = body["status"]
        elif kind == "coupon":
            if body.get("code"):
                obj.code = body["code"].strip().upper()
            if "description" in body:
                obj.description = body["description"]
            if body.get("discount_type"):
                obj.discount_type = body["discount_type"]
            if body.get("discount_value") is not None:
                obj.discount_value = float(body["discount_value"])
            if body.get("min_order_zmw") is not None:
                obj.min_order_zmw = float(body["min_order_zmw"])
            if body.get("usage_limit") is not None:
                obj.usage_limit = max(1, int(body["usage_limit"]))
            if "start_date" in body:
                obj.start_date = body["start_date"] or ""
            if "expiry_date" in body:
                obj.expiry_date = body["expiry_date"] or ""
            if "is_active" in body:
                obj.is_active = bool(body["is_active"])
        elif kind == "campaign":
            if body.get("name"):
                obj.name = body["name"].strip()
            if "description" in body:
                obj.description = body["description"]
            if "target_categories" in body:
                obj.target_categories = body["target_categories"]
            if "discount_summary" in body:
                obj.discount_summary = body["discount_summary"]
            if body.get("budget_zmw") is not None:
                obj.budget_zmw = float(body["budget_zmw"])
            if "start_date" in body:
                obj.start_date = body["start_date"] or ""
            if "end_date" in body:
                obj.end_date = body["end_date"] or ""
            if "status" in body:
                obj.status = body["status"]
        elif kind == "subscriber":
            if body.get("full_name") is not None:
                obj.full_name = body["full_name"]
            if body.get("email"):
                obj.email = body["email"].strip().lower()
            if body.get("company") is not None:
                obj.company = body["company"]
            if body.get("sector") is not None:
                obj.sector = body["sector"]
            if body.get("status"):
                obj.status = body["status"]
        elif kind == "abandoned-cart":
            if body.get("recovery_status"):
                valid_ac = {"Abandoned", "Reminder Sent", "Email Sent", "Recovered"}
                if body["recovery_status"] not in valid_ac:
                    return JSONResponse({"error": f"Invalid recovery_status '{body['recovery_status']}'"}, status_code=400)
                obj.recovery_status = body["recovery_status"]

        record_audit(db, user, f"Updated {kind.title()}", "Marketing", str(item_id), f"Updated {kind} #{item_id}")
        db.commit()
        return JSONResponse({"success": True, "id": obj.id})
    finally:
        db.close()


async def api_shipping_zones(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            is_public = request.url.path.startswith("/api/v1/public/")
            q_z = db.query(ShippingZone)
            if is_public:
                q_z = q_z.filter(ShippingZone.is_active == True)
            zones = q_z.order_by(ShippingZone.id).all()
            return JSONResponse([
                {
                    "id": z.id,
                    "zone_name": z.zone_name,
                    "provinces_covered": z.provinces_covered,
                    "method_name": z.method_name,
                    "flat_rate_zmw": z.flat_rate_zmw,
                    "rate_per_kg_zmw": z.rate_per_kg_zmw,
                    "free_shipping_threshold_zmw": z.free_shipping_threshold_zmw,
                    "estimated_days": z.estimated_days,
                    "pickup_available": z.pickup_available,
                    "pickup_address": z.pickup_address,
                    "is_active": z.is_active,
                }
                for z in zones
            ])
        body = await request.json()
        user = get_current_user(request, db)
        zname = (body.get("zone_name") or "").strip()
        if not zname:
            return JSONResponse({"error": "Shipping zone name is required"}, status_code=400)
        flat_rate = float(body["flat_rate_zmw"]) if body.get("flat_rate_zmw") is not None else 500.0
        if flat_rate < 0:
            return JSONResponse({"error": "Flat shipping rate cannot be negative"}, status_code=400)
        thresh = float(body["free_shipping_threshold_zmw"]) if body.get("free_shipping_threshold_zmw") not in (None, "") else None
        if thresh is not None and thresh < 0:
            return JSONResponse({"error": "Free shipping threshold cannot be negative"}, status_code=400)
        z = ShippingZone(
            zone_name=zname,
            provinces_covered=body.get("provinces_covered") or "Zambia",
            method_name=body.get("method_name") or "Standard Freight",
            flat_rate_zmw=flat_rate,
            rate_per_kg_zmw=max(0.0, float(body.get("rate_per_kg_zmw") or 3.0)),
            free_shipping_threshold_zmw=thresh,
            estimated_days=body.get("estimated_days") or "2–3 Business Days",
            pickup_available=bool(body.get("pickup_available", True)),
            pickup_address=body.get("pickup_address") or "",
        )
        db.add(z)
        record_audit(db, user, "Added Shipping Zone", "Shipping", z.zone_name, f"Rate ZMW {z.flat_rate_zmw}")
        db.commit()
        return JSONResponse({"id": z.id, "zone_name": z.zone_name}, status_code=201)
    finally:
        db.close()


async def api_shipping_zone_mutate(request: Request):
    zone_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        z = db.query(ShippingZone).filter(ShippingZone.id == zone_id).first()
        if not z:
            return JSONResponse({"error": "Shipping zone not found"}, status_code=404)
        if request.method == "DELETE":
            name = z.zone_name
            db.delete(z)
            record_audit(db, user, "Deleted Shipping Zone", "Shipping", name, f"Removed zone #{zone_id}")
            db.commit()
            return JSONResponse({"success": True, "deleted_id": zone_id})
        body = await request.json()
        if "zone_name" in body and body["zone_name"] is not None:
            zn = body["zone_name"].strip()
            if not zn:
                return JSONResponse({"error": "Shipping zone name cannot be empty"}, status_code=400)
            z.zone_name = zn
        if "provinces_covered" in body:
            z.provinces_covered = body["provinces_covered"]
        if "method_name" in body:
            z.method_name = body["method_name"]
        if "flat_rate_zmw" in body and body["flat_rate_zmw"] is not None:
            fr = float(body["flat_rate_zmw"])
            if fr < 0:
                return JSONResponse({"error": "Flat shipping rate cannot be negative"}, status_code=400)
            z.flat_rate_zmw = fr
        if "free_shipping_threshold_zmw" in body:
            th = float(body["free_shipping_threshold_zmw"]) if body["free_shipping_threshold_zmw"] not in (None, "") else None
            if th is not None and th < 0:
                return JSONResponse({"error": "Free shipping threshold cannot be negative"}, status_code=400)
            z.free_shipping_threshold_zmw = th
        if "estimated_days" in body:
            z.estimated_days = body["estimated_days"]
        if "pickup_available" in body:
            z.pickup_available = bool(body["pickup_available"])
        if "pickup_address" in body:
            z.pickup_address = body["pickup_address"]
        record_audit(db, user, "Updated Shipping Zone", "Shipping", z.zone_name, f"Rate ZMW {z.flat_rate_zmw}")
        db.commit()
        return JSONResponse({"success": True, "id": z.id, "zone_name": z.zone_name})
    finally:
        db.close()


async def api_customer_mutate(request: Request):
    cust_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        c = db.query(Customer).filter(Customer.id == cust_id).first()
        if not c:
            return JSONResponse({"error": "Customer not found"}, status_code=404)
        if request.method == "DELETE":
            linked_orders = db.query(Order).filter(Order.customer_id == cust_id).count()
            if linked_orders > 0:
                return JSONResponse(
                    {"error": f"Cannot delete customer '{c.company_name or c.full_name}' with {linked_orders} existing order(s)."},
                    status_code=409,
                )
            name = c.company_name or c.full_name
            db.delete(c)
            record_audit(db, user, "Deleted Customer", "Customers", name, f"Removed customer #{cust_id}")
            db.commit()
            return JSONResponse({"success": True, "deleted_id": cust_id})
        body = await request.json()
        if "full_name" in body and body["full_name"] is not None:
            fn = body["full_name"].strip()
            if not fn:
                return JSONResponse({"error": "Customer full name cannot be empty"}, status_code=400)
            c.full_name = fn
        if "company_name" in body:
            c.company_name = body["company_name"]
        if "email" in body and body["email"] is not None:
            em = body["email"].strip().lower()
            if not em or "@" not in em:
                return JSONResponse({"error": "Valid customer email is required"}, status_code=400)
            dup = db.query(Customer).filter(func.lower(Customer.email) == em, Customer.id != cust_id).first()
            if dup:
                return JSONResponse({"error": f"Email '{em}' is already assigned to another customer"}, status_code=409)
            c.email = em
        if "phone" in body:
            c.phone = body["phone"]
        if "city" in body:
            c.city = body["city"]
        if "tpin" in body:
            c.tpin = body["tpin"]
        if "customer_group" in body:
            c.customer_group = body["customer_group"]
        if "segment" in body:
            c.segment = body["segment"]
        record_audit(db, user, "Updated Customer", "Customers", c.company_name or c.full_name, f"Updated customer #{cust_id}")
        db.commit()
        return JSONResponse({"success": True, "id": c.id, "full_name": c.full_name})
    finally:
        db.close()


async def api_review_delete(request: Request):
    review_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        r = db.query(ProductReview).filter(ProductReview.id == review_id).first()
        if not r:
            return JSONResponse({"error": "Review not found"}, status_code=404)
        title = r.title
        db.delete(r)
        record_audit(db, user, "Deleted Review", "Reviews", f"REV-{review_id}", title)
        db.commit()
        return JSONResponse({"success": True, "deleted_id": review_id})
    finally:
        db.close()


async def api_staff_mutate(request: Request):
    staff_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        admin_user, err = check_admin_access(request, db, ["staff.manage"])
        if err is not None:
            return err
        admin_is_super = bool(admin_user and admin_user.role and "*" in json.loads(admin_user.role.permissions_json or "[]"))
        u = db.query(User).filter(User.id == staff_id).first()
        if not u:
            return JSONResponse({"error": "Staff account not found"}, status_code=404)
        target_is_super = bool(u.role and "*" in json.loads(u.role.permissions_json or "[]"))
        if target_is_super and not admin_is_super:
            return JSONResponse({"error": "Only a Super Administrator can modify another Super Administrator"}, status_code=403)
        if request.method == "DELETE":
            if admin_user and u.id == admin_user.id:
                return JSONResponse({"error": "Cannot delete your own active admin account"}, status_code=400)
            email = u.email
            db.delete(u)
            record_audit(db, admin_user, "Deleted Staff Account", "Staff", email, f"Removed staff #{staff_id}")
            db.commit()
            return JSONResponse({"success": True, "deleted_id": staff_id})
        body = await request.json()
        if body.get("role_id") is not None:
            new_role_id = int(body["role_id"])
            if admin_user and u.id == admin_user.id and new_role_id != u.role_id:
                return JSONResponse({"error": "You cannot change your own staff role"}, status_code=403)
            new_role = db.query(Role).filter(Role.id == new_role_id).first()
            if not new_role:
                return JSONResponse({"error": "Target role not found"}, status_code=404)
            if "*" in json.loads(new_role.permissions_json or "[]") and not admin_is_super:
                return JSONResponse({"error": "Only a Super Administrator can assign the Super Administrator role"}, status_code=403)
            u.role_id = new_role_id
        if body.get("full_name"):
            u.full_name = body["full_name"].strip()
        if body.get("email"):
            u.email = body["email"].strip().lower()
        if "phone" in body:
            u.phone = body["phone"]
        if "branch" in body:
            u.branch = body["branch"]
        if body.get("password"):
            u.password_hash = hash_password(body["password"])
            cache.set(f"pw_changed:{u.id}", int(time.time()), ttl=86400 * 30)
        record_audit(db, admin_user, "Updated Staff Account", "Staff", u.email, f"Branch: {u.branch}")
        db.commit()
        return JSONResponse({"success": True, "id": u.id, "full_name": u.full_name})
    finally:
        db.close()


async def api_reviews(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            reviews = db.query(ProductReview).order_by(desc(ProductReview.id)).all()
            return JSONResponse([
                {
                    "id": r.id,
                    "product_id": r.product_id,
                    "product_name": r.product_name,
                    "customer_name": r.customer_name,
                    "customer_company": r.customer_company,
                    "rating": r.rating,
                    "title": r.title,
                    "comment": r.comment,
                    "verified_purchase": r.verified_purchase,
                    "status": r.status,
                    "admin_reply": r.admin_reply,
                    "created_at": r.created_at,
                }
                for r in reviews
            ])
        body = await request.json()
        user = get_current_user(request, db)
        if body.get("review_id"):
            r = db.query(ProductReview).filter(ProductReview.id == int(body["review_id"])).first()
            if r:
                if "status" in body:
                    if body["status"] not in ("Pending", "Approved", "Rejected"):
                        return JSONResponse({"error": f"Invalid review status '{body['status']}'"}, status_code=400)
                    r.status = body["status"]
                if "admin_reply" in body:
                    r.admin_reply = body["admin_reply"]
                record_audit(db, user, f"Moderated Review ({r.status})", "Reviews", f"REV-{r.id}", r.title)
                db.commit()
                return JSONResponse({"success": True, "id": r.id, "status": r.status, "admin_reply": r.admin_reply})
        return JSONResponse({"error": "Review not found"}, status_code=404)
    finally:
        db.close()


async def api_public_reviews(request: Request):
    """Public storefront reviews: GET approved reviews, POST new pending customer review."""
    db = SessionLocal()
    try:
        if request.method == "GET":
            pid = request.query_params.get("product_id")
            q = db.query(ProductReview).filter(ProductReview.status == "Approved")
            if pid and pid.isdigit():
                q = q.filter(ProductReview.product_id == int(pid))
            reviews = q.order_by(desc(ProductReview.id)).all()
            return JSONResponse([
                {
                    "id": r.id,
                    "product_id": r.product_id,
                    "product_name": r.product_name,
                    "customer_name": r.customer_name,
                    "customer_company": r.customer_company,
                    "rating": r.rating,
                    "title": r.title,
                    "comment": r.comment,
                    "verified_purchase": r.verified_purchase,
                    "admin_reply": r.admin_reply,
                    "created_at": r.created_at,
                }
                for r in reviews
            ])
        body = await request.json()
        cname = (body.get("customer_name") or "").strip()
        comment = (body.get("comment") or "").strip()
        rating = int(body.get("rating") or 5)
        if not cname or not comment:
            return JSONResponse({"error": "Customer name and review comment are required"}, status_code=400)
        if rating < 1 or rating > 5:
            return JSONResponse({"error": "Rating must be between 1 and 5"}, status_code=400)
        pid = int(body.get("product_id") or 1)
        prod = db.query(Product).filter(Product.id == pid).first()
        r = ProductReview(
            product_id=prod.id if prod else 1,
            product_name=prod.name if prod else (body.get("product_name") or "Weighing Equipment"),
            customer_name=cname,
            customer_company=body.get("customer_company") or "",
            rating=rating,
            title=(body.get("title") or comment[:60]).strip(),
            comment=comment,
            verified_purchase=False,
            status="Pending",
            admin_reply="",
        )
        db.add(r)
        db.add(
            Notification(
                category="review",
                severity="info",
                title=f"New {rating}★ Review — {r.product_name}",
                message=f"{cname} submitted a customer review awaiting moderation.",
                link="/admin?tab=reviews",
                is_read=False,
            )
        )
        db.commit()
        db.refresh(r)
        return JSONResponse({"success": True, "id": r.id, "status": r.status}, status_code=201)
    finally:
        db.close()


async def api_public_newsletter(request: Request):
    """Public storefront newsletter signup (idempotent upsert)."""
    body = await request.json()
    email = (body.get("email") or "").strip().lower()
    if not email or "@" not in email or "." not in email.split("@")[-1]:
        return JSONResponse({"error": "Please enter a valid email address"}, status_code=400)
    db = SessionLocal()
    try:
        existing = db.query(NewsletterSubscriber).filter(func.lower(NewsletterSubscriber.email) == email).first()
        if existing:
            existing.status = "Subscribed"
            db.commit()
            return JSONResponse({"success": True, "id": existing.id, "already_subscribed": True})
        sub = NewsletterSubscriber(
            email=email,
            full_name=(body.get("full_name") or "").strip(),
            company=(body.get("company") or "").strip(),
            sector=(body.get("sector") or "Industrial").strip(),
            status="Subscribed",
        )
        db.add(sub)
        db.commit()
        db.refresh(sub)
        return JSONResponse({"success": True, "id": sub.id}, status_code=201)
    finally:
        db.close()


async def api_public_inquiries(request: Request):
    """Public storefront Quote & Contact inquiry submission -> creates Admin Notification + upserts Customer lead."""
    body = await request.json()
    kind = (body.get("type") or "quote").strip().lower()
    name = (body.get("name") or "").strip()
    company = (body.get("company") or "").strip()
    email = (body.get("email") or "").strip().lower()
    phone = (body.get("phone") or "").strip()
    subject = (body.get("subject") or "Weighing Equipment Inquiry").strip()
    message = (body.get("message") or "").strip()

    if not name or (not email and not phone):
        return JSONResponse({"error": "Name and email or phone number are required"}, status_code=400)

    db = SessionLocal()
    try:
        ref = f"INQ-{datetime.now(timezone.utc).year}-{uuid.uuid4().hex[:5].upper()}"
        label = "Quote Request" if kind == "quote" else "Contact Inquiry"
        notif = Notification(
            category="Sales Inquiry",
            severity="info",
            title=f"New {label} ({ref}): {subject}",
            message=f"From: {name} ({company or 'Individual'}) | Contact: {phone or email} | Details: {message or subject}",
            link="customers",
            is_read=False,
            created_at=utc_now_iso(),
        )
        db.add(notif)

        if email and "@" in email:
            cust = db.query(Customer).filter(func.lower(Customer.email) == email).first()
            if not cust:
                db.add(
                    Customer(
                        full_name=name,
                        company_name=company,
                        email=email,
                        phone=phone or "+260 972 483 006",
                        city="Lusaka",
                        province="Lusaka Province",
                        customer_group="Corporate" if company else "Retail",
                        segment="New",
                        notes=f"[{ref}] {subject}: {message}"[:500],
                        created_at=utc_now_iso(),
                    )
                )
        db.commit()
        return JSONResponse({"success": True, "reference": ref, "type": kind}, status_code=201)
    finally:
        db.close()


async def api_marketing_broadcast(request: Request):
    """Sends or queues a corporate newsletter broadcast to active subscribers (uses SMTP if configured)."""
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db, ["marketing.manage", "promotions.manage", "banners.manage"])
        if err is not None:
            return err
        body = await request.json()
        subject = (body.get("subject") or "").strip()
        message = (body.get("message") or "").strip()
        if not subject or not message:
            return JSONResponse({"error": "Broadcast subject and message body are required"}, status_code=400)

        subs = db.query(NewsletterSubscriber).filter(NewsletterSubscriber.status == "Subscribed").all()
        emails = [s.email for s in subs if s.email]

        from html import escape as _html_escape
        from services.email_service import _wrap_branded_email
        body_html = f"""
        <h2 style="margin:0 0 10px;font-size:18px;">{_html_escape(subject)}</h2>
        <div style="font-size:14px;line-height:1.65;color:#334155;white-space:pre-line;">{_html_escape(message)}</div>
        <div style="margin-top:20px;">
          <a href="https://globalweighingzm.com/shop" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700;font-size:13px;">Browse Online Store</a>
        </div>
        """
        wrapped_html = _wrap_branded_email(subject, "Corporate Newsletter & Offer Update", body_html)

        smtp_cfg = get_smtp_config(db)
        mode = "smtp_live" if smtp_cfg["configured"] else "queued_no_smtp"
        sent_count = 0
        for addr in emails:
            res = send_email(
                db,
                to_email=addr,
                subject=subject,
                html_body=wrapped_html,
                text_body=message,
                category="newsletter_broadcast",
                reference=subject[:80],
            )
            if res.get("sent"):
                sent_count += 1
        if not emails:
            sent_count = 0
        elif not smtp_cfg["configured"]:
            sent_count = len(emails)

        db.add(
            Notification(
                category="Marketing Broadcast",
                severity="info",
                title=f"Newsletter Broadcast: {subject}",
                message=f"Dispatched to {sent_count} active subscriber(s) ({mode}).",
                link="newsletter",
                is_read=False,
                created_at=utc_now_iso(),
            )
        )
        record_audit(
            db,
            user,
            "Sent Newsletter Broadcast",
            "Marketing / Newsletter",
            f"BC-{len(emails)}",
            f"Subject: {subject} | Recipients: {sent_count} | Mode: {mode}",
        )
        db.commit()
        return JSONResponse({
            "success": True,
            "subject": subject,
            "recipients_count": sent_count,
            "mode": mode,
        })
    finally:
        db.close()


async def api_public_abandoned_carts(request: Request):
    """Public storefront abandoned cart capture (upsert by email/phone)."""
    body = await request.json()
    email = (body.get("customer_email") or "").strip().lower()
    phone = (body.get("customer_phone") or "").strip()
    if not email and not phone:
        return JSONResponse({"error": "Customer email or phone is required"}, status_code=400)
    db = SessionLocal()
    try:
        existing = None
        if email:
            existing = db.query(AbandonedCart).filter(func.lower(AbandonedCart.customer_email) == email, AbandonedCart.recovery_status != "Recovered").first()
        elif phone:
            existing = db.query(AbandonedCart).filter(AbandonedCart.customer_phone == phone, AbandonedCart.recovery_status != "Recovered").first()
        if existing:
            existing.customer_name = body.get("customer_name") or existing.customer_name
            existing.items_summary = body.get("items_summary") or existing.items_summary
            existing.cart_total_zmw = float(body.get("cart_total_zmw") or existing.cart_total_zmw or 0.0)
            existing.last_active_at = utc_now_iso()
            db.commit()
            return JSONResponse({"success": True, "id": existing.id})
        ac = AbandonedCart(
            customer_name=(body.get("customer_name") or "Storefront Visitor").strip(),
            customer_email=email,
            customer_phone=phone,
            items_summary=body.get("items_summary") or "Weighing Equipment",
            cart_total_zmw=max(0.0, float(body.get("cart_total_zmw") or 0.0)),
            recovery_status="Abandoned",
            last_active_at=utc_now_iso(),
        )
        db.add(ac)
        db.commit()
        db.refresh(ac)
        return JSONResponse({"success": True, "id": ac.id}, status_code=201)
    finally:
        db.close()


async def api_staff_and_roles(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            users = db.query(User).order_by(User.id).all()
            roles = db.query(Role).order_by(Role.id).all()
            logs = db.query(AuditLog).order_by(desc(AuditLog.id)).limit(150).all()
            return JSONResponse({
                "staff": [
                    {
                        "id": u.id,
                        "full_name": u.full_name,
                        "email": u.email,
                        "phone": u.phone,
                        "branch": u.branch,
                        "role_id": u.role_id,
                        "role_name": u.role.name if u.role else "",
                        "role_slug": u.role.slug if u.role else "",
                        "is_active": u.is_active,
                        "last_login_at": u.last_login_at,
                        "created_at": u.created_at,
                    }
                    for u in users
                ],
                "roles": [
                    {
                        "id": r.id,
                        "name": r.name,
                        "slug": r.slug,
                        "description": r.description,
                        "permissions": json.loads(r.permissions_json or "[]"),
                    }
                    for r in roles
                ],
                "audit_logs": [
                    {
                        "id": l.id,
                        "user_name": l.user_name,
                        "user_role": l.user_role,
                        "action": l.action,
                        "module": l.module,
                        "record_id": l.record_id,
                        "details": l.details,
                        "created_at": l.created_at,
                    }
                    for l in logs
                ],
            })

        body = await request.json()
        admin_user = get_current_user(request, db)
        if body.get("toggle_user_id"):
            uid = int(body["toggle_user_id"])
            if admin_user and uid == admin_user.id:
                return JSONResponse({"error": "Cannot deactivate your own active admin account"}, status_code=400)
            u = db.query(User).filter(User.id == uid).first()
            if not u:
                return JSONResponse({"error": "Staff account not found"}, status_code=404)
            u.is_active = not u.is_active
            record_audit(db, admin_user, "Toggled Staff Status", "Staff", u.email, f"Active: {u.is_active}")
            db.commit()
            return JSONResponse({"success": True, "is_active": u.is_active})

        full_name = (body.get("full_name") or "").strip()
        email = (body.get("email") or "").strip().lower()
        role_id = int(body.get("role_id") or 3)
        if not full_name:
            return JSONResponse({"error": "Staff full name is required"}, status_code=400)
        if not email or "@" not in email or "." not in email.split("@")[-1]:
            return JSONResponse({"error": "Valid staff email is required"}, status_code=400)
        if db.query(User).filter(func.lower(User.email) == email).first():
            return JSONResponse({"error": f"Staff email '{email}' is already registered"}, status_code=409)
        if not db.query(Role).filter(Role.id == role_id).first():
            return JSONResponse({"error": f"Role ID {role_id} not found"}, status_code=404)

        new_u = User(
            full_name=full_name,
            email=email,
            phone=body.get("phone") or "+260 972 483 006",
            password_hash=hash_password(body.get("password") or "Staff@2026"),
            role_id=role_id,
            branch=body.get("branch") or "Lusaka HQ",
            is_active=True,
        )
        db.add(new_u)
        record_audit(db, admin_user, "Created Staff Account", "Staff", new_u.email, f"Branch: {new_u.branch}")
        db.commit()
        return JSONResponse({"success": True, "id": new_u.id}, status_code=201)
    finally:
        db.close()


async def api_notifications(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            items = db.query(Notification).order_by(desc(Notification.id)).all()
            return JSONResponse([
                {
                    "id": n.id,
                    "category": n.category,
                    "severity": n.severity,
                    "title": n.title,
                    "message": n.message,
                    "link": n.link,
                    "is_read": n.is_read,
                    "created_at": n.created_at,
                }
                for n in items
            ])
        body = await request.json()
        if body.get("mark_all_read"):
            db.query(Notification).update({Notification.is_read: True})
            db.commit()
        elif body.get("id"):
            n = db.query(Notification).filter(Notification.id == int(body["id"])).first()
            if n:
                n.is_read = True
                db.commit()
        return JSONResponse({"success": True})
    finally:
        db.close()


ALLOWED_STORE_SETTING_KEYS = {
    "general",
    "seo",
    "storefront_content",
    "notifications",
    "shipping_defaults",
    "tax_settings",
    "email_smtp",
}


def _get_tax_config(db) -> dict:
    default_tax = db.query(TaxRate).filter(TaxRate.is_default == True).first()
    rate_val = float(default_tax.rate_percent) if default_tax else 16.0
    tax_inclusive = bool(default_tax.tax_inclusive) if default_tax else False
    tax_row = db.query(StoreSetting).filter(StoreSetting.setting_key == "tax_config").first()
    cfg = {}
    if tax_row:
        try:
            cfg = json.loads(tax_row.setting_value_json or "{}")
        except Exception:
            cfg = {}
    regime = cfg.get("tax_regime") or "VAT"
    pricing_mode = cfg.get("tax_pricing_mode") or ("inclusive" if tax_inclusive else "exclusive")
    if regime == "None":
        rate_val = 0.0
    return {
        "tax_regime": regime,
        "tax_rate": rate_val,
        "tax_pricing_mode": pricing_mode,
    }


async def api_public_tax_config(request: Request):
    db = SessionLocal()
    try:
        return JSONResponse(_get_tax_config(db))
    finally:
        db.close()


async def api_settings_and_taxes(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            settings_rows = (
                db.query(StoreSetting)
                .filter(StoreSetting.setting_key != "lipila_gateway")
                .all()
            )
            taxes = db.query(TaxRate).all()
            settings_dict = {}
            for r in settings_rows:
                parsed = json.loads(r.setting_value_json or "{}")
                if isinstance(parsed, dict):
                    parsed = {
                        k: ("<REDACTED>" if any(s in k.lower() for s in ("secret", "api_key", "password", "private_key")) else v)
                        for k, v in parsed.items()
                    }
                settings_dict[r.setting_key] = parsed
            return JSONResponse({
                "settings": settings_dict,
                "tax_rates": [
                    {
                        "id": t.id,
                        "name": t.name,
                        "code": t.code,
                        "rate_percent": t.rate_percent,
                        "jurisdiction": t.jurisdiction,
                        "tax_inclusive": t.tax_inclusive,
                        "applies_to_shipping": t.applies_to_shipping,
                        "is_default": t.is_default,
                        "is_active": t.is_active,
                    }
                    for t in taxes
                ],
            })

        body = await request.json()
        user = get_current_user(request, db)
        if body.get("setting_key") and body.get("setting_value") is not None:
            key = str(body["setting_key"]).strip()
            if key not in ALLOWED_STORE_SETTING_KEYS:
                return JSONResponse(
                    {"error": f"Setting key '{key}' cannot be modified via general store settings"},
                    status_code=403,
                )
            row = db.query(StoreSetting).filter(StoreSetting.setting_key == key).first()
            new_val = body["setting_value"]
            if key == "email_smtp" and isinstance(new_val, dict) and row:
                prev_val = json.loads(row.setting_value_json or "{}")
                for sec_k in ("smtp_password", "security_smtp_password"):
                    if not new_val.get(sec_k) or new_val.get(sec_k) == "<REDACTED>":
                        if prev_val.get(sec_k):
                            new_val[sec_k] = prev_val[sec_k]
            if row:
                row.setting_value_json = json.dumps(new_val)
                row.updated_at = utc_now_iso()
            else:
                db.add(StoreSetting(setting_key=key, setting_group=key, setting_value_json=json.dumps(new_val)))
            record_audit(db, user, f"Updated {key.title()} Settings", "System Settings", key, "Saved store configuration")
            db.commit()
            if key in ("seo", "general", "storefront_content"):
                invalidate_seo_caches(cache)
            return JSONResponse({"success": True})

        if body.get("tax_rate_percent") is not None or body.get("tax_regime") or body.get("tax_pricing_mode"):
            t = db.query(TaxRate).filter(TaxRate.is_default == True).first()
            if body.get("tax_rate_percent") is not None:
                rate_val = float(body["tax_rate_percent"])
                if rate_val < 0 or rate_val > 100:
                    return JSONResponse({"error": "Tax rate must be between 0% and 100%"}, status_code=400)
                if t:
                    t.rate_percent = rate_val
            if body.get("tax_pricing_mode") in ("exclusive", "inclusive") and t:
                t.tax_inclusive = body["tax_pricing_mode"] == "inclusive"
            tax_row = db.query(StoreSetting).filter(StoreSetting.setting_key == "tax_config").first()
            prev_cfg = json.loads(tax_row.setting_value_json or "{}") if tax_row else {}
            new_tax_cfg = {
                "tax_regime": body.get("tax_regime") or prev_cfg.get("tax_regime") or "VAT",
                "tax_pricing_mode": body.get("tax_pricing_mode") or prev_cfg.get("tax_pricing_mode") or "exclusive",
            }
            if tax_row:
                tax_row.setting_value_json = json.dumps(new_tax_cfg)
                tax_row.updated_at = utc_now_iso()
            else:
                db.add(StoreSetting(setting_key="tax_config", setting_group="taxes", setting_value_json=json.dumps(new_tax_cfg)))
            record_audit(db, user, "Updated Tax Configuration", "Taxes", new_tax_cfg["tax_regime"], f"Rate: {t.rate_percent if t else 0}% ({new_tax_cfg['tax_pricing_mode']})")
            db.commit()
            return JSONResponse({"success": True, "rate_percent": t.rate_percent if t else 0.0, **new_tax_cfg})

        return JSONResponse({"success": True})
    finally:
        db.close()


async def api_upload_image(request: Request):
    """
    Centralized MinIO Object Storage Upload Endpoint (/api/v1/uploads).
    Supports:
    - JSON single image: {filename, data_url, entity_type, entity_id, tenant_id, is_private, replace_file_uid}
    - JSON multiple images: {files: [{filename, data_url}, ...], entity_type, entity_id, tenant_id}
    - Multipart form-data: file or files[]
    Generates original, thumb (300px), medium (800px), and optimized WebP (1600px) in MinIO
    and records MediaFile metadata in PostgreSQL/SQLite.
    """
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        req_tenant = (request.headers.get("X-Tenant-Id") or "gwe-zambia").strip()
        content_type = request.headers.get("content-type", "")

        items_to_process = []
        is_multi_request = False
        entity_type = "general"
        entity_id = ""
        is_private = False
        replace_file_uid = None

        if "multipart/form-data" in content_type:
            form = await request.form()
            entity_type = str(form.get("entity_type") or "general").strip()
            entity_id = str(form.get("entity_id") or "").strip()
            req_tenant = str(form.get("tenant_id") or req_tenant).strip()
            is_private = str(form.get("is_private") or "").lower() in ("1", "true", "yes")
            replace_file_uid = str(form.get("replace_file_uid") or "").strip() or None
            for key in form:
                val = form[key]
                if hasattr(val, "read") and hasattr(val, "filename"):
                    raw = await val.read()
                    items_to_process.append((val.filename or "upload.png", raw))
            is_multi_request = len(items_to_process) > 1
        else:
            body = await request.json()
            entity_type = str(body.get("entity_type") or "general").strip()
            entity_id = str(body.get("entity_id") or "").strip()
            req_tenant = str(body.get("tenant_id") or req_tenant).strip()
            is_private = bool(body.get("is_private", False))
            replace_file_uid = (body.get("replace_file_uid") or "").strip() or None

            if isinstance(body.get("files"), list):
                is_multi_request = True
                for fobj in body["files"]:
                    fname = fobj.get("filename") or "image.png"
                    durl = fobj.get("data_url") or ""
                    b64 = durl.split(",", 1)[1] if "," in durl else durl
                    try:
                        raw = base64.b64decode(b64, validate=True)
                    except Exception:
                        return JSONResponse({"error": f"Invalid base64 payload for {fname}"}, status_code=400)
                    items_to_process.append((fname, raw))
            else:
                filename = body.get("filename") or "banner.png"
                data_url = body.get("data_url") or ""
                ext = os.path.splitext(filename)[1].lower()
                if ext and ext not in (".jpg", ".jpeg", ".png", ".webp"):
                    return JSONResponse({"error": "Only JPG, JPEG, PNG and WebP images are allowed"}, status_code=400)
                b64_data = data_url.split(",", 1)[1] if "," in data_url else data_url
                try:
                    raw_bytes = base64.b64decode(b64_data, validate=True)
                except Exception:
                    return JSONResponse({"error": "Invalid base64 image payload"}, status_code=400)
                items_to_process.append((filename, raw_bytes))

        if not items_to_process:
            return JSONResponse({"error": "No image files provided"}, status_code=400)

        # Enforce tenant ownership boundary (authenticated staff operate within gwe-zambia tenant)
        if req_tenant != "gwe-zambia":
            return JSONResponse({"error": "403 Forbidden: Cross-tenant upload rejected"}, status_code=403)

        results = []
        for idx, (fname, raw_bytes) in enumerate(items_to_process):
            item_doc = process_and_store_image(
                db=db,
                raw_bytes=raw_bytes,
                original_filename=fname,
                entity_type=entity_type,
                entity_id=entity_id,
                tenant_id=req_tenant,
                user=user,
                is_private=is_private,
                replace_file_uid=replace_file_uid if idx == 0 else None,
            )
            results.append(item_doc)

        if len(results) == 1 and not is_multi_request:
            return JSONResponse(results[0])
        return JSONResponse({"items": results, "count": len(results), **results[0]})
    except PermissionError as exc:
        return JSONResponse({"error": str(exc)}, status_code=403)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    finally:
        db.close()


async def api_media_authorize_upload(request: Request):
    """Step 1-3 of Direct Browser Upload: Validates user permissions & issues short-lived presigned MinIO upload URL."""
    db = SessionLocal()
    try:
        user, err = check_admin_access(
            request,
            db,
            ["banners.manage", "products.manage", "marketing.manage", "storefront.manage", "reviews.moderate"],
        )
        if err is not None:
            return err
        body = await request.json()
        filename = os.path.basename(body.get("filename") or "image.webp")
        ext = os.path.splitext(filename)[1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            return JSONResponse({"error": "Only .jpg, .jpeg, .png, and .webp files are permitted"}, status_code=400)
        entity_type = str(body.get("entity_type") or "general").strip()
        tenant_id = str(body.get("tenant_id") or "gwe-zambia").strip()
        if tenant_id != "gwe-zambia":
            return JSONResponse({"error": "Cross-tenant upload authorization denied"}, status_code=403)
        is_private = bool(body.get("is_private", False))
        cfg = get_minio_config()
        bucket = cfg["private_bucket"] if is_private else cfg["bucket"]
        object_key = f"{tenant_id}/{entity_type}/{uuid.uuid4().hex[:16]}/raw{ext}"
        presigned = minio_service.generate_presigned_token(
            action="put",
            bucket=bucket,
            object_key=object_key,
            tenant_id=tenant_id,
            content_type=body.get("content_type") or "image/webp",
            expires_seconds=300,
        )
        return JSONResponse({
            "authorized": True,
            "upload_url": presigned["url"],
            "upload_token": presigned["token"],
            "bucket": bucket,
            "object_key": object_key,
            "tenant_id": tenant_id,
            "expires_in_seconds": 300,
        })
    finally:
        db.close()


async def api_media_presigned_upload(request: Request):
    """Step 4-5 of Direct Browser Upload: Verifies presigned token, validates & processes image binary into MinIO, and saves MediaFile metadata."""
    token = request.query_params.get("token") or request.headers.get("X-Upload-Token") or ""
    db = SessionLocal()
    try:
        claims = minio_service.verify_presigned_token(token, expected_action="put")
        raw_bytes = await request.body()
        if not raw_bytes:
            return JSONResponse({"error": "Empty upload body"}, status_code=400)
        if len(raw_bytes) > int(claims.get("max") or (8 * 1024 * 1024)):
            return JSONResponse({"error": "Upload exceeds authorized byte limit"}, status_code=400)

        parts = claims["key"].split("/")
        tenant_id = claims.get("tnt") or "gwe-zambia"
        entity_type = parts[1] if len(parts) > 2 else "general"
        is_private = claims["bkt"] == get_minio_config()["private_bucket"]
        replace_uid = (request.headers.get("X-Replace-File-Uid") or "").strip() or None
        doc = process_and_store_image(
            db=db,
            raw_bytes=raw_bytes,
            original_filename=os.path.basename(claims["key"]),
            entity_type=entity_type,
            tenant_id=tenant_id,
            is_private=is_private,
            replace_file_uid=replace_uid,
        )
        return JSONResponse(doc, status_code=201)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    finally:
        db.close()


async def api_media_serve_public(request: Request):
    """Controlled public-read delivery for non-private MinIO media variants with immutable cache headers."""
    file_uid = (request.path_params.get("file_uid") or "").strip()
    variant_file = (request.path_params.get("variant") or "optimized.webp").strip()
    db = SessionLocal()
    try:
        rec = db.query(MediaFile).filter(MediaFile.file_uid == file_uid).first()
        if not rec:
            return JSONResponse({"error": "Media file not found"}, status_code=404)
        if rec.is_private:
            return JSONResponse({"error": "403 Forbidden: Private media requires authorized access"}, status_code=403)
        vdoc = json.loads(rec.variants_json or "{}")
        keys = vdoc.get("keys") or {}
        if "thumb" in variant_file:
            target_key = keys.get("thumb") or rec.object_key
        elif "medium" in variant_file:
            target_key = keys.get("medium") or rec.object_key
        elif "orig" in variant_file:
            target_key = keys.get("original") or rec.object_key
        else:
            target_key = keys.get("webp") or rec.object_key
        raw, mime = minio_service.download_object(rec.bucket, target_key)
        return Response(
            content=raw,
            media_type=mime,
            headers={
                "Cache-Control": "public, max-age=31536000, immutable",
                "ETag": f'"{rec.checksum_sha256[:16]}"',
            },
        )
    except FileNotFoundError:
        return JSONResponse({"error": "Media object missing from storage"}, status_code=404)
    finally:
        db.close()


async def api_media_serve_private(request: Request):
    """Authorized delivery for private MinIO objects (enforces authentication, RBAC & tenant isolation)."""
    file_uid = (request.path_params.get("file_uid") or "").strip()
    variant_file = (request.path_params.get("variant") or "original").strip()
    req_tenant = (request.headers.get("X-Tenant-Id") or "gwe-zambia").strip()
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db, ["dashboard.view", "products.manage", "finance.manage"])
        if err is not None:
            return err
        rec = db.query(MediaFile).filter(MediaFile.file_uid == file_uid).first()
        if not rec:
            return JSONResponse({"error": "Media file not found"}, status_code=404)
        if rec.tenant_id != req_tenant:
            return JSONResponse({"error": "403 Forbidden: Cross-tenant media access blocked"}, status_code=403)
        vdoc = json.loads(rec.variants_json or "{}")
        keys = vdoc.get("keys") or {}
        target_key = keys.get(variant_file) or keys.get("original") or rec.object_key
        raw, mime = minio_service.download_object(rec.bucket, target_key)
        return Response(content=raw, media_type=mime)
    except FileNotFoundError:
        return JSONResponse({"error": "Private object missing from storage"}, status_code=404)
    finally:
        db.close()


async def api_media_presign_download(request: Request):
    """Generates a short-lived presigned download URL for a MediaFile (enforces tenant check)."""
    file_uid = (request.path_params.get("file_uid") or "").strip()
    req_tenant = (request.headers.get("X-Tenant-Id") or "gwe-zambia").strip()
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db, ["dashboard.view", "products.manage"])
        if err is not None:
            return err
        rec = db.query(MediaFile).filter(MediaFile.file_uid == file_uid).first()
        if not rec:
            return JSONResponse({"error": "Media file not found"}, status_code=404)
        if rec.tenant_id != req_tenant:
            return JSONResponse({"error": "403 Forbidden: Cross-tenant presign denied"}, status_code=403)
        presigned = minio_service.generate_presigned_token(
            action="get",
            bucket=rec.bucket,
            object_key=rec.object_key,
            tenant_id=rec.tenant_id,
            content_type=rec.mime_type,
            expires_seconds=300,
        )
        return JSONResponse(presigned)
    finally:
        db.close()


async def api_media_presigned_download(request: Request):
    """Serves a file using a verified short-lived presigned download token."""
    token = request.query_params.get("token") or ""
    try:
        claims = minio_service.verify_presigned_token(token, expected_action="get")
        raw, mime = minio_service.download_object(claims["bkt"], claims["key"])
        return Response(content=raw, media_type=mime)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=401)
    except FileNotFoundError:
        return JSONResponse({"error": "Object not found"}, status_code=404)


async def api_media_list_or_cleanup(request: Request):
    """Lists MediaFile records or triggers controlled orphan cleanup."""
    req_tenant = (request.headers.get("X-Tenant-Id") or "gwe-zambia").strip()
    db = SessionLocal()
    try:
        if req_tenant != "gwe-zambia":
            return JSONResponse({"error": "Cross-tenant media query denied"}, status_code=403)
        if request.method == "POST":
            body = await request.json()
            dry_run = bool(body.get("dry_run", False))
            res = cleanup_orphaned_media(db, tenant_id=req_tenant, dry_run=dry_run)
            return JSONResponse(res)
        rows = (
            db.query(MediaFile)
            .filter(MediaFile.tenant_id == req_tenant)
            .order_by(MediaFile.id.desc())
            .limit(200)
            .all()
        )
        return JSONResponse({"items": [serialize_media_file(r) for r in rows], "total": len(rows)})
    finally:
        db.close()


async def api_media_detail_or_delete(request: Request):
    """Retrieves metadata or deletes a MediaFile and all its MinIO variants."""
    file_uid = (request.path_params.get("file_uid") or "").strip()
    req_tenant = (request.headers.get("X-Tenant-Id") or "gwe-zambia").strip()
    db = SessionLocal()
    try:
        rec = db.query(MediaFile).filter(MediaFile.file_uid == file_uid).first()
        if not rec:
            return JSONResponse({"error": "Media file not found"}, status_code=404)
        if rec.tenant_id != req_tenant:
            return JSONResponse({"error": "403 Forbidden: Cross-tenant media access denied"}, status_code=403)
        if request.method == "DELETE":
            delete_media_file(db, file_uid, tenant_id=req_tenant)
            return JSONResponse({"deleted": True, "file_uid": file_uid})
        meta = minio_service.get_object_metadata(rec.bucket, rec.object_key) or {}
        exists = minio_service.object_exists(rec.bucket, rec.object_key)
        return JSONResponse({**serialize_media_file(rec), "object_exists": exists, "storage_metadata": meta})
    finally:
        db.close()


# ==========================================================================
# 8. SANITIZED PUBLIC STOREFRONT ENDPOINTS (/api/v1/public/*)
#    Never expose cost_price, profit_margin, internal_notes, or admin data.
# ==========================================================================
async def api_forgot_password(request: Request):
    """Self-service password reset request for Admins and Staff Workers."""
    body = await request.json()
    email = (body.get("email") or "").strip().lower()
    if not email or "@" not in email:
        return JSONResponse({"error": "Please enter a valid staff email address."}, status_code=400)

    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"pw_reset_rl:{client_ip}:{email}"
    attempts = int(cache.get(rate_key) or 0)
    if attempts >= 5:
        return JSONResponse({"error": "Too many reset requests. Please wait 15 minutes."}, status_code=429)
    cache.set(rate_key, attempts + 1, ttl=900)

    db = SessionLocal()
    try:
        user = db.query(User).filter(func.lower(User.email) == email).first()
        if not user or not user.is_active:
            # Generic response prevents user enumeration
            return JSONResponse({
                "success": True,
                "message": "If an active staff account matches that email, a 6-digit reset code has been sent.",
            })

        reset_code = f"{secrets.randbelow(900000) + 100000}"
        cache.set(f"pw_reset_code:{email}", {"code": reset_code, "attempts": 0, "user_id": user.id}, ttl=900)
        mail_res = send_password_reset_email(db, user, reset_code)
        record_audit(db, user, "Requested Password Reset", "Auth", email, f"Delivery: {mail_res.get('mode')}")
        db.commit()

        resp = {
            "success": True,
            "message": "If an active staff account matches that email, a 6-digit reset code has been sent.",
            "delivery_mode": mail_res.get("mode"),
        }
        # In non-production dev/sandbox without SMTP, surface preview code for local testing
        if (os.getenv("ENV") or "development").lower() != "production" and not mail_res.get("sent"):
            resp["dev_reset_code"] = reset_code
        return JSONResponse(resp)
    finally:
        db.close()


async def api_reset_password(request: Request):
    """Completes self-service Admin/Worker password reset using 6-digit code."""
    body = await request.json()
    email = (body.get("email") or "").strip().lower()
    code = (body.get("code") or "").strip()
    new_password = body.get("new_password") or ""
    if not email or not code or len(new_password) < 8:
        return JSONResponse({"error": "Email, 6-digit code, and a new password (min 8 chars) are required."}, status_code=400)

    entry = cache.get(f"pw_reset_code:{email}")
    if not entry:
        return JSONResponse({"error": "Reset code expired or invalid. Request a new code."}, status_code=400)
    if int(entry.get("attempts", 0)) >= 5:
        cache.delete(f"pw_reset_code:{email}")
        return JSONResponse({"error": "Too many incorrect attempts. Request a new reset code."}, status_code=429)

    if not hmac.compare_digest(str(entry.get("code", "")), code):
        entry["attempts"] = int(entry.get("attempts", 0)) + 1
        cache.set(f"pw_reset_code:{email}", entry, ttl=900)
        return JSONResponse({"error": "Invalid reset code."}, status_code=400)

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == entry["user_id"]).first()
        if not user:
            return JSONResponse({"error": "Account not found."}, status_code=404)
        user.password_hash = hash_password(new_password)
        cache.set(f"pw_changed:{user.id}", int(time.time()), ttl=86400 * 30)
        cache.delete(f"pw_reset_code:{email}")
        record_audit(db, user, "Completed Password Reset", "Auth", user.email, "Self-service code verified")
        db.commit()
        return JSONResponse({"success": True, "message": "Password reset successfully. You can now sign in."})
    finally:
        db.close()


async def api_change_password(request: Request):
    """Allows any logged-in Admin or Worker to change their own password."""
    body = await request.json()
    cur_pw = body.get("current_password") or ""
    new_pw = body.get("new_password") or ""
    if not cur_pw or len(new_pw) < 8:
        return JSONResponse({"error": "Current password and a new password (min 8 chars) are required."}, status_code=400)

    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        if not user or not verify_password(cur_pw, user.password_hash):
            return JSONResponse({"error": "Current password is incorrect."}, status_code=401)
        user.password_hash = hash_password(new_pw)
        cache.set(f"pw_changed:{user.id}", int(time.time()), ttl=86400 * 30)
        record_audit(db, user, "Changed Own Password", "Auth", user.email, "User changed password")
        db.commit()
        return JSONResponse({"success": True, "message": "Your password has been updated."})
    finally:
        db.close()


async def api_staff_reset_password(request: Request):
    """Allows Super Admin / Staff Manager to reset a worker's password or email them a reset code."""
    staff_id = int(request.path_params["id"])
    body = await request.json()
    mode = (body.get("mode") or "direct").strip().lower()
    db = SessionLocal()
    try:
        admin_user, err = check_admin_access(request, db, ["staff.manage"])
        if err is not None:
            return err
        u = db.query(User).filter(User.id == staff_id).first()
        if not u:
            return JSONResponse({"error": "Staff account not found."}, status_code=404)
        admin_is_super = bool(admin_user and admin_user.role and "*" in json.loads(admin_user.role.permissions_json or "[]"))
        target_is_super = bool(u.role and "*" in json.loads(u.role.permissions_json or "[]"))
        if target_is_super and not admin_is_super:
            return JSONResponse({"error": "Only a Super Administrator can reset another Super Administrator's password."}, status_code=403)

        if mode == "email_code":
            reset_code = f"{secrets.randbelow(900000) + 100000}"
            cache.set(f"pw_reset_code:{u.email.lower()}", {"code": reset_code, "attempts": 0, "user_id": u.id}, ttl=900)
            mail_res = send_password_reset_email(db, u, reset_code)
            record_audit(db, admin_user, "Sent Staff Reset Code", "Staff", u.email, f"Delivery: {mail_res.get('mode')}")
            db.commit()
            resp = {"success": True, "mode": "email_code", "delivery": mail_res}
            if (os.getenv("ENV") or "development").lower() != "production" and not mail_res.get("sent"):
                resp["dev_reset_code"] = reset_code
            return JSONResponse(resp)

        new_pw = body.get("new_password") or ""
        if len(new_pw) < 8:
            return JSONResponse({"error": "New password must be at least 8 characters."}, status_code=400)
        u.password_hash = hash_password(new_pw)
        cache.set(f"pw_changed:{u.id}", int(time.time()), ttl=86400 * 30)
        record_audit(db, admin_user, "Reset Staff Password", "Staff", u.email, f"Password reset by {admin_user.full_name}")
        db.commit()
        return JSONResponse({"success": True, "mode": "direct", "email": u.email})
    finally:
        db.close()


def _build_invite_url(request: Request, token: str) -> str:
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    referer = (request.headers.get("referer") or "").strip()
    if origin and ("localhost" in origin or "127.0.0.1" in origin):
        return f"{origin}/?invite={token}"
    if referer and "/globalzmadmin" in referer:
        base = referer.split("/globalzmadmin")[0].rstrip("/")
        return f"{base}/globalzmadmin/?invite={token}"
    if origin:
        return f"{origin}/globalzmadmin/?invite={token}"
    return f"https://globalweighingzm.com/globalzmadmin/?invite={token}"


def _serialize_invitation(inv: StaffInvitation, request: Request = None) -> dict:
    return {
        "id": inv.id,
        "email": inv.email,
        "role_id": inv.role_id,
        "role_name": inv.role.name if inv.role else "Staff",
        "role_description": inv.role.description if inv.role else "",
        "branch": inv.branch,
        "status": inv.status,
        "invited_by": inv.invited_by,
        "expires_at": inv.expires_at,
        "accepted_at": inv.accepted_at,
        "created_at": inv.created_at,
        "invite_url": _build_invite_url(request, inv.token) if request else "",
    }


async def api_staff_invite(request: Request):
    """Creates a single-use 48h staff invitation and emails the onboarding link to the worker."""
    body = await request.json()
    email = (body.get("email") or "").strip().lower()
    role_id = body.get("role_id")
    branch = (body.get("branch") or "Lusaka HQ").strip()
    if not email or "@" not in email or not role_id:
        return JSONResponse({"error": "Valid worker email and role are required."}, status_code=400)

    db = SessionLocal()
    try:
        admin_user, err = check_admin_access(request, db, ["staff.manage"])
        if err is not None:
            return err
        if db.query(User).filter(func.lower(User.email) == email).first():
            return JSONResponse({"error": f"A staff account with '{email}' already exists."}, status_code=409)
        role = db.query(Role).filter(Role.id == int(role_id)).first()
        if not role:
            return JSONResponse({"error": "Selected role not found."}, status_code=404)
        admin_is_super = bool(admin_user and admin_user.role and "*" in json.loads(admin_user.role.permissions_json or "[]"))
        if "*" in json.loads(role.permissions_json or "[]") and not admin_is_super:
            return JSONResponse({"error": "Only a Super Administrator / Owner can invite an Owner/Super Admin role."}, status_code=403)

        # Revoke any older pending invites for the same email
        db.query(StaffInvitation).filter(
            func.lower(StaffInvitation.email) == email,
            StaffInvitation.status == "pending",
        ).update({"status": "revoked"})

        token = secrets.token_urlsafe(32)
        expires_at = (datetime.now(timezone.utc) + timedelta(hours=48)).isoformat()
        inv = StaffInvitation(
            email=email,
            role_id=role.id,
            branch=branch,
            token=token,
            invited_by=admin_user.full_name if admin_user else "Administrator",
            status="pending",
            expires_at=expires_at,
        )
        db.add(inv)
        db.flush()
        invite_url = _build_invite_url(request, token)
        mail_res = send_staff_invite_email(
            db,
            to_email=email,
            role_name=role.name,
            role_description=role.description or "",
            branch=branch,
            invited_by=inv.invited_by,
            invite_url=invite_url,
        )
        record_audit(db, admin_user, "Invited Staff Member", "Staff", email, f"Role: {role.name} | Branch: {branch}")
        db.commit()
        db.refresh(inv)
        return JSONResponse({"invitation": _serialize_invitation(inv, request), "invite_url": invite_url, "email_result": mail_res}, status_code=201)
    finally:
        db.close()


async def api_staff_invitations_list(request: Request):
    db = SessionLocal()
    try:
        _, err = check_admin_access(request, db, ["staff.manage"])
        if err is not None:
            return err
        rows = db.query(StaffInvitation).options(joinedload(StaffInvitation.role)).order_by(desc(StaffInvitation.id)).limit(50).all()
        return JSONResponse([_serialize_invitation(r, request) for r in rows])
    finally:
        db.close()


async def api_staff_invitation_mutate(request: Request):
    iid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        admin_user, err = check_admin_access(request, db, ["staff.manage"])
        if err is not None:
            return err
        inv = db.query(StaffInvitation).options(joinedload(StaffInvitation.role)).filter(StaffInvitation.id == iid).first()
        if not inv:
            return JSONResponse({"error": "Invitation not found."}, status_code=404)
        if request.method == "DELETE":
            inv.status = "revoked"
            record_audit(db, admin_user, "Revoked Staff Invite", "Staff", inv.email, f"Invite #{iid} revoked")
            db.commit()
            return JSONResponse({"revoked": True, "id": iid})
        # POST resend
        if inv.status != "pending":
            return JSONResponse({"error": f"Cannot resend invitation with status '{inv.status}'."}, status_code=400)
        inv.expires_at = (datetime.now(timezone.utc) + timedelta(hours=48)).isoformat()
        invite_url = _build_invite_url(request, inv.token)
        mail_res = send_staff_invite_email(
            db,
            to_email=inv.email,
            role_name=inv.role.name if inv.role else "Staff",
            role_description=inv.role.description if inv.role else "",
            branch=inv.branch,
            invited_by=admin_user.full_name if admin_user else inv.invited_by,
            invite_url=invite_url,
        )
        db.commit()
        return JSONResponse({"resent": True, "invite_url": invite_url, "email_result": mail_res})
    finally:
        db.close()


async def api_auth_invite_validate(request: Request):
    token = (request.path_params.get("token") or "").strip()
    db = SessionLocal()
    try:
        inv = db.query(StaffInvitation).options(joinedload(StaffInvitation.role)).filter(StaffInvitation.token == token).first()
        if not inv or inv.status != "pending":
            return JSONResponse({"valid": False, "error": "This invitation link is invalid or has already been used."}, status_code=404)
        if inv.expires_at and inv.expires_at < utc_now_iso():
            return JSONResponse({"valid": False, "error": "This invitation link has expired. Ask your administrator to resend it."}, status_code=410)
        return JSONResponse({
            "valid": True,
            "email": inv.email,
            "role_id": inv.role_id,
            "role_name": inv.role.name if inv.role else "Staff",
            "role_description": inv.role.description if inv.role else "",
            "branch": inv.branch,
            "invited_by": inv.invited_by,
            "expires_at": inv.expires_at,
        })
    finally:
        db.close()


async def api_auth_accept_invite(request: Request):
    """Worker completes onboarding via email invite: sets their own name & password and receives a scoped session."""
    body = await request.json()
    token = (body.get("token") or "").strip()
    full_name = (body.get("full_name") or "").strip()
    phone = (body.get("phone") or "").strip()
    password = body.get("password") or ""
    if not token or not full_name or len(password) < 8:
        return JSONResponse({"error": "Full name and a password of at least 8 characters are required."}, status_code=400)

    db = SessionLocal()
    try:
        inv = db.query(StaffInvitation).options(joinedload(StaffInvitation.role)).filter(StaffInvitation.token == token).first()
        if not inv or inv.status != "pending":
            return JSONResponse({"error": "This invitation link is invalid or has already been used."}, status_code=404)
        if inv.expires_at and inv.expires_at < utc_now_iso():
            return JSONResponse({"error": "This invitation link has expired."}, status_code=410)
        if db.query(User).filter(func.lower(User.email) == inv.email.lower()).first():
            return JSONResponse({"error": "An account with this email already exists. Please sign in normally."}, status_code=409)

        u = User(
            full_name=full_name,
            email=inv.email.lower(),
            phone=phone,
            password_hash=hash_password(password),
            role_id=inv.role_id,
            branch=inv.branch or "Lusaka HQ",
            is_active=True,
        )
        db.add(u)
        db.flush()
        inv.status = "accepted"
        inv.accepted_at = utc_now_iso()

        perms = json.loads(inv.role.permissions_json or "[]") if inv.role else []
        jti = uuid.uuid4().hex
        rjti = uuid.uuid4().hex
        access_token = create_jwt_token({"user_id": u.id, "email": u.email, "role": inv.role.name if inv.role else "Staff", "jti": jti}, 3600)
        refresh_token = create_jwt_token({"user_id": u.id, "email": u.email, "type": "refresh", "jti": rjti}, 86400 * 7)
        cache.set(f"session_active:{jti}", True, ttl=3600)
        cache.set(f"refresh_active:{rjti}", {"user_id": u.id, "email": u.email}, ttl=86400 * 7)

        record_audit(db, u, "Accepted Staff Invite", "Auth", u.email, f"Onboarded as {inv.role.name if inv.role else 'Staff'} ({u.branch})")
        db.commit()
        return JSONResponse({
            "token": access_token,
            "refresh_token": refresh_token,
            "user": {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "branch": u.branch,
                "role_id": u.role_id,
                "role_name": inv.role.name if inv.role else "Staff",
                "permissions": perms,
                "two_fa_enabled": False,
            },
        }, status_code=201)
    finally:
        db.close()


async def api_order_send_receipt(request: Request):
    """Manually sends or resends Order Confirmation / Official Receipt email to the customer."""
    oid = request.path_params["id"]
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        o = (
            db.query(Order).options(joinedload(Order.items)).filter(Order.id == int(oid)).first()
            if str(oid).isdigit()
            else db.query(Order).options(joinedload(Order.items)).filter(Order.order_number == oid).first()
        )
        if not o:
            return JSONResponse({"error": "Order not found"}, status_code=404)
        if o.payment_status == "Paid":
            res = send_payment_receipt_email(db, o, force=True)
        else:
            res = send_order_confirmation_email(db, o)
        record_audit(db, user, "Sent Order Email", "Orders", o.order_number, f"To: {o.customer_email} | Mode: {res.get('mode')}")
        db.commit()
        return JSONResponse({"success": True, "order_number": o.order_number, "to_email": o.customer_email, **res})
    finally:
        db.close()


async def api_settings_test_email(request: Request):
    """Sends a test email using current SMTP settings."""
    body = await request.json()
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        to_email = (body.get("to_email") or (user.email if user else "")).strip()
        channel = (body.get("channel") or "sales").strip().lower()
        if not to_email or "@" not in to_email:
            return JSONResponse({"error": "Valid recipient email is required."}, status_code=400)
        use_sec = channel == "security"
        res = send_email(
            db,
            to_email=to_email,
            subject=f"SMTP Test ({'Security / Reset' if use_sec else 'Sales / Orders'}) — Global Weighing Equipments Ltd",
            html_body=f"<p>Your Global Weighing Equipments Ltd <strong>{'Security / Password Reset' if use_sec else 'Sales / Order Receipts'}</strong> SMTP configuration is working properly.</p>",
            text_body="Your Global Weighing Equipments Ltd SMTP email configuration is working properly.",
            category="test_security" if use_sec else "test",
            reference="SMTP-SEC-TEST" if use_sec else "SMTP-TEST",
            use_security_smtp=use_sec,
        )
        return JSONResponse(res)
    finally:
        db.close()


async def api_email_logs(request: Request):
    db = SessionLocal()
    try:
        get_current_user(request, db)
        logs = db.query(EmailLog).order_by(desc(EmailLog.id)).limit(50).all()
        return JSONResponse([
            {
                "id": l.id,
                "to_email": l.to_email,
                "subject": l.subject,
                "category": l.category,
                "reference": l.reference,
                "status": l.status,
                "error_message": l.error_message,
                "created_at": l.created_at,
            }
            for l in logs
        ])
    finally:
        db.close()


async def api_public_seo(request: Request):
    """Returns public SEO metadata, per-page overrides, verification IDs, analytics IDs & storefront content."""
    cached = cache.get("seo:public_payload")
    if cached:
        return JSONResponse(cached)
    db = SessionLocal()
    try:
        seo = get_seo_settings_dict(db)
        rows = db.query(StoreSetting).filter(StoreSetting.setting_key.in_(["storefront_content", "general"])).all()
        data = {r.setting_key: json.loads(r.setting_value_json or "{}") for r in rows}
        content = data.get("storefront_content", {})
        general = data.get("general", {})
        pages_rows = db.query(PageSeo).order_by(PageSeo.id).all()
        pages = {
            p.route_path: {
                "id": p.id,
                "route_path": p.route_path,
                "page_name": p.page_name,
                "seo_title": p.seo_title,
                "seo_description": p.meta_description,
                "seo_keywords": p.keywords,
                "canonical_url": p.canonical_url,
                "og_image": p.og_image,
                "robots": p.robots_directive,
                "h1_text": p.h1_title,
                "schema_type": p.schema_type,
                "updated_at": p.updated_at,
            }
            for p in pages_rows
        }
        payload = {
            "meta_title": seo.get("meta_title"),
            "meta_description": seo.get("meta_description"),
            "canonical_domain": seo.get("canonical_domain"),
            "og_image": seo.get("og_image"),
            "google_site_verification": seo.get("google_site_verification", ""),
            "bing_site_verification": seo.get("bing_site_verification", ""),
            "ga4_measurement_id": seo.get("ga4_measurement_id", ""),
            "gtm_container_id": seo.get("gtm_container_id", ""),
            "local_business": seo.get("local_business", {}),
            "pages": pages,
            "hero_announcement": content.get("hero_announcement") or "ZABS Certified Industrial Weighing Solutions Across All 10 Provinces",
            "trust_bar_text": content.get("trust_bar_text") or "ZABS Certified Calibration • Lipila MTN/Airtel/Zamtel & Card Payments • Nationwide Zambia Delivery",
            "store_name": general.get("store_name") or "Global Weighing Equipments Ltd",
            "support_phone": general.get("support_phone") or "+260 972 483 006",
            "support_email": general.get("support_email") or "info@globalweighing.co.zm",
            "address": general.get("address") or "Plot 17, Chitemene Road, Northmead, Lusaka, Zambia",
        }
        cache.set("seo:public_payload", payload, ttl=300)
        return JSONResponse(payload)
    finally:
        db.close()


async def api_public_sitemap(request: Request):
    """Dynamically generates XML Sitemap Index pointing to pages, categories, products, and blog sitemaps."""
    cached = cache.get("seo:sitemap_index")
    if cached:
        return Response(cached, media_type="application/xml; charset=utf-8")
    db = SessionLocal()
    try:
        xml_str = build_sitemap_index_xml(db)
        cache.set("seo:sitemap_index", xml_str, ttl=300)
        return Response(xml_str, media_type="application/xml; charset=utf-8")
    finally:
        db.close()


async def api_public_sitemap_sub(request: Request):
    """Serves split XML sitemaps: /api/v1/public/sitemap-{kind}.xml (pages, categories, products, blog)."""
    kind = (request.path_params.get("kind") or "").lower()
    builders = {
        "pages": ("seo:sitemap_pages", build_pages_sitemap_xml),
        "categories": ("seo:sitemap_categories", build_categories_sitemap_xml),
        "products": ("seo:sitemap_products", build_products_sitemap_xml),
        "blog": ("seo:sitemap_blog", build_blog_sitemap_xml),
    }
    if kind not in builders:
        return Response("Not Found", status_code=404)
    cache_key, builder = builders[kind]
    cached = cache.get(cache_key)
    if cached:
        return Response(cached, media_type="application/xml; charset=utf-8")
    db = SessionLocal()
    try:
        xml_str = builder(db)
        cache.set(cache_key, xml_str, ttl=300)
        return Response(xml_str, media_type="application/xml; charset=utf-8")
    finally:
        db.close()


async def api_public_robots_txt(request: Request):
    """Serves dynamic robots.txt with sitemap index directive and private route disallows."""
    cached = cache.get("seo:robots_txt")
    if cached:
        return Response(cached, media_type="text/plain; charset=utf-8")
    db = SessionLocal()
    try:
        txt = build_robots_txt(db)
        cache.set("seo:robots_txt", txt, ttl=300)
        return Response(txt, media_type="text/plain; charset=utf-8")
    finally:
        db.close()


async def api_public_ssr(request: Request):
    """Crawler-ready Server-Side Rendered HTML for public routes, products, categories, and blog articles."""
    path = request.query_params.get("path") or "/"
    db = SessionLocal()
    try:
        status_code, payload = render_ssr_html(db, path)
        if status_code in (301, 302):
            return Response("", status_code=status_code, headers={"Location": payload, "Cache-Control": "public, max-age=300"})
        return Response(
            payload,
            status_code=status_code,
            media_type="text/html; charset=utf-8",
            headers={"Cache-Control": "public, max-age=120", "X-Robots-Tag": "noindex, nofollow" if status_code in (404, 410) else "index, follow"},
        )
    finally:
        db.close()


async def api_public_redirect_resolve(request: Request):
    """Checks if a storefront path has an active 301/302/410 redirect rule."""
    raw_path = (request.query_params.get("path") or "/").strip()
    if not raw_path.startswith("/"):
        raw_path = "/" + raw_path
    db = SessionLocal()
    try:
        rule = db.query(SeoRedirect).filter(SeoRedirect.source_path == raw_path, SeoRedirect.is_active == True).first()
        if not rule:
            return JSONResponse({"matched": False})
        rule.hits = (rule.hits or 0) + 1
        db.commit()
        return JSONResponse({"matched": True, "target_path": rule.target_path, "status_code": rule.status_code})
    finally:
        db.close()


def _serialize_blog(a: BlogArticle) -> dict:
    return {
        "id": a.id,
        "title": a.title,
        "slug": a.slug,
        "excerpt": a.excerpt,
        "content_html": a.content,
        "featured_image": a.featured_image,
        "image_alt": a.featured_image_alt,
        "category": a.category,
        "tags": json.loads(a.tags_json or "[]"),
        "author_name": a.author_name,
        "author_role": a.author_role,
        "seo_title": a.seo_title,
        "seo_description": a.seo_description,
        "seo_keywords": "",
        "canonical_url": a.canonical_url,
        "status": a.status,
        "published_at": a.published_at,
        "updated_at": a.updated_at,
    }


async def api_public_blog_list(request: Request):
    db = SessionLocal()
    try:
        cat = (request.query_params.get("category") or "").strip().lower()
        q = (request.query_params.get("q") or "").strip().lower()
        rows = db.query(BlogArticle).filter(BlogArticle.status == "published").order_by(desc(BlogArticle.published_at), desc(BlogArticle.id)).all()
        if cat:
            rows = [r for r in rows if (r.category or "").lower() == cat]
        if q:
            rows = [r for r in rows if q in (r.title or "").lower() or q in (r.excerpt or "").lower()]
        return JSONResponse([_serialize_blog(r) for r in rows])
    finally:
        db.close()


async def api_public_blog_detail(request: Request):
    slug = request.path_params["slug"]
    db = SessionLocal()
    try:
        a = db.query(BlogArticle).filter(BlogArticle.slug == slug, BlogArticle.status == "published").first()
        if not a:
            return JSONResponse({"error": "Article not found"}, status_code=404)
        related = (
            db.query(BlogArticle)
            .filter(BlogArticle.status == "published", BlogArticle.id != a.id)
            .order_by(desc(BlogArticle.published_at))
            .limit(3)
            .all()
        )
        return JSONResponse({"article": _serialize_blog(a), "related": [_serialize_blog(r) for r in related]})
    finally:
        db.close()


async def api_admin_seo_overview(request: Request):
    db = SessionLocal()
    try:
        get_current_user(request, db)
        seo = get_seo_settings_dict(db)
        pages = db.query(PageSeo).order_by(PageSeo.id).all()
        redirects = db.query(SeoRedirect).order_by(desc(SeoRedirect.id)).all()
        audits = db.query(SeoAuditRecord).order_by(desc(SeoAuditRecord.id)).limit(10).all()
        articles = db.query(BlogArticle).order_by(desc(BlogArticle.id)).all()
        prods = db.query(Product).order_by(desc(Product.id)).all()
        cats = db.query(Category).order_by(Category.display_order, Category.id).all()

        base = seo.get("canonical_domain", "https://www.globalweighing.co.zm")
        return JSONResponse({
            "settings": seo,
            "pages": [
                {
                    "id": p.id,
                    "route_path": p.route_path,
                    "page_name": p.page_name,
                    "seo_title": p.seo_title,
                    "seo_description": p.meta_description,
                    "seo_keywords": p.keywords,
                    "canonical_url": p.canonical_url,
                    "og_image": p.og_image,
                    "robots": p.robots_directive,
                    "h1_text": p.h1_title,
                    "schema_type": p.schema_type,
                    "updated_at": p.updated_at,
                }
                for p in pages
            ],
            "redirects": [
                {
                    "id": r.id,
                    "source_path": r.source_path,
                    "target_path": r.target_path,
                    "status_code": r.status_code,
                    "is_active": r.is_active,
                    "hit_count": r.hits,
                    "notes": r.notes,
                    "created_at": r.created_at,
                }
                for r in redirects
            ],
            "audits": [
                {
                    "id": a.id,
                    "score": a.score,
                    "total_pages_checked": getattr(a, "total_pages_checked", 0),
                    "critical_count": getattr(a, "critical_count", 0),
                    "warning_count": getattr(a, "warning_count", 0),
                    "passed_count": getattr(a, "passed_count", 0),
                    "issues": json.loads(a.issues_json or "[]"),
                    "summary": json.loads(getattr(a, "summary_json", "{}") or "{}"),
                    "triggered_by": a.triggered_by,
                    "created_at": getattr(a, "run_at", ""),
                }
                for a in audits
            ],
            "blog_articles": [_serialize_blog(a) for a in articles],
            "products_seo": [
                {
                    "id": p.id,
                    "name": p.name,
                    "slug": p.slug,
                    "status": p.status,
                    "main_image": p.main_image,
                    "seo_title": p.seo_title or "",
                    "seo_description": p.seo_description or "",
                    "seo_keywords": getattr(p, "seo_keywords", "") or "",
                    "image_alt": getattr(p, "image_alt", "") or "",
                    "canonical_url": getattr(p, "canonical_url", "") or "",
                    "product_condition": getattr(p, "product_condition", "NewCondition") or "NewCondition",
                }
                for p in prods
            ],
            "categories_seo": [
                {
                    "id": c.id,
                    "name": c.name,
                    "slug": c.slug,
                    "seo_title": c.seo_title or "",
                    "seo_description": c.seo_description or "",
                    "seo_keywords": getattr(c, "seo_keywords", "") or "",
                    "image_alt": getattr(c, "image_alt", "") or "",
                    "canonical_url": getattr(c, "canonical_url", "") or "",
                }
                for c in cats
            ],
            "sitemaps": [
                {"name": "Sitemap Index", "url": f"{base}/sitemap.xml", "api_url": "/api/v1/public/sitemap.xml"},
                {"name": "Static Pages Sitemap", "url": f"{base}/sitemap-pages.xml", "api_url": "/api/v1/public/sitemap-pages.xml", "count": len([p for p in pages if "noindex" not in (p.robots_directive or "")])},
                {"name": "Categories Sitemap", "url": f"{base}/sitemap-categories.xml", "api_url": "/api/v1/public/sitemap-categories.xml", "count": len([c for c in cats if c.is_visible])},
                {"name": "Products & Images Sitemap", "url": f"{base}/sitemap-products.xml", "api_url": "/api/v1/public/sitemap-products.xml", "count": len([p for p in prods if p.status == "published"])},
                {"name": "Blog Articles Sitemap", "url": f"{base}/sitemap-blog.xml", "api_url": "/api/v1/public/sitemap-blog.xml", "count": len([a for a in articles if a.status == "published"])},
            ],
        })
    finally:
        db.close()


async def api_admin_seo_page_mutate(request: Request):
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        pid = request.path_params.get("id")
        if request.method == "DELETE" and pid:
            p = db.query(PageSeo).filter(PageSeo.id == int(pid)).first()
            if not p:
                return JSONResponse({"error": "Page SEO record not found"}, status_code=404)
            route_path = p.route_path
            db.delete(p)
            record_audit(db, user, "Deleted Page SEO", "SEO", route_path, f"Deleted SEO override for {route_path}")
            db.commit()
            invalidate_seo_caches(cache)
            return JSONResponse({"deleted": True})
        body = await request.json()
        route_path = (body.get("route_path") or "/").strip()
        if not route_path.startswith("/"):
            route_path = "/" + route_path
        if route_path.startswith("/admin"):
            return JSONResponse({"error": "Admin routes cannot be configured for public indexing"}, status_code=400)
        p = db.query(PageSeo).filter(PageSeo.id == int(pid)).first() if pid else db.query(PageSeo).filter(PageSeo.route_path == route_path).first()
        if not p:
            p = PageSeo(route_path=route_path, page_name=body.get("page_name") or route_path)
            db.add(p)
        field_map = {
            "page_name": "page_name",
            "seo_title": "seo_title",
            "seo_description": "meta_description",
            "seo_keywords": "keywords",
            "canonical_url": "canonical_url",
            "og_image": "og_image",
            "robots": "robots_directive",
            "h1_text": "h1_title",
            "schema_type": "schema_type",
        }
        for api_fld, col_fld in field_map.items():
            if api_fld in body and body[api_fld] is not None:
                setattr(p, col_fld, str(body[api_fld]).strip())
        p.updated_at = utc_now_iso()
        record_audit(db, user, "Updated Page SEO", "SEO", p.route_path, f"Saved SEO metadata for {p.route_path}")
        db.commit()
        invalidate_seo_caches(cache)
        db.refresh(p)
        return JSONResponse({"id": p.id, "route_path": p.route_path, "seo_title": p.seo_title, "seo_description": p.meta_description})
    finally:
        db.close()


async def api_admin_seo_redirects(request: Request):
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        if request.method == "GET":
            rows = db.query(SeoRedirect).order_by(desc(SeoRedirect.id)).all()
            return JSONResponse([{"id": r.id, "source_path": r.source_path, "target_path": r.target_path, "status_code": r.status_code, "is_active": r.is_active, "hit_count": r.hits, "notes": r.notes} for r in rows])
        body = await request.json()
        src = (body.get("source_path") or "").strip()
        tgt = (body.get("target_path") or "/").strip()
        code = int(body.get("status_code") or 301)
        if not src:
            return JSONResponse({"error": "Source path is required"}, status_code=400)
        if not src.startswith("/"):
            src = "/" + src
        if src == tgt:
            return JSONResponse({"error": "Source and target paths cannot be identical"}, status_code=400)
        if db.query(SeoRedirect).filter(SeoRedirect.source_path == src).first():
            return JSONResponse({"error": f"Redirect for '{src}' already exists"}, status_code=409)
        r = SeoRedirect(source_path=src, target_path=tgt, status_code=code if code in (301, 302, 410) else 301, is_active=bool(body.get("is_active", True)), notes=body.get("notes") or "")
        db.add(r)
        record_audit(db, user, "Created SEO Redirect", "SEO", src, f"{code} redirect {src} -> {tgt}")
        db.commit()
        invalidate_seo_caches(cache)
        db.refresh(r)
        return JSONResponse({"id": r.id, "source_path": r.source_path, "target_path": r.target_path, "status_code": r.status_code, "is_active": r.is_active}, status_code=201)
    finally:
        db.close()


async def api_admin_seo_redirect_mutate(request: Request):
    rid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        r = db.query(SeoRedirect).filter(SeoRedirect.id == rid).first()
        if not r:
            return JSONResponse({"error": "Redirect rule not found"}, status_code=404)
        if request.method == "DELETE":
            src = r.source_path
            db.delete(r)
            record_audit(db, user, "Deleted SEO Redirect", "SEO", src, f"Removed redirect {src}")
            db.commit()
            invalidate_seo_caches(cache)
            return JSONResponse({"deleted": True})
        body = await request.json()
        for fld in ["source_path", "target_path", "notes"]:
            if fld in body and body[fld] is not None:
                setattr(r, fld, str(body[fld]).strip())
        if "status_code" in body and body["status_code"] in (301, 302, 410):
            r.status_code = int(body["status_code"])
        if "is_active" in body:
            r.is_active = bool(body["is_active"])
        db.commit()
        invalidate_seo_caches(cache)
        return JSONResponse({"id": r.id, "source_path": r.source_path, "target_path": r.target_path, "status_code": r.status_code, "is_active": r.is_active})
    finally:
        db.close()


async def api_admin_seo_audit(request: Request):
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        result = run_seo_audit(db, triggered_by=user.full_name if user else "Administrator")
        record_audit(db, user, "Ran SEO Audit", "SEO", f"SCORE-{result['score']}", f"Audit score {result['score']}/100 ({result['critical_count']} critical, {result['warning_count']} warnings)")
        db.commit()
        return JSONResponse(result)
    finally:
        db.close()


async def api_admin_blog_crud(request: Request):
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        aid = request.path_params.get("id")
        if request.method == "GET":
            rows = db.query(BlogArticle).order_by(desc(BlogArticle.id)).all()
            return JSONResponse([_serialize_blog(r) for r in rows])
        if request.method == "DELETE" and aid:
            a = db.query(BlogArticle).filter(BlogArticle.id == int(aid)).first()
            if not a:
                return JSONResponse({"error": "Article not found"}, status_code=404)
            title = a.title
            db.delete(a)
            record_audit(db, user, "Deleted Blog Article", "Blog", f"BLOG-{aid}", f"Deleted '{title}'")
            db.commit()
            invalidate_seo_caches(cache)
            return JSONResponse({"deleted": True})
        body = await request.json()
        if request.method == "PUT" and aid:
            a = db.query(BlogArticle).filter(BlogArticle.id == int(aid)).first()
            if not a:
                return JSONResponse({"error": "Article not found"}, status_code=404)
        else:
            title = (body.get("title") or "").strip()
            if not title:
                return JSONResponse({"error": "Article title is required"}, status_code=400)
            slug = _slugify(body.get("slug") or title)
            if db.query(BlogArticle).filter(BlogArticle.slug == slug).first():
                slug = f"{slug}-{uuid.uuid4().hex[:4]}"
            a = BlogArticle(title=title, slug=slug, published_at=utc_now_iso())
            db.add(a)
        blog_field_map = {
            "title": "title",
            "excerpt": "excerpt",
            "content_html": "content",
            "featured_image": "featured_image",
            "image_alt": "featured_image_alt",
            "category": "category",
            "author_name": "author_name",
            "author_role": "author_role",
            "seo_title": "seo_title",
            "seo_description": "seo_description",
            "canonical_url": "canonical_url",
            "status": "status",
        }
        for api_fld, col_fld in blog_field_map.items():
            if api_fld in body and body[api_fld] is not None:
                setattr(a, col_fld, str(body[api_fld]))
        if "slug" in body and body["slug"] and request.method == "PUT":
            new_slug = _slugify(body["slug"])
            if new_slug and not db.query(BlogArticle).filter(BlogArticle.slug == new_slug, BlogArticle.id != a.id).first():
                a.slug = new_slug
        if "tags" in body and isinstance(body["tags"], list):
            a.tags_json = json.dumps(body["tags"])
        if not a.seo_title:
            a.seo_title = f"{a.title} | Global Weighing Equipments Ltd"
        if not a.seo_description:
            a.seo_description = (a.excerpt or "")[:160]
        a.updated_at = utc_now_iso()
        record_audit(db, user, "Saved Blog Article", "Blog", a.slug, f"Saved '{a.title}' ({a.status})")
        db.commit()
        invalidate_seo_caches(cache)
        db.refresh(a)
        return JSONResponse(_serialize_blog(a), status_code=201 if request.method == "POST" else 200)
    finally:
        db.close()


async def api_public_products_list(request: Request):
    db = SessionLocal()
    try:
        q = (request.query_params.get("q") or "").strip().lower()
        cat = (request.query_params.get("category") or "").strip().lower()
        products = db.query(Product).filter(Product.status == "published").order_by(desc(Product.id)).all()
        results = []
        for p in products:
            if cat and cat != "all":
                cslug = p.category.slug.lower() if p.category else ""
                if cslug != cat and str(p.category_id) != cat:
                    continue
            if q:
                haystack = f"{p.name} {p.sku} {p.short_description} {p.capacity_label}".lower()
                if q not in haystack:
                    continue
            results.append(serialize_public_product(p))
        return JSONResponse({"items": results, "total": len(results)})
    finally:
        db.close()


async def api_public_order_track(request: Request):
    raw_query = (request.path_params.get("order_number") or "").strip()
    order_ref = raw_query.upper()
    verify_param = (
        request.query_params.get("verify")
        or request.query_params.get("email")
        or request.query_params.get("phone")
        or ""
    ).strip()
    db = SessionLocal()
    try:
        # Match by Order Number, Tracking Number, Payment Reference, numeric suffix (e.g. "1001"), Email, or Phone
        o = (
            db.query(Order)
            .filter(
                (func.upper(Order.order_number) == order_ref)
                | (func.upper(Order.tracking_number) == order_ref)
                | (func.upper(Order.payment_reference) == order_ref)
            )
            .order_by(desc(Order.id))
            .first()
        )
        if not o and order_ref.isdigit():
            o = (
                db.query(Order)
                .filter(Order.order_number.ilike(f"%-{order_ref}"))
                .order_by(desc(Order.id))
                .first()
            )
        if not o and "@" in raw_query:
            o = (
                db.query(Order)
                .filter(func.lower(Order.customer_email) == raw_query.lower())
                .order_by(desc(Order.id))
                .first()
            )
        if not o:
            q_digits = re.sub(r"\D", "", raw_query)[-9:]
            if len(q_digits) >= 7:
                for cand in db.query(Order).order_by(desc(Order.id)).all():
                    if re.sub(r"\D", "", cand.customer_phone or "")[-9:] == q_digits:
                        o = cand
                        break
        if not o:
            return JSONResponse(
                {"error": "No matching order found for that Order #, Tracking #, Phone, or Email."},
                status_code=404,
            )
        pub = serialize_public_order(o)
        # Never expose internal payment gateway referenceId on public tracking
        pub.pop("payment_reference", None)
        norm_digits = lambda s: re.sub(r"\D", "", s or "")[-9:]
        is_verified = bool(
            (verify_param and (
                (o.customer_email and verify_param.lower() == o.customer_email.lower())
                or (norm_digits(verify_param) and norm_digits(verify_param) == norm_digits(o.customer_phone))
            ))
            or ("@" in raw_query and o.customer_email and raw_query.lower() == o.customer_email.lower())
            or (len(re.sub(r"\D", "", raw_query)[-9:]) >= 7 and norm_digits(raw_query) == norm_digits(o.customer_phone))
        )
        if not is_verified:
            parts = (o.customer_name or "Customer").split()
            pub["customer_name"] = " ".join(p[0] + "***" for p in parts if p)
            pub["customer_company"] = ""
            pub.pop("delivery_address", None)
        return JSONResponse(pub)
    finally:
        db.close()


async def api_public_order_create(request: Request):
    """Public storefront order placement — delegates to verified order creation and strips internal fields."""
    resp = await api_orders_list_or_create(request)
    if resp.status_code in (200, 201):
        data = json.loads(resp.body.decode())
        data.pop("internal_notes", None)
        for item in data.get("items", []):
            item.pop("cost_price", None)
        return JSONResponse(data, status_code=201)
    return resp


async def api_public_customer_account(request: Request):
    """Public customer self-service account lookup, optional registration & profile update."""
    body = await request.json()
    email = (body.get("email") or "").strip().lower()
    phone = (body.get("phone") or "").strip()
    action = (body.get("action") or "").strip().lower()
    db = SessionLocal()
    try:
        if not email or "@" not in email:
            return JSONResponse({"error": "Please enter a valid email address."}, status_code=400)
        cust = db.query(Customer).filter(Customer.email.ilike(email)).first()

        if action == "register":
            existing_orders_cnt = db.query(Order).filter(Order.customer_email.ilike(email)).count()
            if cust or existing_orders_cnt > 0:
                return JSONResponse(
                    {"error": "A profile or order history already exists for this email. Use 'Find My Orders' with your Order Reference."},
                    status_code=409,
                )
            full_name = (body.get("full_name") or "").strip()
            if not full_name:
                return JSONResponse({"error": "Full name is required to create a profile."}, status_code=400)
            cust = Customer(
                full_name=full_name,
                company_name=(body.get("company_name") or "").strip(),
                email=email,
                phone=phone or "",
                city=(body.get("city") or "Lusaka").strip(),
                province=(body.get("province") or "Lusaka Province").strip(),
                address=(body.get("address") or "").strip(),
                tpin=(body.get("tpin") or "").strip(),
                customer_group="Corporate" if (body.get("company_name") or "").strip() else "Retail",
                segment="New",
                created_at=utc_now_iso(),
            )
            db.add(cust)
            db.commit()
            db.refresh(cust)
        elif not cust:
            return JSONResponse(
                {
                    "error": "No orders or profile found matching those details. You can shop as a guest or create a profile below."
                },
                status_code=404,
            )
        else:
            # Verify caller identity via matching order_number OR registered phone number (prevents email-only PII scraping)
            verify_value = (
                body.get("verification")
                or body.get("order_number")
                or body.get("verify_phone")
                or (phone if action != "update_profile" else "")
                or ""
            ).strip()
            orders_for_cust = (
                db.query(Order)
                .filter(Order.customer_email.ilike(email))
                .order_by(desc(Order.id))
                .all()
            )
            norm_digits = lambda s: re.sub(r"\D", "", s or "")[-9:]
            verify_upper = verify_value.upper()
            order_match = any(
                (o.order_number or "").upper() == verify_upper for o in orders_for_cust
            ) if verify_upper else False
            # Only allow phone verification when the customer has 0 orders yet (newly registered profile);
            # once orders exist, require a matching order_number to prevent pre-order email squatting.
            phone_match = bool(
                len(orders_for_cust) == 0
                and norm_digits(verify_value)
                and norm_digits(cust.phone)
                and norm_digits(verify_value) == norm_digits(cust.phone)
            ) or bool(
                len(orders_for_cust) > 0
                and norm_digits(verify_value)
                and any(norm_digits(o.customer_phone) == norm_digits(verify_value) for o in orders_for_cust)
            )
            if not (order_match or phone_match):
                return JSONResponse(
                    {
                        "error": "Verification required: please enter your Order Reference (e.g. GWE-2026-1001) or the phone number on your profile."
                    },
                    status_code=401,
                )

        if action == "update_profile":
            if body.get("full_name"):
                cust.full_name = body["full_name"]
            if body.get("company_name") is not None:
                cust.company_name = body["company_name"]
            if body.get("phone"):
                cust.phone = body["phone"]
            if body.get("city"):
                cust.city = body["city"]
            if body.get("address") is not None:
                cust.address = body["address"]
            if body.get("tpin") is not None:
                cust.tpin = body["tpin"]
            db.commit()

        orders = db.query(Order).filter(Order.customer_email.ilike(email)).order_by(desc(Order.id)).all()
        return JSONResponse({
            "customer": {
                "full_name": cust.full_name,
                "company_name": cust.company_name,
                "email": cust.email,
                "phone": cust.phone,
                "city": cust.city,
                "province": cust.province,
                "address": cust.address,
                "tpin": cust.tpin,
                "customer_group": cust.customer_group,
                "orders_count": len(orders),
                "total_spent": cust.total_spent,
            },
            "orders": [serialize_public_order(o) for o in orders],
        })
    finally:
        db.close()


# ==========================================================================
# 8B. LIPILA PAYMENT GATEWAY ENDPOINTS (Collections, Status, Webhooks, Balance)
# ==========================================================================
def _apply_lipila_settlement_to_order(db, reference_id: str, status_str: str, payment_type: str = "", external_id: str = "", message: str = ""):
    """Updates PaymentTransaction + Order + Timeline + Notification when Lipila confirms or fails a payment."""
    tx = db.query(PaymentTransaction).filter(PaymentTransaction.transaction_ref == reference_id).first()
    order = db.query(Order).filter(Order.payment_reference == reference_id).first()
    if not order and tx:
        order = db.query(Order).filter(Order.id == tx.order_id).first()

    normalized = (status_str or "").strip().lower()
    now_iso = utc_now_iso()

    if normalized in ("successful", "success", "paid", "completed"):
        if order and order.payment_status == "Paid":
            return order, tx
        if tx:
            tx.status = "Verified"
            tx.verified_by = f"Lipila Webhook ({external_id or payment_type or 'Verified'})"
        if order:
            order.payment_status = "Paid"
            if order.order_status in ("Pending Payment", "Payment Failed"):
                order.order_status = "Confirmed"
            tl = json.loads(order.timeline_json or "[]")
            tl.append({
                "status": "Payment Confirmed (Lipila)",
                "timestamp": now_iso,
                "actor": "Lipila Payment Gateway",
                "note": f"{payment_type or order.payment_method} confirmed | External ID: {external_id or reference_id} | {message or 'Payment completed successfully.'}",
            })
            order.timeline_json = json.dumps(tl)
            order.updated_at = now_iso
            if getattr(order, "campaign_id", None):
                mc_hit = db.query(MarketingCampaign).filter(MarketingCampaign.id == order.campaign_id).first()
                if mc_hit:
                    mc_hit.conversions = (mc_hit.conversions or 0) + 1
                    mc_hit.revenue_zmw = round(float(mc_hit.revenue_zmw or 0.0) + float(order.total_amount or 0.0), 2)
            db.add(
                Notification(
                    category="payment",
                    severity="success",
                    title=f"Lipila Payment Confirmed — {order.order_number}",
                    message=f"ZMW {order.total_amount:,.2f} collected via Lipila ({payment_type or order.payment_method}).",
                    link="/?tab=payments",
                    is_read=False,
                )
            )
            record_audit(db, None, "Lipila Payment Confirmed", "Payments", order.order_number, f"Ref: {reference_id} | ExtID: {external_id}")
    elif normalized in ("failed", "cancelled", "rejected", "expired", "timeout"):
        if order and order.payment_status in ("Paid", "Failed"):
            return order, tx
        _, friendly_msg = classify_lipila_failure(message, status_str)
        if tx:
            tx.status = "Failed"
            tx.verified_by = f"Lipila Callback ({message or status_str or 'Failed'})"
        if order:
            order.payment_status = "Failed"
            if order.order_status == "Pending Payment":
                order.order_status = "Payment Failed"
            # Restore reserved stock so failed/cancelled attempts do not hold inventory
            for oi in db.query(OrderItem).filter(OrderItem.order_id == order.id).all():
                prod = db.query(Product).filter(Product.id == oi.product_id).first()
                if prod:
                    prev_stock = prod.stock_quantity
                    prod.stock_quantity = prev_stock + oi.quantity
                    _sync_warehouse_stock(db, prod.id, 1, oi.quantity)
                    db.add(
                        InventoryMovement(
                            product_id=prod.id,
                            warehouse_id=1,
                            movement_type="order_restoration",
                            quantity_change=oi.quantity,
                            previous_quantity=prev_stock,
                            new_quantity=prod.stock_quantity,
                            reason=f"Restored after failed payment on Order {order.order_number}",
                            reference=order.order_number,
                            performed_by="Lipila Payment Gateway",
                        )
                    )
            tl = json.loads(order.timeline_json or "[]")
            tl.append({
                "status": "Payment Failed (Lipila)",
                "timestamp": now_iso,
                "actor": "Lipila Payment Gateway",
                "note": friendly_msg,
            })
            order.timeline_json = json.dumps(tl)
            order.updated_at = now_iso
            record_audit(db, None, "Lipila Payment Failed", "Payments", order.order_number, f"Ref: {reference_id} | Reason: {message or status_str}")

    db.commit()
    if normalized in ("successful", "success", "paid", "completed") and order:
        try:
            send_order_confirmation_email(db, order)
            send_payment_receipt_email(
                db,
                order,
                payment_reference=reference_id,
                external_id=external_id,
                payment_method=payment_type or order.payment_method,
            )
        except Exception:
            pass
    elif normalized in ("failed", "cancelled", "rejected", "expired", "timeout") and order:
        _, friendly_msg = classify_lipila_failure(message, status_str)
        try:
            send_payment_failed_email(db, order, reason=friendly_msg)
        except Exception:
            pass
    return order, tx


async def api_public_lipila_status(request: Request):
    """Polls Lipila collection status by referenceId and synchronizes Order & PaymentTransaction."""
    reference_id = (request.path_params.get("reference_id") or "").strip()
    db = SessionLocal()
    try:
        order = db.query(Order).filter(Order.payment_reference == reference_id).first()
        if not order:
            return JSONResponse({"error": "Transaction reference not found"}, status_code=404)

        # If already Paid or Failed locally (via webhook), return immediately
        if order.payment_status == "Paid":
            return JSONResponse({
                "referenceId": reference_id,
                "order_number": order.order_number,
                "tracking_number": order.tracking_number,
                "status": "Successful",
                "payment_status": "Paid",
                "order_status": order.order_status,
                "message": "Payment completed and verified via Lipila.",
            })

        if order.payment_status == "Failed":
            tl = json.loads(order.timeline_json or "[]")
            last_note = next((item.get("note", "") for item in reversed(tl) if "Failed" in (item.get("status") or "")), "")
            failure_code, friendly_msg = classify_lipila_failure(last_note, "Failed")
            return JSONResponse({
                "referenceId": reference_id,
                "order_number": order.order_number,
                "status": "Failed",
                "payment_status": "Failed",
                "order_status": order.order_status,
                "failure_code": failure_code,
                "message": friendly_msg,
            })

        lipila = get_lipila_client(db)
        status_resp = lipila.check_collection_status(reference_id)
        remote_status = status_resp.get("status", "Pending")
        remote_norm = (remote_status or "").strip().lower()

        if remote_norm in ("successful", "success", "paid", "completed"):
            # Verify currency & amount against order total before marking Paid
            resp_currency = (status_resp.get("currency") or "ZMW").upper()
            if resp_currency != "ZMW":
                return JSONResponse({"error": "Invalid payment currency"}, status_code=400)
            if status_resp.get("amount") is not None:
                try:
                    paid_amt = float(status_resp.get("amount"))
                    if paid_amt + 0.01 < float(order.total_amount or 0):
                        record_audit(
                            db,
                            None,
                            "Lipila Status Check Underpayment Blocked",
                            "Security / Payments",
                            order.order_number,
                            f"Expected {order.total_amount}, received {paid_amt}",
                        )
                        db.commit()
                        return JSONResponse({"error": "Payment amount does not match order total"}, status_code=400)
                except (TypeError, ValueError):
                    return JSONResponse({"error": "Invalid payment amount"}, status_code=400)

        if remote_norm in (
            "successful",
            "success",
            "paid",
            "completed",
            "failed",
            "cancelled",
            "rejected",
            "expired",
            "timeout",
        ):
            _apply_lipila_settlement_to_order(
                db,
                reference_id=reference_id,
                status_str=remote_status,
                payment_type=status_resp.get("paymentType", ""),
                external_id=status_resp.get("externalId", ""),
                message=status_resp.get("message", ""),
            )
            db.refresh(order)

        failure_code = None
        friendly_msg = status_resp.get("message") or "Awaiting customer PIN confirmation."
        if order.payment_status == "Failed":
            failure_code, friendly_msg = classify_lipila_failure(status_resp.get("message", ""), remote_status)
        elif order.payment_status == "Paid":
            friendly_msg = "Payment completed and verified via Lipila."

        return JSONResponse({
            "referenceId": reference_id,
            "order_number": order.order_number,
            "tracking_number": order.tracking_number if order.payment_status == "Paid" else None,
            "status": remote_status,
            "payment_status": order.payment_status,
            "order_status": order.order_status,
            "failure_code": failure_code,
            "paymentType": status_resp.get("paymentType") or order.payment_method,
            "externalId": status_resp.get("externalId"),
            "message": friendly_msg,
        })
    finally:
        db.close()


async def api_public_order_receipt_pdf(request: Request):
    """Downloads the official PDF Payment Receipt for a paid order (requires matching payment reference)."""
    order_number = (request.path_params.get("order_number") or "").strip()
    ref_param = (request.query_params.get("ref") or "").strip()
    db = SessionLocal()
    try:
        order = (
            db.query(Order)
            .options(joinedload(Order.items))
            .filter(Order.order_number == order_number)
            .first()
        )
        if not order:
            return JSONResponse({"error": "Order not found"}, status_code=404)
        if not ref_param or ref_param != (order.payment_reference or ""):
            return JSONResponse({"error": "Valid payment reference required"}, status_code=403)
        if order.payment_status != "Paid":
            return JSONResponse({"error": "Official PDF receipt is only issued after payment confirmation."}, status_code=400)
        from services.receipt_pdf import generate_official_receipt_pdf
        pdf_bytes = generate_official_receipt_pdf(
            order,
            payment_reference=order.payment_reference or "",
            payment_method=order.payment_method or "",
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="Official-Receipt-{order.order_number}.pdf"',
                "Cache-Control": "no-store",
            },
        )
    finally:
        db.close()


async def api_public_datasheet_pdf(request: Request):
    """Generates and returns a branded A4 PDF Technical Datasheet for any product."""
    body = await request.json()
    from services.datasheet_pdf import generate_product_datasheet_pdf
    pdf_bytes = generate_product_datasheet_pdf(body or {})
    raw_name = (body or {}).get("modelCode") or (body or {}).get("id") or (body or {}).get("title") or "product"
    safe_slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", str(raw_name)).strip("-").lower() or "product"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_slug}-datasheet.pdf"',
            "Cache-Control": "no-store",
        },
    )


async def api_public_lipila_sandbox_complete(request: Request):
    """Completes a Local Sandbox Simulator payment when no live Lipila API key is configured yet (dev/sandbox only)."""
    if (os.getenv("ENV") or "development").lower() == "production":
        return JSONResponse({"error": "Disabled in production"}, status_code=403)
    reference_id = (request.path_params.get("reference_id") or "").strip()
    db = SessionLocal()
    try:
        lipila = get_lipila_client(db)
        if lipila.is_live_configured:
            return JSONResponse({"error": "Live/Sandbox Lipila API key is active; confirm on phone or card checkout."}, status_code=400)
        order = db.query(Order).filter(Order.payment_reference == reference_id).first()
        if not order:
            return JSONResponse({"error": "Transaction reference not found"}, status_code=404)
        order, _ = _apply_lipila_settlement_to_order(
            db,
            reference_id=reference_id,
            status_str="Successful",
            payment_type=order.payment_method,
            external_id=f"SBX-{uuid.uuid4().hex[:8].upper()}",
            message="Simulated payment confirmed in Local Sandbox mode.",
        )
        return JSONResponse({
            "referenceId": reference_id,
            "order_number": order.order_number,
            "status": "Successful",
            "payment_status": order.payment_status,
            "order_status": order.order_status,
            "message": "Sandbox payment confirmed! Order marked as Paid.",
        })
    finally:
        db.close()


async def api_public_lipila_webhook(request: Request):
    """
    Production Lipila Outbound Webhook Receiver (/api/v1/public/webhooks/lipila)
    - Verifies HMAC-SHA256 signature on raw request bytes
    - Enforces 5-minute replay attack window
    - Enforces 24-hour idempotency using webhook-id
    """
    raw_body = await request.body()
    webhook_id = request.headers.get("webhook-id", "")
    webhook_timestamp = request.headers.get("webhook-timestamp", "")
    webhook_signature = request.headers.get("webhook-signature", "")

    db = SessionLocal()
    try:
        cfg = get_lipila_config(db)
        is_valid, reason = verify_lipila_webhook_signature(
            raw_body=raw_body,
            webhook_id=webhook_id,
            webhook_timestamp=webhook_timestamp,
            webhook_signature=webhook_signature,
            secret_b64=cfg["webhook_secret"],
        )
        if not is_valid:
            record_audit(db, None, "Lipila Webhook Rejected", "Security / Webhooks", webhook_id or "unknown", reason)
            db.commit()
            return JSONResponse({"error": reason, "verified": False}, status_code=401)

        # Idempotency check (24h TTL)
        idem_key = f"lipila_webhook:{webhook_id}"
        if cache.get(idem_key):
            return JSONResponse({"received": True, "idempotent_duplicate": True, "webhook_id": webhook_id})

        payload = json.loads(raw_body.decode("utf-8"))
        ref_id = payload.get("referenceId") or payload.get("identifier") or ""
        status_str = payload.get("status") or ""
        payment_type = payload.get("paymentType") or ""
        external_id = payload.get("externalId") or ""
        message = payload.get("message") or ""

        # Verify webhook currency & amount against order total before settling as Paid
        wh_currency = (payload.get("currency") or "ZMW").upper()
        if wh_currency != "ZMW":
            record_audit(db, None, "Lipila Webhook Currency Mismatch", "Security / Webhooks", webhook_id or ref_id, f"Unexpected currency: {wh_currency}")
            db.commit()
            return JSONResponse({"error": "Invalid payment currency"}, status_code=400)
        if payload.get("amount") is not None and (status_str or "").lower() in ("successful", "success", "paid", "completed"):
            target_order = db.query(Order).filter(Order.payment_reference == ref_id).first()
            if target_order:
                try:
                    paid_amt = float(payload.get("amount"))
                    if paid_amt + 0.01 < float(target_order.total_amount or 0):
                        record_audit(
                            db,
                            None,
                            "Lipila Webhook Underpayment Blocked",
                            "Security / Webhooks",
                            target_order.order_number,
                            f"Expected {target_order.total_amount}, received {paid_amt}",
                        )
                        db.commit()
                        return JSONResponse({"error": "Payment amount does not match order total"}, status_code=400)
                except (TypeError, ValueError):
                    return JSONResponse({"error": "Invalid payment amount"}, status_code=400)

        order, _ = _apply_lipila_settlement_to_order(
            db,
            reference_id=ref_id,
            status_str=status_str,
            payment_type=payment_type,
            external_id=external_id,
            message=message,
        )
        cache.set(idem_key, {"processed_at": utc_now_iso(), "referenceId": ref_id}, ttl=86400)
        return JSONResponse({
            "received": True,
            "verified": True,
            "webhook_id": webhook_id,
            "referenceId": ref_id,
            "order_number": order.order_number if order else None,
            "order_status": order.order_status if order else None,
            "payment_status": order.payment_status if order else None,
        })
    finally:
        db.close()


async def api_admin_lipila_config(request: Request):
    db = SessionLocal()
    try:
        if request.method == "GET":
            cfg = get_lipila_config(db)
            client = LipilaClient(cfg)
            return JSONResponse({
                "environment": cfg["environment"],
                "base_url": client.base_url,
                "is_live_configured": client.is_live_configured,
                "api_key_masked": mask_secret(cfg["api_key"]),
                "webhook_secret_masked": mask_secret(cfg["webhook_secret"]),
                "callback_url": cfg["callback_url"],
                "back_url": cfg["back_url"],
                "till_number": cfg["till_number"],
                "ussd_template": f"*488*{cfg['till_number']}*AMOUNT#",
                "supported_methods": ["MTN Money", "Airtel Money", "Zamtel Kwacha", "Visa / Mastercard / Amex"],
            })

        body = await request.json()
        user, err = check_admin_access(request, db, ["*"])
        if err is not None:
            return JSONResponse({"error": "Only a Super Administrator can modify Lipila payment gateway credentials"}, status_code=403)
        current = get_lipila_config(db)
        updated = {
            "environment": (body.get("environment") or current["environment"]).lower(),
            "api_key": body["api_key"].strip() if body.get("api_key") else current["api_key"],
            "webhook_secret": body["webhook_secret"].strip() if body.get("webhook_secret") else current["webhook_secret"],
            "callback_url": (body.get("callback_url") or current["callback_url"]).strip(),
            "back_url": (body.get("back_url") or current["back_url"]).strip(),
            "till_number": (body.get("till_number") or current["till_number"]).strip(),
        }
        row = db.query(StoreSetting).filter(StoreSetting.setting_key == "lipila_gateway").first()
        if row:
            row.setting_value_json = json.dumps(updated)
            row.updated_at = utc_now_iso()
        else:
            db.add(StoreSetting(setting_key="lipila_gateway", setting_group="payments", setting_value_json=json.dumps(updated)))
        record_audit(db, user, "Updated Lipila Gateway Config", "Payments / Lipila", updated["environment"], f"Env: {updated['environment']} | Till: {updated['till_number']}")
        db.commit()
        return JSONResponse({"success": True, "environment": updated["environment"], "api_key_masked": mask_secret(updated["api_key"])})
    finally:
        db.close()


async def api_admin_lipila_balance(request: Request):
    db = SessionLocal()
    try:
        client = get_lipila_client(db)
        return JSONResponse(client.get_wallet_balance())
    finally:
        db.close()


async def api_admin_lipila_simulate_callback(request: Request):
    """Generates a cryptographically signed HMAC-SHA256 Lipila webhook in sandbox/dev (Super Admin only; disabled in production)."""
    if (os.getenv("ENV") or "development").lower() == "production":
        return JSONResponse({"error": "Webhook simulation is disabled in production"}, status_code=403)
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db, ["*"])
        if err is not None:
            return JSONResponse({"error": "Only a Super Administrator can run sandbox webhook simulation"}, status_code=403)
    finally:
        db.close()
    body = await request.json()
    reference_id = (body.get("reference_id") or "").strip()
    target_status = body.get("status") or "Successful"
    db = SessionLocal()
    try:
        cfg = get_lipila_config(db)
        order = db.query(Order).filter(Order.payment_reference == reference_id).first()
        if not order:
            return JSONResponse({"error": "Order with that Lipila referenceId not found"}, status_code=404)

        webhook_id = str(uuid.uuid4())
        webhook_ts = str(int(time.time()))
        payload_dict = {
            "referenceId": reference_id,
            "currency": "ZMW",
            "amount": order.total_amount,
            "accountNumber": normalize_zambia_phone(order.customer_phone),
            "status": target_status,
            "paymentType": "MtnMoney" if "mtn" in order.payment_method.lower() else ("AirtelMoney" if "airtel" in order.payment_method.lower() else "Card"),
            "type": "Collection",
            "ipAddress": "102.89.34.10",
            "identifier": f"LPLTXN-{uuid.uuid4().hex[:10].upper()}",
            "externalId": f"MP{time.strftime('%y%m%d')}.{uuid.uuid4().hex[:6].upper()}",
            "message": "Payment completed successfully." if target_status == "Successful" else "User didn't enter the pin.",
            "narration": f"Global Weighing Order {order.order_number}",
        }
        raw_bytes = json.dumps(payload_dict, separators=(",", ":")).encode("utf-8")
        sig = build_lipila_webhook_signature(webhook_id, webhook_ts, raw_bytes, cfg["webhook_secret"])

        # Verify through the exact same HMAC-SHA256 verification function
        ok, reason = verify_lipila_webhook_signature(raw_bytes, webhook_id, webhook_ts, sig, cfg["webhook_secret"])
        if not ok:
            return JSONResponse({"error": reason}, status_code=400)

        order, _ = _apply_lipila_settlement_to_order(
            db,
            reference_id=reference_id,
            status_str=target_status,
            payment_type=payload_dict["paymentType"],
            external_id=payload_dict["externalId"],
            message=payload_dict["message"],
        )
        return JSONResponse({
            "simulated_webhook_verified": True,
            "webhook_id": webhook_id,
            "signature_preview": sig[:24] + "...",
            "order_number": order.order_number,
            "payment_status": order.payment_status,
            "order_status": order.order_status,
        })
    finally:
        db.close()


# ==========================================================================
# 8C. CATEGORY, BRAND, SUPPLIER & PURCHASE ORDER EDIT / DELETE / GRN ENDPOINTS
# ==========================================================================
async def api_category_mutate(request: Request):
    cid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        c = db.query(Category).filter(Category.id == cid).first()
        if not c:
            return JSONResponse({"error": "Category not found"}, status_code=404)
        if request.method == "DELETE":
            linked = db.query(Product).filter(Product.category_id == cid).count()
            if linked > 0:
                return JSONResponse(
                    {"error": f"Cannot delete '{c.name}' while {linked} product(s) are assigned to it. Reassign those products first."},
                    status_code=409,
                )
            name = c.name
            db.delete(c)
            record_audit(db, user, "Deleted Category", "Categories", f"CAT-{cid}", f"Deleted category '{name}'")
            db.commit()
            invalidate_seo_caches(cache)
            return JSONResponse({"deleted": True, "id": cid})
        body = await request.json()
        if "name" in body and body["name"] is not None:
            new_name = body["name"].strip()
            if not new_name:
                return JSONResponse({"error": "Category name cannot be empty"}, status_code=400)
            c.name = new_name
        if "slug" in body and body["slug"] is not None:
            new_slug = _slugify(body["slug"])
            if not new_slug:
                return JSONResponse({"error": "Valid slug is required"}, status_code=400)
            dup = db.query(Category).filter(Category.slug == new_slug, Category.id != cid).first()
            if dup:
                return JSONResponse({"error": f"Category slug '{new_slug}' is already in use"}, status_code=409)
            c.slug = new_slug
        for field in ["description", "image", "seo_title", "seo_description", "seo_keywords", "image_alt", "canonical_url"]:
            if field in body and body[field] is not None:
                setattr(c, field, body[field])
        if "is_visible" in body:
            c.is_visible = bool(body["is_visible"])
        if "display_order" in body and body["display_order"] is not None:
            c.display_order = int(body["display_order"])
        record_audit(db, user, "Updated Category", "Categories", f"CAT-{cid}", f"Updated '{c.name}'")
        db.commit()
        invalidate_seo_caches(cache)
        return JSONResponse({"id": c.id, "name": c.name, "slug": c.slug, "description": c.description, "is_visible": c.is_visible})
    finally:
        db.close()


async def api_brand_mutate(request: Request):
    bid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        b = db.query(Brand).filter(Brand.id == bid).first()
        if not b:
            return JSONResponse({"error": "Brand not found"}, status_code=404)
        if request.method == "DELETE":
            linked = db.query(Product).filter(Product.brand_id == bid).count()
            if linked > 0:
                return JSONResponse(
                    {"error": f"Cannot delete '{b.name}' while {linked} product(s) are assigned to it. Reassign those products first."},
                    status_code=409,
                )
            name = b.name
            db.delete(b)
            record_audit(db, user, "Deleted Brand", "Brands", f"BRD-{bid}", f"Deleted brand '{name}'")
            db.commit()
            return JSONResponse({"deleted": True, "id": bid})
        body = await request.json()
        if "name" in body and body["name"] is not None:
            new_name = body["name"].strip()
            if not new_name:
                return JSONResponse({"error": "Brand name cannot be empty"}, status_code=400)
            b.name = new_name
        if "slug" in body and body["slug"] is not None:
            new_slug = _slugify(body["slug"])
            if not new_slug:
                return JSONResponse({"error": "Valid slug is required"}, status_code=400)
            dup = db.query(Brand).filter(Brand.slug == new_slug, Brand.id != bid).first()
            if dup:
                return JSONResponse({"error": f"Brand slug '{new_slug}' is already in use"}, status_code=409)
            b.slug = new_slug
        for field in ["description", "country_origin", "logo"]:
            if field in body and body[field] is not None:
                setattr(b, field, body[field])
        if "is_visible" in body:
            b.is_visible = bool(body["is_visible"])
        record_audit(db, user, "Updated Brand", "Brands", f"BRD-{bid}", f"Updated '{b.name}'")
        db.commit()
        return JSONResponse({"id": b.id, "name": b.name, "country_origin": b.country_origin, "description": b.description, "is_visible": b.is_visible})
    finally:
        db.close()


async def api_supplier_mutate(request: Request):
    sid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        s = db.query(Supplier).filter(Supplier.id == sid).first()
        if not s:
            return JSONResponse({"error": "Supplier not found"}, status_code=404)
        if request.method == "DELETE":
            linked_pos = db.query(PurchaseOrder).filter(PurchaseOrder.supplier_id == sid).count()
            if linked_pos > 0:
                return JSONResponse(
                    {"error": f"Cannot delete supplier '{s.name}' with {linked_pos} existing Purchase Order(s). Mark as Inactive instead."},
                    status_code=409,
                )
            name = s.name
            db.delete(s)
            record_audit(db, user, "Deleted Supplier", "Suppliers", f"SUP-{sid}", f"Deleted supplier '{name}'")
            db.commit()
            return JSONResponse({"deleted": True, "id": sid})
        body = await request.json()
        if "name" in body and body["name"] is not None:
            new_name = body["name"].strip()
            if not new_name:
                return JSONResponse({"error": "Supplier name cannot be empty"}, status_code=400)
            s.name = new_name
        for field in ["contact_person", "email", "phone", "country", "category_supplied", "status"]:
            if field in body and body[field] is not None:
                setattr(s, field, body[field])
        if "lead_time_days" in body and body["lead_time_days"] is not None:
            lead_days = int(body["lead_time_days"])
            if lead_days < 1:
                return JSONResponse({"error": "Lead time must be at least 1 day"}, status_code=400)
            s.lead_time_days = lead_days
        record_audit(db, user, "Updated Supplier", "Suppliers", f"SUP-{sid}", f"Updated '{s.name}'")
        db.commit()
        return JSONResponse({"id": s.id, "name": s.name, "email": s.email, "country": s.country, "status": s.status})
    finally:
        db.close()


async def api_purchase_order_mutate(request: Request):
    poid = int(request.path_params["id"])
    db = SessionLocal()
    try:
        user = get_current_user(request, db)
        po = db.query(PurchaseOrder).filter(PurchaseOrder.id == poid).first()
        if not po:
            return JSONResponse({"error": "Purchase Order not found"}, status_code=404)
        if request.method == "DELETE":
            if po.status == "received":
                return JSONResponse(
                    {"error": f"Cannot delete received Purchase Order {po.po_number} (GRN already applied to stock)"},
                    status_code=409,
                )
            num = po.po_number
            db.delete(po)
            record_audit(db, user, "Deleted Purchase Order", "Purchase Orders", num, f"Deleted PO {num}")
            db.commit()
            return JSONResponse({"deleted": True, "id": poid})
        body = await request.json()
        prev_status = (po.status or "").lower()
        new_status = (body.get("status") or po.status or "").lower()

        # Strict state-machine enforcement: received & cancelled are terminal states
        if prev_status == "received" and new_status != "received":
            return JSONResponse(
                {"error": f"PO {po.po_number} is already received and locked against rollback"},
                status_code=409,
            )
        if prev_status == "cancelled" and new_status != "cancelled":
            return JSONResponse(
                {"error": f"Cancelled PO {po.po_number} cannot be reopened or received"},
                status_code=409,
            )

        po.status = new_status
        if "expected_date" in body and body["expected_date"]:
            po.expected_date = body["expected_date"]
        if "notes" in body and body["notes"] is not None:
            po.notes = body["notes"]

        # When PO transitions ordered -> received (GRN), atomically increment Product AND WarehouseStock!
        if new_status == "received" and prev_status != "received":
            po_items = json.loads(po.items_json or "[]")
            for item in po_items:
                pid = item.get("product_id")
                qty = int(item.get("qty") or 0)
                if pid and qty > 0:
                    prod = db.query(Product).filter(Product.id == int(pid)).first()
                    if prod:
                        prev_q = prod.stock_quantity
                        prod.stock_quantity = prev_q + qty
                        _sync_warehouse_stock(db, prod.id, po.warehouse_id or 1, qty)
                        db.add(
                            InventoryMovement(
                                product_id=prod.id,
                                warehouse_id=po.warehouse_id or 1,
                                movement_type="receipt",
                                quantity_change=qty,
                                previous_quantity=prev_q,
                                new_quantity=prod.stock_quantity,
                                reason=f"Goods Received Note (GRN) from {po.po_number}",
                                reference=po.po_number,
                                performed_by=user.full_name if user else "Inventory Manager",
                            )
                        )
            record_audit(db, user, "Received PO Goods (GRN)", "Purchase Orders", po.po_number, f"Marked {po.po_number} received & updated stock")
        else:
            record_audit(db, user, f"Updated PO ({po.status})", "Purchase Orders", po.po_number, f"Status: {po.status}")

        db.commit()
        return JSONResponse({"id": po.id, "po_number": po.po_number, "status": po.status, "expected_date": po.expected_date})
    finally:
        db.close()


# ==========================================================================
# 9. CENTRALIZED ADMIN SECURITY, RBAC & ANTI-INDEXING MIDDLEWARE
# ==========================================================================
# Route-level RBAC permission matrix for all administrative API endpoints
ADMIN_ROUTE_PERMISSIONS = [
    ("/api/v1/auth/me", []),
    ("/api/v1/auth/logout", []),
    ("/api/v1/auth/2fa", []),
    ("/api/v1/notifications", ["dashboard.view"]),
    ("/api/v1/dashboard", ["dashboard.view"]),
    ("/api/v1/lipila", ["finance.manage", "payments.manage"]),
    ("/api/v1/purchase-orders", ["suppliers.manage", "inventory.manage"]),
    ("/api/v1/banners", ["banners.manage", "marketing.manage", "storefront.manage"]),
    ("/api/v1/marketing", ["marketing.manage", "promotions.manage", "banners.manage"]),
    ("/api/v1/inventory", ["inventory.manage", "products.manage"]),
    ("/api/v1/suppliers", ["suppliers.manage", "inventory.manage"]),
    ("/api/v1/products", ["products.manage", "inventory.manage"]),
    ("/api/v1/categories", ["products.manage", "storefront.manage"]),
    ("/api/v1/brands", ["products.manage", "storefront.manage"]),
    ("/api/v1/orders", ["orders.manage", "orders.view", "shipping.manage"]),
    ("/api/v1/payments", ["finance.manage", "payments.view", "payments.manage", "refunds.manage"]),
    ("/api/v1/customers", ["customers.manage", "customers.view"]),
    ("/api/v1/shipping", ["shipping.manage", "orders.manage"]),
    ("/api/v1/reviews", ["storefront.manage", "reviews.moderate", "reviews.manage", "marketing.manage"]),
    ("/api/v1/staff", ["staff.manage"]),
    ("/api/v1/settings", ["storefront.manage", "finance.manage", "taxes.manage"]),
    ("/api/v1/seo", ["storefront.manage", "marketing.manage", "products.manage"]),
    ("/api/v1/blog", ["storefront.manage", "marketing.manage"]),
    ("/api/v1/email-logs", ["storefront.manage", "orders.manage", "dashboard.view"]),
    ("/api/v1/uploads", ["banners.manage", "products.manage", "marketing.manage", "storefront.manage"]),
    ("/api/v1/media", ["banners.manage", "products.manage", "marketing.manage", "storefront.manage", "dashboard.view"]),
    ("/api/v1/reports", ["dashboard.view", "reports.view", "finance.manage", "orders.manage", "products.manage"]),
    ("/api/v1/saved-reports", ["dashboard.view", "reports.view", "finance.manage", "orders.manage"]),
    ("/api/v1/imports", ["products.manage", "inventory.manage", "customers.manage"]),
]

PUBLIC_OPEN_PATHS = {
    "/api/v1/auth/login",
    "/api/v1/auth/refresh",
    "/api/v1/auth/forgot-password",
    "/api/v1/auth/reset-password",
    "/api/v1/auth/accept-invite",
    "/api/v1/coupons/validate",
    "/api/v1/public/coupons/validate",
    "/api/v1/public/banners",
    "/api/v1/public/products",
    "/api/v1/public/categories",
    "/api/v1/public/orders",
    "/api/v1/public/shipping/zones",
    "/api/v1/public/customer/account",
}

PUBLIC_WRITE_RATE_LIMIT = 40  # max 40 public POST/lookup requests per minute per IP


class AdminSecurityAndRobotsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        path = request.url.path

        # 1. Never expose interactive API documentation (/docs, /redoc, /openapi.json) publicly
        if path in ("/docs", "/redoc", "/openapi.json", "/api/docs", "/api/openapi.json"):
            return JSONResponse(
                {"error": "API documentation is disabled in production for security."},
                status_code=404,
                headers={"X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet"},
            )

        if request.method == "OPTIONS":
            return await call_next(request)

        # 2. Allow public storefront endpoints (/api/v1/public/* and uploads) with application-layer rate limiting
        is_public_path = (
            path in PUBLIC_OPEN_PATHS
            or path.startswith("/api/v1/auth/invite/")
            or path.startswith("/api/v1/public/")
            or path.startswith("/uploads/")
            or path.startswith("/api/v1/media/presigned-")
            or (
                path.startswith("/api/v1/media/")
                and request.method == "GET"
                and not path.startswith("/api/v1/media/private/")
                and len(path.split("/")) == 6
                and not path.endswith("/metadata")
            )
            or (path == "/api/v1/shipping/zones" and request.method == "GET")
        )

        if is_public_path and path.startswith("/api/v1/public/") and (
            request.method != "GET" or "/orders/track/" in path
        ) and not path.startswith("/api/v1/public/webhooks/"):
            ip = get_client_ip(request)
            rl_key = f"pub_rl:{ip}:{int(time.time() // 60)}"
            cnt = int(cache.get(rl_key) or 0) + 1
            cache.set(rl_key, cnt, ttl=65)
            if cnt > PUBLIC_WRITE_RATE_LIMIT:
                return JSONResponse(
                    {"error": "Too many requests. Please try again in a minute."},
                    status_code=429,
                )

        # 3. Enforce strict authentication + RBAC on all administrative /api/v1/* endpoints
        if path.startswith("/api/v1/") and not is_public_path:
            db = SessionLocal()
            try:
                required_perms = None
                matched_route = False
                for prefix, perms in ADMIN_ROUTE_PERMISSIONS:
                    if path.startswith(prefix):
                        required_perms = perms
                        matched_route = True
                        break

                # Default-deny any unmapped administrative route
                if not matched_route:
                    return JSONResponse(
                        {"error": "403 Forbidden: Administrative endpoint has no access policy mapped."},
                        status_code=403,
                    )

                # Read-only orders.view cannot mutate orders
                if path.startswith("/api/v1/orders") and request.method != "GET":
                    required_perms = ["orders.manage", "shipping.manage"]

                user, err_resp = check_admin_access(request, db, required_perms)
                if err_resp is not None:
                    return err_resp
            finally:
                db.close()

        response = await call_next(request)

        # 4. Enforce anti-indexing & hardened security headers on all API & admin responses
        if not is_public_path or path.startswith("/api/v1/"):
            response.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive, nosnippet"
            if "Cache-Control" not in response.headers:
                response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        return response


# ==========================================================================
# DOCUMENT, EXPORT (PDF/XLSX/CSV/JSON/PRINT), SAVED REPORTS & IMPORT APIs
# ==========================================================================
async def api_report_export(request: Request):
    module = request.path_params.get("module", "overview")
    fmt = (request.query_params.get("format") or "pdf").strip().lower()
    range_key = request.query_params.get("range") or "all"
    start_date = request.query_params.get("start_date")
    end_date = request.query_params.get("end_date")
    should_save = (request.query_params.get("save") or "").lower() in ("1", "true", "yes")

    db = SessionLocal()
    try:
        mod_low = (module or "overview").strip().lower()
        export_perm_map = {
            "customers": ["customers.manage", "customers.view"],
            "customer-analytics": ["customers.manage", "customers.view"],
            "revenue": ["finance.manage", "payments.view", "payments.manage", "reports.view"],
            "financial": ["finance.manage", "payments.view", "payments.manage", "reports.view"],
            "financial-reports": ["finance.manage", "payments.view", "payments.manage", "reports.view"],
            "payments": ["finance.manage", "payments.view", "payments.manage"],
            "refunds": ["refunds.manage", "finance.manage"],
            "activity-logs": ["staff.manage"],
            "activity": ["staff.manage"],
        }
        req_export_perms = export_perm_map.get(
            mod_low,
            ["dashboard.view", "reports.view", "finance.manage", "orders.manage", "products.manage"],
        )
        user, err = check_admin_access(request, db, req_export_perms)
        if err is not None:
            return err

        branding = get_business_branding(db)
        dataset = build_report_dataset(db, module, range_key, start_date, end_date)
        date_stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        safe_mod = re.sub(r"[^a-z0-9_-]+", "-", module.lower())

        if fmt == "print-data":
            return JSONResponse({"branding": branding, "dataset": dataset})

        if fmt == "pdf":
            content = generate_pdf_bytes(branding, dataset)
            mime = "application/pdf"
            ext = "pdf"
        elif fmt in ("xlsx", "excel"):
            content = generate_xlsx_bytes(branding, dataset)
            mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            ext = "xlsx"
        elif fmt == "csv":
            content = generate_csv_bytes(dataset)
            mime = "text/csv; charset=utf-8"
            ext = "csv"
        elif fmt == "json":
            content = generate_json_bytes(branding, dataset)
            mime = "application/json; charset=utf-8"
            ext = "json"
        else:
            return JSONResponse({"error": f"Unsupported export format '{fmt}'"}, status_code=400)

        filename = f"GWE-{safe_mod}-report-{date_stamp}.{ext}"

        saved_meta = None
        if should_save:
            rec = save_report_artifact(
                db=db,
                user=user,
                module=dataset["module"],
                fmt=ext,
                title=dataset["title"],
                filename=filename,
                content_bytes=content,
                period_label=dataset["period_label"],
                record_count=len(dataset.get("rows", [])),
            )
            saved_meta = {
                "id": rec.id,
                "report_title": rec.report_title,
                "module": rec.module,
                "report_format": rec.report_format,
                "filename": rec.filename,
                "file_size_bytes": rec.file_size_bytes,
                "period_label": rec.period_label,
                "record_count": rec.record_count,
                "created_by_name": rec.created_by_name,
                "created_at": rec.created_at,
            }
            if (request.query_params.get("meta_only") or "").lower() in ("1", "true", "yes"):
                return JSONResponse({"saved_report": saved_meta}, status_code=201)

        headers = {
            "Content-Disposition": f'attachment; filename="{filename}"',
        }
        if saved_meta:
            headers["X-Saved-Report-Id"] = str(saved_meta["id"])
        return Response(content=content, media_type=mime, headers=headers)
    except Exception:
        return JSONResponse({"error": "Export generation failed. Please try again."}, status_code=500)
    finally:
        db.close()


async def api_saved_reports_list(request: Request):
    db = SessionLocal()
    try:
        rows = db.query(SavedReport).order_by(SavedReport.id.desc()).limit(100).all()
        return JSONResponse(
            {
                "items": [
                    {
                        "id": r.id,
                        "report_title": r.report_title,
                        "module": r.module,
                        "report_format": r.report_format,
                        "filename": r.filename,
                        "file_size_bytes": r.file_size_bytes,
                        "period_label": r.period_label,
                        "record_count": r.record_count,
                        "created_by_name": r.created_by_name,
                        "created_at": r.created_at,
                    }
                    for r in rows
                ]
            }
        )
    finally:
        db.close()


async def api_saved_report_download(request: Request):
    rep_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        rec = db.query(SavedReport).filter(SavedReport.id == rep_id).first()
        if not rec or not os.path.isfile(rec.file_path):
            return JSONResponse({"error": "Saved report file not found."}, status_code=404)
        with open(rec.file_path, "rb") as f:
            content = f.read()
        mime_map = {
            "pdf": "application/pdf",
            "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "csv": "text/csv; charset=utf-8",
            "json": "application/json; charset=utf-8",
        }
        return Response(
            content=content,
            media_type=mime_map.get(rec.report_format, "application/octet-stream"),
            headers={"Content-Disposition": f'attachment; filename="{rec.filename}"'},
        )
    finally:
        db.close()


async def api_saved_report_delete(request: Request):
    rep_id = int(request.path_params["id"])
    db = SessionLocal()
    try:
        rec = db.query(SavedReport).filter(SavedReport.id == rep_id).first()
        if not rec:
            return JSONResponse({"error": "Saved report not found."}, status_code=404)
        if rec.file_path and os.path.isfile(rec.file_path):
            try:
                os.remove(rec.file_path)
            except OSError:
                pass
        db.delete(rec)
        db.commit()
        return JSONResponse({"deleted": True, "id": rep_id})
    finally:
        db.close()


async def api_import_preview(request: Request):
    entity = request.path_params.get("entity", "products")
    db = SessionLocal()
    try:
        content_type = request.headers.get("content-type", "")
        column_map = None
        if "multipart/form-data" in content_type:
            form = await request.form()
            upload = form.get("file")
            if not upload:
                return JSONResponse({"error": "No import file uploaded."}, status_code=400)
            filename = getattr(upload, "filename", "import.csv")
            file_bytes = await upload.read()
            if form.get("column_map"):
                try:
                    column_map = json.loads(str(form.get("column_map")))
                except Exception:
                    column_map = None
        else:
            body = await request.json()
            filename = body.get("filename") or "import.csv"
            b64 = body.get("content_base64") or ""
            if "," in b64:
                b64 = b64.split(",", 1)[1]
            try:
                file_bytes = base64.b64decode(b64)
            except Exception:
                return JSONResponse({"error": "Invalid base64 file content."}, status_code=400)
            column_map = body.get("column_map")

        result = preview_import_file(db, entity, filename, file_bytes, column_map=column_map)
        return JSONResponse(result)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception as exc:
        return JSONResponse({"error": f"Failed to parse import file: {exc}"}, status_code=400)
    finally:
        db.close()


async def api_import_commit(request: Request):
    entity = request.path_params.get("entity", "products")
    db = SessionLocal()
    try:
        user, err = check_admin_access(request, db, ["products.manage", "inventory.manage", "customers.manage"])
        if err is not None:
            return err
        body = await request.json()
        rows = body.get("rows")
        if not isinstance(rows, list) or len(rows) == 0:
            return JSONResponse({"error": "No rows provided to import."}, status_code=400)
        duplicate_mode = body.get("duplicate_mode") or "skip"
        summary = commit_import_records(db, user, entity, rows, duplicate_mode=duplicate_mode)
        return JSONResponse(summary)
    except ValueError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception:
        return JSONResponse({"error": "Import commit failed. No records were saved."}, status_code=500)
    finally:
        db.close()


# ==========================================================================
# APP INITIALIZATION & ROUTES
# ==========================================================================
def startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
        ensure_seo_schema_and_defaults(db)
        from services.brochure_products import ensure_brochure_products
        ensure_brochure_products(db)
        # Reconcile any historical Product.stock_quantity vs WarehouseStock drift into Lusaka HQ (wh=1)
        for p in db.query(Product).all():
            wh_sum = (
                db.query(func.coalesce(func.sum(WarehouseStock.quantity), 0))
                .filter(WarehouseStock.product_id == p.id)
                .scalar()
                or 0
            )
            diff = int(p.stock_quantity or 0) - int(wh_sum)
            if diff != 0:
                _sync_warehouse_stock(db, p.id, 1, diff)
        db.commit()
        # Non-destructively migrate any legacy local files in backend/uploads/ into MinIO & MediaFile
        migrate_existing_local_uploads(db)
        # Enforce append-only audit_logs via SQLite triggers (blocks UPDATE and DELETE on audit_logs)
        try:
            db.execute(
                text(
                    "CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update "
                    "BEFORE UPDATE ON audit_logs BEGIN "
                    "SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be modified'); END;"
                )
            )
            db.execute(
                text(
                    "CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete "
                    "BEFORE DELETE ON audit_logs BEGIN "
                    "SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be deleted'); END;"
                )
            )
            db.commit()
        except Exception:
            db.rollback()
    finally:
        db.close()


routes = [
    # Auth, Session Revocation, Refresh Rotation & Optional 2FA
    Route("/api/v1/auth/login", api_login, methods=["POST"]),
    Route("/api/v1/auth/refresh", api_refresh_token, methods=["POST"]),
    Route("/api/v1/auth/logout", api_logout, methods=["POST"]),
    Route("/api/v1/auth/me", api_me, methods=["GET"]),
    Route("/api/v1/auth/2fa/toggle", api_toggle_2fa, methods=["POST"]),
    Route("/api/v1/auth/forgot-password", api_forgot_password, methods=["POST"]),
    Route("/api/v1/auth/reset-password", api_reset_password, methods=["POST"]),
    Route("/api/v1/auth/change-password", api_change_password, methods=["POST"]),
    Route("/api/v1/auth/invite/{token}", api_auth_invite_validate, methods=["GET"]),
    Route("/api/v1/auth/accept-invite", api_auth_accept_invite, methods=["POST"]),
    # Dashboard & Analytics (Protected Admin)
    Route("/api/v1/dashboard/overview", api_dashboard_overview, methods=["GET"]),
    # Products, Categories, Brands (Protected Admin)
    Route("/api/v1/products", api_products_list, methods=["GET"]),
    Route("/api/v1/products", api_product_create, methods=["POST"]),
    Route("/api/v1/products/{id}", api_product_detail_or_mutate, methods=["GET", "PUT", "DELETE"]),
    Route("/api/v1/products/{id}/duplicate", api_product_duplicate, methods=["POST"]),
    Route("/api/v1/categories", api_categories, methods=["GET", "POST"]),
    Route("/api/v1/categories/{id}", api_category_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/brands", api_brands, methods=["GET", "POST"]),
    Route("/api/v1/brands/{id}", api_brand_mutate, methods=["PUT", "DELETE"]),
    # Inventory, Warehouses, Suppliers & Purchase Orders (Protected Admin)
    Route("/api/v1/inventory", api_inventory_overview, methods=["GET"]),
    Route("/api/v1/inventory/adjust", api_inventory_adjust, methods=["POST"]),
    Route("/api/v1/suppliers", api_suppliers_and_pos, methods=["GET", "POST"]),
    Route("/api/v1/suppliers/{id}", api_supplier_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/purchase-orders", api_purchase_orders, methods=["GET", "POST"]),
    Route("/api/v1/purchase-orders/{id}", api_purchase_order_mutate, methods=["PUT", "DELETE"]),
    # Orders, Coupons, Payments & Refunds (Protected Admin)
    Route("/api/v1/orders", api_orders_list_or_create, methods=["GET", "POST"]),
    Route("/api/v1/orders/{id}", api_order_status_update, methods=["GET", "PUT"]),
    Route("/api/v1/orders/{id}/send-receipt", api_order_send_receipt, methods=["POST"]),
    Route("/api/v1/coupons/validate", api_validate_coupon, methods=["POST"]),
    Route("/api/v1/payments", api_payments_and_refunds, methods=["GET", "POST"]),
    # Customers (Protected Admin)
    Route("/api/v1/customers", api_customers, methods=["GET", "POST"]),
    Route("/api/v1/customers/{id}", api_customer_mutate, methods=["PUT", "DELETE"]),
    # Promotional Banner Manager (Protected Admin)
    Route("/api/v1/banners", api_banners_list_or_create, methods=["GET", "POST"]),
    Route("/api/v1/banners/{id}", api_banner_mutate, methods=["GET", "PUT", "DELETE"]),
    Route("/api/v1/banners/{id}/{action}", api_banner_status_action, methods=["POST"]),
    # Public Storefront APIs (Sanitized, Customer-Safe)
    Route("/api/v1/public/seo", api_public_seo, methods=["GET"]),
    Route("/api/v1/public/seo/resolve-redirect", api_public_redirect_resolve, methods=["GET"]),
    Route("/api/v1/public/sitemap.xml", api_public_sitemap, methods=["GET"]),
    Route("/api/v1/public/sitemap-{kind}.xml", api_public_sitemap_sub, methods=["GET"]),
    Route("/api/v1/public/robots.txt", api_public_robots_txt, methods=["GET"]),
    Route("/api/v1/public/ssr", api_public_ssr, methods=["GET"]),
    Route("/api/v1/public/blog", api_public_blog_list, methods=["GET"]),
    Route("/api/v1/public/blog/{slug}", api_public_blog_detail, methods=["GET"]),
    Route("/api/v1/public/reviews", api_public_reviews, methods=["GET", "POST"]),
    Route("/api/v1/public/newsletter", api_public_newsletter, methods=["POST"]),
    Route("/api/v1/public/inquiries", api_public_inquiries, methods=["POST"]),
    Route("/api/v1/public/abandoned-carts", api_public_abandoned_carts, methods=["POST"]),
    Route("/api/v1/public/banners", api_public_banners, methods=["GET"]),
    Route("/api/v1/public/banners/{id}/event", api_banner_track_event, methods=["POST"]),
    Route("/api/v1/public/campaigns/{id}/track", api_public_campaign_track, methods=["POST"]),
    Route("/api/v1/public/products", api_public_products_list, methods=["GET"]),
    Route("/api/v1/public/tax-config", api_public_tax_config, methods=["GET"]),
    Route("/api/v1/public/datasheet.pdf", api_public_datasheet_pdf, methods=["POST"]),
    Route("/api/v1/public/categories", api_categories, methods=["GET"]),
    Route("/api/v1/public/shipping/zones", api_shipping_zones, methods=["GET"]),
    Route("/api/v1/public/coupons/validate", api_validate_coupon, methods=["POST"]),
    Route("/api/v1/public/orders", api_public_order_create, methods=["POST"]),
    Route("/api/v1/public/orders/{order_number}/receipt.pdf", api_public_order_receipt_pdf, methods=["GET"]),
    Route("/api/v1/public/orders/track/{order_number}", api_public_order_track, methods=["GET"]),
    Route("/api/v1/public/customer/account", api_public_customer_account, methods=["POST"]),
    Route("/api/v1/public/payments/lipila/status/{reference_id}", api_public_lipila_status, methods=["GET"]),
    Route("/api/v1/public/payments/lipila/sandbox-complete/{reference_id}", api_public_lipila_sandbox_complete, methods=["POST"]),
    Route("/api/v1/public/webhooks/lipila", api_public_lipila_webhook, methods=["POST"]),
    # Lipila Gateway Admin Controls (Protected Finance/Admin)
    Route("/api/v1/lipila/config", api_admin_lipila_config, methods=["GET", "POST"]),
    Route("/api/v1/lipila/balance", api_admin_lipila_balance, methods=["GET"]),
    Route("/api/v1/lipila/simulate-callback", api_admin_lipila_simulate_callback, methods=["POST"]),
    # Marketing Hub, Shipping, Reviews, Staff, Notifications, Settings, Uploads (Protected Admin)
    Route("/api/v1/marketing", api_marketing_hub, methods=["GET", "POST"]),
    Route("/api/v1/marketing/broadcast", api_marketing_broadcast, methods=["POST"]),
    Route("/api/v1/marketing/{kind}/{id}", api_marketing_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/shipping/zones", api_shipping_zones, methods=["GET", "POST"]),
    Route("/api/v1/shipping/zones/{id}", api_shipping_zone_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/reviews", api_reviews, methods=["GET", "POST"]),
    Route("/api/v1/reviews/{id}", api_review_delete, methods=["DELETE"]),
    Route("/api/v1/staff", api_staff_and_roles, methods=["GET", "POST"]),
    Route("/api/v1/staff/invite", api_staff_invite, methods=["POST"]),
    Route("/api/v1/staff/invitations", api_staff_invitations_list, methods=["GET"]),
    Route("/api/v1/staff/invitations/{id}", api_staff_invitation_mutate, methods=["DELETE"]),
    Route("/api/v1/staff/invitations/{id}/resend", api_staff_invitation_mutate, methods=["POST"]),
    Route("/api/v1/staff/{id}", api_staff_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/staff/{id}/reset-password", api_staff_reset_password, methods=["POST"]),
    Route("/api/v1/notifications", api_notifications, methods=["GET", "POST"]),
    Route("/api/v1/settings", api_settings_and_taxes, methods=["GET", "POST"]),
    Route("/api/v1/settings/test-email", api_settings_test_email, methods=["POST"]),
    Route("/api/v1/email-logs", api_email_logs, methods=["GET"]),
    # SEO Command Center & Blog CMS (Protected Admin)
    Route("/api/v1/seo/overview", api_admin_seo_overview, methods=["GET"]),
    Route("/api/v1/seo/pages", api_admin_seo_page_mutate, methods=["POST"]),
    Route("/api/v1/seo/pages/{id}", api_admin_seo_page_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/seo/redirects", api_admin_seo_redirects, methods=["GET", "POST"]),
    Route("/api/v1/seo/redirects/{id}", api_admin_seo_redirect_mutate, methods=["PUT", "DELETE"]),
    Route("/api/v1/seo/audit", api_admin_seo_audit, methods=["POST"]),
    Route("/api/v1/blog", api_admin_blog_crud, methods=["GET", "POST"]),
    Route("/api/v1/blog/{id}", api_admin_blog_crud, methods=["PUT", "DELETE"]),
    Route("/api/v1/uploads", api_upload_image, methods=["POST"]),
    # Centralized MinIO Object Storage & Media Management Endpoints
    Route("/api/v1/media", api_media_list_or_cleanup, methods=["GET", "POST"]),
    Route("/api/v1/media/authorize-upload", api_media_authorize_upload, methods=["POST"]),
    Route("/api/v1/media/presigned-upload", api_media_presigned_upload, methods=["PUT", "POST"]),
    Route("/api/v1/media/presigned-download", api_media_presigned_download, methods=["GET"]),
    Route("/api/v1/media/private/{file_uid}/{variant}", api_media_serve_private, methods=["GET"]),
    Route("/api/v1/media/{file_uid}/presign-download", api_media_presign_download, methods=["POST"]),
    Route("/api/v1/media/{file_uid}/metadata", api_media_detail_or_delete, methods=["GET"]),
    Route("/api/v1/media/{file_uid}/{variant}", api_media_serve_public, methods=["GET"]),
    Route("/api/v1/media/{file_uid}", api_media_detail_or_delete, methods=["GET", "DELETE"]),
    # Document, Export (PDF/XLSX/CSV/JSON/Print), Saved Reports & Imports (Protected Admin)
    Route("/api/v1/reports/export/{module}", api_report_export, methods=["GET"]),
    Route("/api/v1/saved-reports", api_saved_reports_list, methods=["GET"]),
    Route("/api/v1/saved-reports/{id}/download", api_saved_report_download, methods=["GET"]),
    Route("/api/v1/saved-reports/{id}", api_saved_report_delete, methods=["DELETE"]),
    Route("/api/v1/imports/{entity}/preview", api_import_preview, methods=["POST"]),
    Route("/api/v1/imports/{entity}/commit", api_import_commit, methods=["POST"]),
    Mount("/uploads", app=StaticFiles(directory=UPLOAD_DIR), name="uploads"),
]

ALLOWED_CORS_ORIGINS = [
    "https://globalweighingzm.com",
    "https://www.globalweighingzm.com",
    "https://admin.globalweighingzm.com",
    "https://globalweighing.co.zm",
    "https://www.globalweighing.co.zm",
    "https://admin.globalweighing.co.zm",
]
if os.getenv("EXTRA_CORS_ORIGINS"):
    ALLOWED_CORS_ORIGINS += [o.strip() for o in os.getenv("EXTRA_CORS_ORIGINS", "").split(",") if o.strip()]
if (os.getenv("ENV") or "development").lower() != "production":
    ALLOWED_CORS_ORIGINS += [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]

middleware = [
    Middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_CORS_ORIGINS,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
        expose_headers=["X-Robots-Tag", "Content-Disposition", "X-Saved-Report-Id"],
    ),
    Middleware(AdminSecurityAndRobotsMiddleware),
]

app = Starlette(debug=False, routes=routes, middleware=middleware, on_startup=[startup])
