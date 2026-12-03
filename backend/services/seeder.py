import json
from sqlalchemy.orm import Session
from core.config import hash_password
from models.entities import (
    Role,
    User,
    Category,
    Brand,
    Warehouse,
    ShippingZone,
    TaxRate,
    StoreSetting,
)


def seed_initial_data(db: Session):
    """Bootstraps only essential system configuration (Roles, Primary Admin Account,
    Equipment Categories, Warehouses, Shipping Zones, Tax Rates, and Store Settings).
    Does NOT insert fictional demo products, orders, customers, banners, or coupons.
    """
    if db.query(Role).count() > 0:
        return

    # 1. Roles (9 enterprise RBAC roles)
    roles_data = [
        (
            "Super Administrator",
            "super_admin",
            "Full unrestricted access to all system modules, security, staff, and financials.",
            ["*"],
        ),
        (
            "Store Owner",
            "store_owner",
            "Executive access to analytics, financials, products, orders, and store configuration.",
            ["*"],
        ),
        (
            "Store Manager",
            "store_manager",
            "Operational oversight across catalogue, inventory, orders, marketing, and storefront.",
            [
                "dashboard.view",
                "products.manage",
                "inventory.manage",
                "orders.manage",
                "customers.manage",
                "marketing.manage",
                "storefront.manage",
                "reports.view",
            ],
        ),
        (
            "Sales Manager",
            "sales_manager",
            "Manages orders, quotes, pricing, promotions, and customer accounts.",
            ["dashboard.view", "orders.manage", "customers.manage", "promotions.manage", "reports.view"],
        ),
        (
            "Inventory Manager",
            "inventory_manager",
            "Manages stock levels, warehouses, suppliers, purchase orders, and stock transfers.",
            ["dashboard.view", "products.manage", "inventory.manage", "suppliers.manage"],
        ),
        (
            "Marketing Manager",
            "marketing_manager",
            "Manages promotional banners, campaigns, coupons, discounts, and storefront hero placements.",
            ["dashboard.view", "banners.manage", "marketing.manage", "storefront.manage"],
        ),
        (
            "Order Manager",
            "order_manager",
            "Manages order fulfilment, packing slips, dispatch, and shipping tracking.",
            ["dashboard.view", "orders.manage", "shipping.manage"],
        ),
        (
            "Customer Support",
            "customer_support",
            "Accesses customer profiles, order inquiries, reviews, and support notes.",
            ["dashboard.view", "orders.view", "customers.manage", "reviews.manage"],
        ),
        (
            "Accountant",
            "accountant",
            "Accesses financial reports, payment verification, refunds, and ZRA VAT tax reports.",
            ["dashboard.view", "payments.manage", "refunds.manage", "reports.view", "taxes.manage"],
        ),
    ]

    role_map = {}
    for name, slug, desc, perms in roles_data:
        r = Role(name=name, slug=slug, description=desc, permissions_json=json.dumps(perms))
        db.add(r)
        db.flush()
        role_map[slug] = r.id

    # 2. Primary Super Administrator Account
    db.add(
        User(
            full_name="System Administrator",
            email="admin@globalweighing.co.zm",
            phone="+260 972 483 006",
            password_hash=hash_password("Admin@2026"),
            role_id=role_map["super_admin"],
            branch="Lusaka HQ",
            is_active=True,
        )
    )

    # 3. Core Equipment Categories
    cats_data = [
        ("Weighbridges", "weighbridges", "Heavy-duty pit & surface truck weighbridges (30T–120T)", "/assets/img/weighbridges.jpg", 1),
        ("Industrial Products", "industrial", "Platform scales, washdown bench scales & overhead crane scales", "/assets/img/industrial-scales.png", 2),
        ("Retail Scales", "retail", "Price computing scales, thermal label printers & POS scanner scales", "/assets/img/Ariva-S_3_632x632.jpg", 3),
        ("Instrumentation", "instrumentation", "Digital weight indicators, load cells, junction boxes & slurry flow meters", "/assets/img/Magnetic-Flow-Meter-for-Slurry.png", 4),
        ("Agric Scales", "agric", "Cattle crush scales, livestock load bars & 3-point tractor linkage scales", "/assets/img/agric-scale.png", 5),
        ("Process Weighing", "process", "Silo weigh modules, batching controllers & conveyor belt scales", "/assets/img/dgt20.jpg", 6),
    ]
    for name, slug, desc, img, order in cats_data:
        db.add(
            Category(
                name=name,
                slug=slug,
                description=desc,
                image=img,
                is_visible=True,
                seo_title=f"{name} in Zambia | Global Weighing Equipments Ltd",
                seo_description=desc,
                display_order=order,
            )
        )

    # 4. Default Brand
    db.add(
        Brand(
            name="GWE Precision",
            slug="gwe-precision",
            logo="/assets/img/logo100-1.png",
            description="Global Weighing Equipments Ltd",
            country_origin="Zambia",
            is_visible=True,
        )
    )

    # 5. Warehouses (4 Nationwide Zambian Branches)
    warehouses_data = [
        ("Lusaka Northmead Main Warehouse", "WH-LSK", "Lusaka", "Plot 17, Chitemene Road, Northmead, Lusaka", "Branch Manager", "+260-211-241930"),
        ("Kitwe Copperbelt Mining Depot", "WH-KTW", "Kitwe", "Heavy Industrial Area, Kitwe", "Branch Manager", "+260 972 483 006"),
        ("Ndola Skyways Distribution Hub", "WH-NDL", "Ndola", "Industrial Road, Skyways, Ndola", "Branch Manager", "+260 972 483 006"),
        ("Choma Southern Agric Depot", "WH-CHM", "Choma", "Livingstone Road Commercial Area, Choma", "Branch Manager", "+260 972 483 006"),
    ]
    for name, code, city, addr, mgr, phone in warehouses_data:
        db.add(
            Warehouse(
                name=name,
                code=code,
                city=city,
                address=addr,
                manager_name=mgr,
                phone=phone,
                is_active=True,
            )
        )

    # 6. Shipping Zones
    zones_data = [
        ("Lusaka Metro & Industrial Zone", "Lusaka Province", "Same/Next-Day Technical Delivery", 350.0, 2.5, 25000.0, "1–2 Business Days", True, "Plot 17, Chitemene Road, Northmead, Lusaka"),
        ("Copperbelt Mining Corridor", "Kitwe, Ndola, Chingola, Mufulira, Luanshya", "GWE Copperbelt Fleet Express", 800.0, 4.0, 50000.0, "2–3 Business Days", True, "Heavy Industrial Area Depot, Kitwe"),
        ("Southern Agricultural Corridor", "Mazabuka, Monze, Choma, Kalomo, Livingstone", "Southern Regional Dispatch", 650.0, 3.5, 35000.0, "2–3 Business Days", True, "Livingstone Road Depot, Choma"),
        ("North-Western & Remote Provinces", "Solwezi, Kasama, Mansa, Chipata, Mongu", "Heavy Freight & Lowbed Haulage", 1500.0, 6.0, 120000.0, "3–5 Business Days", False, ""),
    ]
    for zname, provs, mname, flat, perkg, free_thresh, est, pickup, paddr in zones_data:
        db.add(
            ShippingZone(
                zone_name=zname,
                provinces_covered=provs,
                method_name=mname,
                flat_rate_zmw=flat,
                rate_per_kg_zmw=perkg,
                free_shipping_threshold_zmw=free_thresh,
                estimated_days=est,
                pickup_available=pickup,
                pickup_address=paddr,
                is_active=True,
            )
        )

    # 7. Tax Rates (Zambia VAT)
    db.add_all([
        TaxRate(
            name="Zambia Standard VAT (ZRA)",
            code="ZM-VAT-16",
            rate_percent=16.0,
            jurisdiction="Republic of Zambia (ZRA)",
            tax_inclusive=False,
            applies_to_shipping=False,
            is_default=True,
            is_active=True,
        ),
        TaxRate(
            name="Agricultural Export Zero-Rated VAT",
            code="ZM-VAT-0",
            rate_percent=0.0,
            jurisdiction="Zambia Export / Exempt",
            tax_inclusive=False,
            applies_to_shipping=False,
            is_default=False,
            is_active=True,
        ),
    ])

    # 8. Store Settings
    settings_seed = {
        "general": {
            "store_name": "Global Weighing Equipments Ltd",
            "tagline": "Trusted for 10+ Years – Reliable Weighing Solutions in Zambia",
            "store_email": "info@globalweighing.co.zm",
            "store_phone": "+260-211-241930 / +260 972 483 006",
            "store_address": "Plot 17, Chitemene Road, Northmead, Lusaka, Zambia",
            "currency": "ZMW",
            "currency_symbol": "ZMW",
            "secondary_currencies": ["USD", "ZAR"],
            "timezone": "Africa/Lusaka (CAT / UTC+2)",
            "language": "en-ZM",
            "zra_tpin": "",
        },
        "payments": {
            "mtn_momo_enabled": True,
            "airtel_money_enabled": True,
            "card_gateway_enabled": True,
            "bank_transfer_enabled": True,
            "cod_enabled": True,
        },
        "invoice": {
            "invoice_prefix": "INV-GWE-",
            "footer_note": "All weighing equipment is supplied with a ZABS-traceable calibration certificate. Thank you for choosing Global Weighing Equipments Ltd.",
        },
    }
    for sKey, sVal in settings_seed.items():
        db.add(
            StoreSetting(
                setting_key=sKey,
                setting_group=sKey,
                setting_value_json=json.dumps(sVal),
            )
        )

    db.commit()
