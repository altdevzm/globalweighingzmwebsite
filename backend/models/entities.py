from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    Text,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from core.config import Base, utc_now_iso


# ==========================================================================
# 1. AUTHENTICATION & RBAC
# ==========================================================================
class Role(Base):
    __tablename__ = "roles"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(80), unique=True, nullable=False)
    slug = Column(String(80), unique=True, nullable=False)
    description = Column(String(255), default="")
    permissions_json = Column(Text, default="[]")  # JSON list of permission slugs
    created_at = Column(String(40), default=utc_now_iso)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    phone = Column(String(60), default="")
    password_hash = Column(String(255), nullable=False)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False)
    branch = Column(String(80), default="Lusaka HQ")
    is_active = Column(Boolean, default=True)
    failed_login_attempts = Column(Integer, default=0)
    last_login_at = Column(String(40), nullable=True)
    created_at = Column(String(40), default=utc_now_iso)

    role = relationship("Role")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=True)
    user_name = Column(String(120), default="System")
    user_role = Column(String(80), default="System")
    action = Column(String(120), nullable=False)
    module = Column(String(80), nullable=False)
    record_id = Column(String(80), default="")
    details = Column(Text, default="")
    ip_address = Column(String(60), default="127.0.0.1")
    created_at = Column(String(40), default=utc_now_iso)


# ==========================================================================
# 2. CATALOGUE: CATEGORIES, BRANDS, PRODUCTS, VARIANTS
# ==========================================================================
class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    slug = Column(String(120), unique=True, index=True, nullable=False)
    description = Column(Text, default="")
    image = Column(String(255), default="")
    parent_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    is_visible = Column(Boolean, default=True)
    seo_title = Column(String(180), default="")
    seo_description = Column(Text, default="")
    seo_keywords = Column(Text, default="")
    image_alt = Column(String(220), default="")
    canonical_url = Column(String(320), default="")
    display_order = Column(Integer, default=0)
    created_at = Column(String(40), default=utc_now_iso)


class Brand(Base):
    __tablename__ = "brands"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    slug = Column(String(120), unique=True, index=True, nullable=False)
    logo = Column(String(255), default="")
    description = Column(Text, default="")
    country_origin = Column(String(80), default="")
    is_visible = Column(Boolean, default=True)
    created_at = Column(String(40), default=utc_now_iso)


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    slug = Column(String(200), unique=True, index=True, nullable=False)
    sku = Column(String(80), unique=True, index=True, nullable=False)
    barcode = Column(String(80), default="")
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    brand_id = Column(Integer, ForeignKey("brands.id"), nullable=True)
    short_description = Column(Text, default="")
    full_description = Column(Text, default="")
    main_image = Column(String(255), default="")
    gallery_json = Column(Text, default="[]")
    tags_json = Column(Text, default="[]")
    specs_json = Column(Text, default="[]")
    regular_price = Column(Float, nullable=False, default=0.0)
    sale_price = Column(Float, nullable=True)
    cost_price = Column(Float, nullable=False, default=0.0)
    stock_quantity = Column(Integer, nullable=False, default=0)
    reserved_quantity = Column(Integer, nullable=False, default=0)
    min_stock_level = Column(Integer, nullable=False, default=3)
    weight_kg = Column(Float, default=0.0)
    dimensions = Column(String(120), default="")
    capacity_label = Column(String(120), default="")
    certification = Column(String(150), default="ZABS & OIML Class III Certified")
    warranty = Column(String(150), default="24 Months Warranty")
    status = Column(String(40), default="published")  # published, draft, archived
    is_featured = Column(Boolean, default=False)
    seo_title = Column(String(200), default="")
    seo_description = Column(Text, default="")
    seo_keywords = Column(Text, default="")
    image_alt = Column(String(220), default="")
    canonical_url = Column(String(320), default="")
    product_condition = Column(String(40), default="NewCondition")
    created_at = Column(String(40), default=utc_now_iso)
    updated_at = Column(String(40), default=utc_now_iso)

    category = relationship("Category")
    brand = relationship("Brand")
    variants = relationship("ProductVariant", back_populates="product", cascade="all, delete-orphan")


class ProductVariant(Base):
    __tablename__ = "product_variants"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    name = Column(String(160), nullable=False)  # e.g., "60 Ton (18m x 3m Steel Deck)"
    sku = Column(String(80), nullable=False)
    attribute_type = Column(String(60), default="Capacity / Size")
    attribute_value = Column(String(100), default="")
    price = Column(Float, nullable=False, default=0.0)
    sale_price = Column(Float, nullable=True)
    stock_quantity = Column(Integer, default=0)
    image = Column(String(255), default="")

    product = relationship("Product", back_populates="variants")


# ==========================================================================
# 3. INVENTORY: WAREHOUSES, STOCK LEDGER, SUPPLIERS, PURCHASE ORDERS
# ==========================================================================
class Warehouse(Base):
    __tablename__ = "warehouses"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    code = Column(String(40), unique=True, nullable=False)
    city = Column(String(80), nullable=False)
    address = Column(String(255), default="")
    manager_name = Column(String(120), default="")
    phone = Column(String(60), default="")
    is_active = Column(Boolean, default=True)


class WarehouseStock(Base):
    __tablename__ = "warehouse_stocks"
    id = Column(Integer, primary_key=True, index=True)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, default=0)
    reserved = Column(Integer, default=0)

    warehouse = relationship("Warehouse")
    product = relationship("Product")


class InventoryMovement(Base):
    __tablename__ = "inventory_movements"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=True)
    movement_type = Column(String(50), nullable=False)  # receipt, adjustment, transfer, sale_reservation, order_deduction, return
    quantity_change = Column(Integer, nullable=False)
    previous_quantity = Column(Integer, default=0)
    new_quantity = Column(Integer, default=0)
    reason = Column(String(255), default="")
    reference = Column(String(100), default="")
    performed_by = Column(String(120), default="Admin")
    created_at = Column(String(40), default=utc_now_iso)

    product = relationship("Product")
    warehouse = relationship("Warehouse")


class Supplier(Base):
    __tablename__ = "suppliers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    contact_person = Column(String(120), default="")
    email = Column(String(150), default="")
    phone = Column(String(60), default="")
    country = Column(String(80), default="")
    category_supplied = Column(String(150), default="")
    lead_time_days = Column(Integer, default=14)
    status = Column(String(40), default="active")
    created_at = Column(String(40), default=utc_now_iso)


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"
    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(60), unique=True, nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    status = Column(String(40), default="ordered")  # draft, ordered, received, cancelled
    items_json = Column(Text, default="[]")  # [{product_id, product_name, sku, qty, unit_cost}]
    total_cost = Column(Float, default=0.0)
    expected_date = Column(String(40), default="")
    notes = Column(Text, default="")
    created_by = Column(String(120), default="Inventory Manager")
    created_at = Column(String(40), default=utc_now_iso)

    supplier = relationship("Supplier")
    warehouse = relationship("Warehouse")


# ==========================================================================
# 4. CUSTOMERS & CRM
# ==========================================================================
class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    company_name = Column(String(180), default="")
    email = Column(String(150), index=True, nullable=False)
    phone = Column(String(60), nullable=False)
    city = Column(String(80), default="Lusaka")
    province = Column(String(80), default="Lusaka Province")
    address = Column(String(255), default="")
    tpin = Column(String(60), default="")  # ZRA TPIN for corporate buyers
    customer_group = Column(String(60), default="Corporate")  # Corporate, Mining, Retail, Agriculture, Government
    segment = Column(String(60), default="Returning")  # New, Returning, High-Value, Frequent, Inactive
    total_spent = Column(Float, default=0.0)
    orders_count = Column(Integer, default=0)
    notes = Column(Text, default="")
    status = Column(String(40), default="active")
    created_at = Column(String(40), default=utc_now_iso)


# ==========================================================================
# 5. ORDERS, PAYMENTS, REFUNDS & SHIPPING
# ==========================================================================
class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(60), unique=True, index=True, nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    customer_name = Column(String(150), nullable=False)
    customer_company = Column(String(180), default="")
    customer_email = Column(String(150), nullable=False)
    customer_phone = Column(String(60), nullable=False)
    delivery_city = Column(String(80), default="Lusaka")
    delivery_province = Column(String(80), default="Lusaka Province")
    delivery_address = Column(Text, default="")
    shipping_method = Column(String(120), default="Standard Lusaka Delivery")
    shipping_Zone = Column(String(100), default="Lusaka Metro")
    tracking_number = Column(String(100), default="")
    courier_name = Column(String(100), default="GWE Fleet Dispatch")
    subtotal = Column(Float, default=0.0)
    discount_amount = Column(Float, default=0.0)
    coupon_code = Column(String(60), default="")
    tax_rate = Column(Float, default=16.0)  # Zambia 16% VAT
    tax_amount = Column(Float, default=0.0)
    shipping_fee = Column(Float, default=0.0)
    total_amount = Column(Float, default=0.0)
    payment_method = Column(String(60), default="MTN Mobile Money")
    payment_status = Column(String(40), default="Pending")  # Pending, Paid, Failed, Partially Refunded, Refunded
    payment_reference = Column(String(120), default="")
    order_status = Column(String(50), default="Confirmed")
    notes = Column(Text, default="")
    internal_notes = Column(Text, default="")
    campaign_id = Column(Integer, nullable=True)
    timeline_json = Column(Text, default="[]")
    created_at = Column(String(40), default=utc_now_iso)
    updated_at = Column(String(40), default=utc_now_iso)

    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    product_name = Column(String(200), nullable=False)
    sku = Column(String(80), default="")
    variant_name = Column(String(150), default="")
    quantity = Column(Integer, nullable=False, default=1)
    unit_price = Column(Float, nullable=False, default=0.0)
    cost_price = Column(Float, nullable=False, default=0.0)
    line_total = Column(Float, nullable=False, default=0.0)
    image = Column(String(255), default="")

    order = relationship("Order", back_populates="items")


class PaymentTransaction(Base):
    __tablename__ = "payment_transactions"
    id = Column(Integer, primary_key=True, index=True)
    transaction_ref = Column(String(100), unique=True, index=True, nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    order_number = Column(String(60), nullable=False)
    customer_name = Column(String(150), default="")
    gateway = Column(String(80), nullable=False)  # MTN Mobile Money, Airtel Money, Visa/Mastercard, Bank Transfer, Cash on Delivery
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="ZMW")
    status = Column(String(40), default="Verified")  # Pending, Verified, Failed, Refunded
    payer_phone_or_account = Column(String(120), default="")
    verified_by = Column(String(120), default="Gateway Callback")
    created_at = Column(String(40), default=utc_now_iso)


class RefundRecord(Base):
    __tablename__ = "refund_records"
    id = Column(Integer, primary_key=True, index=True)
    refund_number = Column(String(60), unique=True, nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    order_number = Column(String(60), nullable=False)
    customer_name = Column(String(150), default="")
    amount = Column(Float, nullable=False)
    reason = Column(Text, default="")
    status = Column(String(40), default="Approved")  # Pending, Approved, Processed, Rejected
    restock_items = Column(Boolean, default=True)
    processed_by = Column(String(120), default="Accountant")
    created_at = Column(String(40), default=utc_now_iso)


class ShippingZone(Base):
    __tablename__ = "shipping_zones"
    id = Column(Integer, primary_key=True, index=True)
    zone_name = Column(String(120), nullable=False)
    provinces_covered = Column(String(255), nullable=False)
    method_name = Column(String(120), nullable=False)
    flat_rate_zmw = Column(Float, default=0.0)
    rate_per_kg_zmw = Column(Float, default=0.0)
    free_shipping_threshold_zmw = Column(Float, nullable=True)
    estimated_days = Column(String(60), default="1–2 Business Days")
    pickup_available = Column(Boolean, default=True)
    pickup_address = Column(String(255), default="")
    is_active = Column(Boolean, default=True)


# ==========================================================================
# 6. MARKETING: PROMOTIONAL BANNER MANAGER, CAMPAIGNS, PROMOTIONS, COUPONS
# ==========================================================================
class PromotionalBanner(Base):
    __tablename__ = "promotional_banners"
    id = Column(Integer, primary_key=True, index=True)
    internal_name = Column(String(160), nullable=False)
    headline = Column(String(220), nullable=False)
    subtitle = Column(String(255), default="")
    description = Column(Text, default="")
    cta_text = Column(String(80), default="Shop Equipment")
    destination_url = Column(String(255), default="/shop")
    campaign_id = Column(Integer, ForeignKey("marketing_campaigns.id"), nullable=True)
    campaign_name = Column(String(150), default="")
    placement = Column(String(80), nullable=False, default="homepage_hero")
    # Placements: homepage_hero, homepage_secondary, homepage_strip, category_banner, product_banner, cart_banner, promo_landing, mobile_homepage
    display_order = Column(Integer, default=1)
    status = Column(String(40), default="Published")  # Draft, Scheduled, Published, Paused, Expired, Archived
    desktop_image = Column(String(255), default="/assets/img/home-page.jpg")
    tablet_image = Column(String(255), default="/assets/img/weighing-equipment-3-slider-1500w.jpg")
    mobile_image = Column(String(255), default="/assets/img/project1.jpg")
    focal_point = Column(String(40), default="center center")
    text_alignment = Column(String(30), default="left")  # left, center, right
    text_position = Column(String(40), default="middle-left")
    text_color = Column(String(30), default="#FFFFFF")
    background_color = Column(String(30), default="#121315")
    overlay_color = Column(String(30), default="#0B0E14")
    overlay_opacity = Column(Float, default=0.72)
    banner_height = Column(String(30), default="460px")
    cta_bg_color = Column(String(30), default="#F30F0F")
    cta_text_color = Column(String(30), default="#FFFFFF")
    cta_style = Column(String(40), default="solid")
    start_at = Column(String(40), nullable=True)
    end_at = Column(String(40), nullable=True)
    impressions_count = Column(Integer, default=0)
    clicks_count = Column(Integer, default=0)
    conversions_count = Column(Integer, default=0)
    revenue_attributed = Column(Float, default=0.0)
    updated_at = Column(String(40), default=utc_now_iso)
    created_at = Column(String(40), default=utc_now_iso)


class MarketingCampaign(Base):
    __tablename__ = "marketing_campaigns"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    image = Column(String(255), default="/assets/img/project1.jpg")
    target_categories = Column(String(255), default="All Categories")
    discount_summary = Column(String(150), default="")
    start_date = Column(String(40), default="")
    end_date = Column(String(40), default="")
    status = Column(String(40), default="Active")  # Draft, Scheduled, Active, Completed, Paused
    budget_zmw = Column(Float, default=0.0)
    impressions = Column(Integer, default=0)
    clicks = Column(Integer, default=0)
    conversions = Column(Integer, default=0)
    revenue_zmw = Column(Float, default=0.0)
    created_at = Column(String(40), default=utc_now_iso)


class PromotionRule(Base):
    __tablename__ = "promotion_rules"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    promo_type = Column(String(60), nullable=False)  # percentage, fixed_amount, free_shipping, bogo, flash_sale, category_discount
    discount_value = Column(Float, nullable=False, default=0.0)
    min_purchase_zmw = Column(Float, default=0.0)
    max_discount_zmw = Column(Float, nullable=True)
    eligible_category = Column(String(120), default="All")
    eligible_product_ids = Column(Text, default="[]")
    stackable = Column(Boolean, default=False)
    usage_limit = Column(Integer, default=500)
    used_count = Column(Integer, default=0)
    start_date = Column(String(40), default="")
    end_date = Column(String(40), default="")
    status = Column(String(40), default="Active")
    created_at = Column(String(40), default=utc_now_iso)


class Coupon(Base):
    __tablename__ = "coupons"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(60), unique=True, index=True, nullable=False)
    description = Column(String(255), default="")
    discount_type = Column(String(40), default="percentage")  # percentage, fixed, free_shipping
    discount_value = Column(Float, nullable=False, default=10.0)
    min_order_zmw = Column(Float, default=0.0)
    max_discount_zmw = Column(Float, nullable=True)
    usage_limit = Column(Integer, default=100)
    per_customer_limit = Column(Integer, default=3)
    used_count = Column(Integer, default=0)
    total_discount_given_zmw = Column(Float, default=0.0)
    restricted_category = Column(String(120), default="")
    customer_group = Column(String(80), default="All")
    start_date = Column(String(40), default="")
    expiry_date = Column(String(40), default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(String(40), default=utc_now_iso)


class NewsletterSubscriber(Base):
    __tablename__ = "newsletter_subscribers"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(160), unique=True, nullable=False)
    full_name = Column(String(120), default="")
    company = Column(String(150), default="")
    sector = Column(String(80), default="Industrial")
    status = Column(String(40), default="Subscribed")
    subscribed_at = Column(String(40), default=utc_now_iso)


class AbandonedCart(Base):
    __tablename__ = "abandoned_carts"
    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String(140), default="")
    customer_email = Column(String(150), default="")
    customer_phone = Column(String(60), default="")
    items_summary = Column(Text, default="")
    cart_total_zmw = Column(Float, default=0.0)
    recovery_status = Column(String(40), default="Reminder Pending")  # Reminder Pending, Email Sent, Recovered
    last_active_at = Column(String(40), default=utc_now_iso)


# ==========================================================================
# 7. REVIEWS, NOTIFICATIONS, STOREFRONT & SYSTEM SETTINGS
# ==========================================================================
class ProductReview(Base):
    __tablename__ = "product_reviews"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    product_name = Column(String(200), default="")
    customer_name = Column(String(140), nullable=False)
    customer_company = Column(String(160), default="")
    rating = Column(Integer, default=5)
    title = Column(String(180), default="")
    comment = Column(Text, default="")
    verified_purchase = Column(Boolean, default=True)
    status = Column(String(40), default="Approved")  # Pending, Approved, Rejected
    admin_reply = Column(Text, default="")
    created_at = Column(String(40), default=utc_now_iso)


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    category = Column(String(60), nullable=False)  # order, payment, inventory, banner, review, system
    severity = Column(String(30), default="info")  # info, success, warning, critical
    title = Column(String(180), nullable=False)
    message = Column(Text, nullable=False)
    link = Column(String(200), default="/admin")
    is_read = Column(Boolean, default=False)
    created_at = Column(String(40), default=utc_now_iso)


class TaxRate(Base):
    __tablename__ = "tax_rates"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    code = Column(String(40), nullable=False)
    rate_percent = Column(Float, nullable=False, default=16.0)
    jurisdiction = Column(String(80), default="Zambia (ZRA)")
    tax_inclusive = Column(Boolean, default=False)
    applies_to_shipping = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)


class StoreSetting(Base):
    __tablename__ = "store_settings"
    id = Column(Integer, primary_key=True, index=True)
    setting_key = Column(String(120), unique=True, index=True, nullable=False)
    setting_group = Column(String(80), default="general")
    setting_value_json = Column(Text, default="{}")
    updated_at = Column(String(40), default=utc_now_iso)


class SavedReport(Base):
    __tablename__ = "saved_reports"
    id = Column(Integer, primary_key=True, index=True)
    report_title = Column(String(220), nullable=False)
    module = Column(String(80), nullable=False, index=True)
    report_format = Column(String(20), nullable=False)
    filename = Column(String(260), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size_bytes = Column(Integer, default=0)
    period_label = Column(String(120), default="All Time")
    record_count = Column(Integer, default=0)
    created_by_id = Column(Integer, nullable=True)
    created_by_name = Column(String(140), default="Administrator")
    created_at = Column(String(40), default=utc_now_iso)


class MediaFile(Base):
    __tablename__ = "media_files"
    id = Column(Integer, primary_key=True, index=True)
    file_uid = Column(String(64), unique=True, index=True, nullable=False)
    tenant_id = Column(String(64), index=True, nullable=False, default="gwe-zambia")
    entity_type = Column(String(64), index=True, default="general")  # product, gallery, variant, category, brand, store_logo, banner, review
    entity_id = Column(String(64), default="")
    original_filename = Column(String(260), nullable=False)
    object_key = Column(String(500), unique=True, index=True, nullable=False)
    bucket = Column(String(120), nullable=False, default="gwe-media")
    mime_type = Column(String(80), nullable=False, default="image/webp")
    file_size = Column(Integer, nullable=False, default=0)
    width = Column(Integer, default=0)
    height = Column(Integer, default=0)
    variants_json = Column(Text, default="{}")  # JSON map of {original, thumb, medium, webp} object keys & stable URLs
    is_private = Column(Boolean, default=False)
    checksum_sha256 = Column(String(64), default="")
    uploaded_by_id = Column(Integer, nullable=True)
    uploaded_by_name = Column(String(140), default="Administrator")
    processing_status = Column(String(40), default="completed")  # pending, processing, completed, failed
    storage_backend = Column(String(40), default="minio")  # minio, minio+mirror
    created_at = Column(String(40), default=utc_now_iso)


# ==========================================================================
# 8. ENTERPRISE SEO ARCHITECTURE: PAGE SEO, REDIRECTS, BLOG & AUDITS
# ==========================================================================
class PageSeo(Base):
    __tablename__ = "page_seo"
    id = Column(Integer, primary_key=True, index=True)
    route_path = Column(String(200), unique=True, index=True, nullable=False)
    page_name = Column(String(140), nullable=False)
    h1_title = Column(String(220), default="")
    seo_title = Column(String(200), default="")
    meta_description = Column(Text, default="")
    keywords = Column(Text, default="")
    canonical_url = Column(String(320), default="")
    og_image = Column(String(320), default="")
    robots_directive = Column(String(60), default="index, follow")
    schema_type = Column(String(60), default="WebPage")
    updated_at = Column(String(40), default=utc_now_iso)


class SeoRedirect(Base):
    __tablename__ = "seo_redirects"
    id = Column(Integer, primary_key=True, index=True)
    source_path = Column(String(320), unique=True, index=True, nullable=False)
    target_path = Column(String(320), default="/")
    status_code = Column(Integer, default=301)  # 301, 302, 410
    hits = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    notes = Column(String(255), default="")
    created_at = Column(String(40), default=utc_now_iso)


class BlogArticle(Base):
    __tablename__ = "blog_articles"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(240), nullable=False)
    slug = Column(String(240), unique=True, index=True, nullable=False)
    excerpt = Column(Text, default="")
    content = Column(Text, default="")
    category = Column(String(120), default="Weighing Guides")
    tags_json = Column(Text, default="[]")
    author_name = Column(String(140), default="Global Weighing Engineering Team")
    author_role = Column(String(120), default="ZABS Calibration & Industrial Weighing Specialists")
    featured_image = Column(String(320), default="")
    featured_image_alt = Column(String(220), default="")
    seo_title = Column(String(200), default="")
    seo_description = Column(Text, default="")
    canonical_url = Column(String(320), default="")
    status = Column(String(40), default="published")  # published, draft
    published_at = Column(String(40), default=utc_now_iso)
    updated_at = Column(String(40), default=utc_now_iso)


class SeoAuditRecord(Base):
    __tablename__ = "seo_audit_records"
    id = Column(Integer, primary_key=True, index=True)
    run_at = Column(String(40), default=utc_now_iso)
    triggered_by = Column(String(140), default="System")
    score = Column(Integer, default=0)
    total_checked = Column(Integer, default=0)
    critical_count = Column(Integer, default=0)
    warning_count = Column(Integer, default=0)
    passed_count = Column(Integer, default=0)
    issues_json = Column(Text, default="[]")
    summary = Column(Text, default="")


class EmailLog(Base):
    __tablename__ = "email_logs"
    id = Column(Integer, primary_key=True, index=True)
    to_email = Column(String(180), index=True, nullable=False)
    subject = Column(String(260), nullable=False)
    category = Column(String(60), default="general")  # order_confirmation, payment_receipt, order_status, password_reset, test
    reference = Column(String(120), default="")
    status = Column(String(40), default="queued")  # sent, queued_no_smtp, failed
    error_message = Column(Text, default="")
    created_at = Column(String(40), default=utc_now_iso)


class StaffInvitation(Base):
    __tablename__ = "staff_invitations"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(180), index=True, nullable=False)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False)
    branch = Column(String(120), default="Lusaka HQ")
    token = Column(String(120), unique=True, index=True, nullable=False)
    invited_by = Column(String(140), default="Administrator")
    status = Column(String(40), default="pending")  # pending, accepted, revoked
    expires_at = Column(String(40), nullable=False)
    accepted_at = Column(String(40), default="")
    created_at = Column(String(40), default=utc_now_iso)
    role = relationship("Role")
