import json
import html
from datetime import datetime, timezone
from xml.sax.saxutils import escape as xml_escape
from sqlalchemy import text, desc
from sqlalchemy.orm import Session
from core.config import utc_now_iso
from models.entities import (
    Category,
    Product,
    ProductReview,
    StoreSetting,
    PageSeo,
    SeoRedirect,
    BlogArticle,
    SeoAuditRecord,
)

DEFAULT_CANONICAL_DOMAIN = "https://globalweighingzm.com"

DEFAULT_PAGES_SEO = [
    {
        "route_path": "/",
        "page_name": "Homepage",
        "h1_title": "Industrial Weighbridges, Commercial Scales & ZABS Calibration in Zambia",
        "seo_title": "Global Weighing Equipments Ltd — Industrial Weighbridges & ZABS Scales Zambia",
        "meta_description": "Zambia's leading supplier of ZABS-certified truck weighbridges, industrial floor scales, retail POS scales, agricultural scales, and calibration services in Lusaka, Kitwe & Ndola.",
        "keywords": "weighbridges Zambia, industrial scales Lusaka, ZABS calibration Zambia, platform scales Kitwe, Global Weighing Equipments",
        "schema_type": "WebSite",
        "robots_directive": "index, follow",
    },
    {
        "route_path": "/shop",
        "page_name": "Online Shop",
        "h1_title": "Shop ZABS-Certified Weighing Equipment Online in Zambia",
        "seo_title": "Shop Weighing Equipment Online (ZMW) | Global Weighing Equipments Ltd Zambia",
        "meta_description": "Buy ZABS-certified platform scales, retail POS scales, livestock scales, load cells & weighbridges online in ZMW with MTN MoMo, Airtel Money & nationwide Zambia delivery.",
        "keywords": "buy digital scale Zambia, platform scale price ZMW, retail scale Lusaka, load cells Zambia",
        "schema_type": "CollectionPage",
        "robots_directive": "index, follow",
    },
    {
        "route_path": "/products",
        "page_name": "Equipment Catalogue",
        "h1_title": "Industrial & Commercial Weighing Equipment Catalogue",
        "seo_title": "Weighing Equipment Catalogue | Weighbridges, Platform & Retail Scales Zambia",
        "meta_description": "Explore our complete range of 30T–120T truck weighbridges, industrial platform scales, IP68 washdown bench scales, process controllers, and livestock scales.",
        "keywords": "weighing equipment catalogue Zambia, truck weighbridge specs, Dini Argeo Zambia, Zemic load cells",
        "schema_type": "CollectionPage",
        "robots_directive": "index, follow",
    },
    {
        "route_path": "/services",
        "page_name": "Calibration & Services",
        "h1_title": "ZABS Weighbridge Calibration, Civil Works & Maintenance Services",
        "seo_title": "ZABS Weighbridge Calibration & Scale Maintenance Services | Lusaka & Copperbelt",
        "meta_description": "20-ton certified test-weight truck dispatch for statutory ZABS weighbridge verification, industrial scale calibration, civil foundation works & 24/7 SLA support across Zambia.",
        "keywords": "weighbridge calibration Zambia, ZABS verification Lusaka, scale repair Copperbelt",
        "schema_type": "WebPage",
        "robots_directive": "index, follow",
    },
    {
        "route_path": "/about-us",
        "page_name": "About Us",
        "h1_title": "About Global Weighing Equipments Ltd — 10+ Years of Precision in Zambia",
        "seo_title": "About Global Weighing Equipments Ltd | Precision Weighing Specialists in Zambia",
        "meta_description": "Trusted for over 10 years across Lusaka, Kitwe, Ndola, and Choma. Supplying ZABS & OIML Class III weighing equipment for mining, agriculture, retail, and logistics.",
        "keywords": "Global Weighing Equipments Ltd Lusaka, weighing company Zambia",
        "schema_type": "WebPage",
        "robots_directive": "index, follow",
    },
    {
        "route_path": "/contact-us",
        "page_name": "Contact Us",
        "h1_title": "Contact Global Weighing Equipments Ltd — Lusaka & Regional Branches",
        "seo_title": "Contact Us & Request a Quote | Global Weighing Equipments Ltd Lusaka",
        "meta_description": "Visit Plot 17, Chitemene Road, Northmead, Lusaka or call +260 972 483 006 for weighbridge quotes, scale calibration, and nationwide technical support.",
        "keywords": "Global Weighing address Lusaka, weighbridge quote Zambia, Northmead Lusaka scales",
        "schema_type": "WebPage",
        "robots_directive": "index, follow",
    },
    {
        "route_path": "/blog",
        "page_name": "Knowledge Hub & Guides",
        "h1_title": "Industrial Weighing & ZABS Calibration Guides for Zambia",
        "seo_title": "Weighing & ZABS Calibration Guides | Global Weighing Equipments Ltd Blog",
        "meta_description": "Practical technical guides on ZABS legal-for-trade calibration, weighbridge civil foundations, mining haulage compliance, and choosing the right industrial scale in Zambia.",
        "keywords": "ZABS calibration guide Zambia, weighbridge maintenance tips, industrial weighing blog",
        "schema_type": "CollectionPage",
        "robots_directive": "index, follow",
    },
]


def ensure_seo_schema_and_defaults(db: Session):
    """Safely adds new SEO columns to existing tables and seeds default PageSeo entries."""
    alter_statements = [
        "ALTER TABLE categories ADD COLUMN seo_keywords TEXT DEFAULT ''",
        "ALTER TABLE categories ADD COLUMN image_alt VARCHAR(220) DEFAULT ''",
        "ALTER TABLE categories ADD COLUMN canonical_url VARCHAR(320) DEFAULT ''",
        "ALTER TABLE products ADD COLUMN seo_keywords TEXT DEFAULT ''",
        "ALTER TABLE products ADD COLUMN image_alt VARCHAR(220) DEFAULT ''",
        "ALTER TABLE products ADD COLUMN canonical_url VARCHAR(320) DEFAULT ''",
        "ALTER TABLE products ADD COLUMN product_condition VARCHAR(40) DEFAULT 'NewCondition'",
        "ALTER TABLE promotion_rules ADD COLUMN eligible_product_ids TEXT DEFAULT '[]'",
        "ALTER TABLE orders ADD COLUMN campaign_id INTEGER",
    ]
    for stmt in alter_statements:
        try:
            db.execute(text(stmt))
            db.commit()
        except Exception:
            db.rollback()

    for p in DEFAULT_PAGES_SEO:
        exists = db.query(PageSeo).filter(PageSeo.route_path == p["route_path"]).first()
        if not exists:
            db.add(PageSeo(**p))
    db.commit()


def invalidate_seo_caches(cache):
    """Clears cached sitemaps, robots.txt, and SEO payloads when catalog/SEO changes."""
    for key in (
        "seo:sitemap_index",
        "seo:sitemap_pages",
        "seo:sitemap_categories",
        "seo:sitemap_products",
        "seo:sitemap_blog",
        "seo:robots_txt",
        "seo:public_payload",
    ):
        try:
            cache.delete(key)
        except Exception:
            pass


def get_seo_settings_dict(db: Session) -> dict:
    rows = (
        db.query(StoreSetting)
        .filter(StoreSetting.setting_key.in_(["seo", "storefront_content", "general"]))
        .all()
    )
    data = {r.setting_key: json.loads(r.setting_value_json or "{}") for r in rows}
    seo = data.get("seo", {})
    content = data.get("storefront_content", {})
    general = data.get("general", {})

    canonical_domain = (seo.get("canonical_domain") or DEFAULT_CANONICAL_DOMAIN).rstrip("/")
    return {
        "meta_title": seo.get("meta_title")
        or "Global Weighing Equipments Ltd — Industrial Weighbridges & ZABS Scales Zambia",
        "meta_description": seo.get("meta_description")
        or "Leading supplier of weighbridges, industrial scales, retail POS scales, and ZABS-certified calibration services across Lusaka, Kitwe, Ndola, and Solwezi.",
        "canonical_domain": canonical_domain,
        "og_image": seo.get("og_image") or "/assets/img/logo-2.png",
        "google_site_verification": seo.get("google_site_verification") or "",
        "bing_site_verification": seo.get("bing_site_verification") or "",
        "ga4_measurement_id": seo.get("ga4_measurement_id") or "",
        "gtm_container_id": seo.get("gtm_container_id") or "",
        "robots_txt": seo.get("robots_txt") or "",
        "hero_announcement": content.get("hero_announcement")
        or "ZABS Certified Industrial Weighing Solutions Across All 10 Provinces",
        "trust_bar_text": content.get("trust_bar_text")
        or "ZABS Certified Calibration • Lipila MTN/Airtel/Zamtel & Card Payments • Nationwide Zambia Delivery",
        "store_name": general.get("store_name") or "Global Weighing Equipments Ltd",
        "store_phone": general.get("store_phone") or "+260 972 483 006",
        "store_email": general.get("store_email") or "info@globalweighing.co.zm",
        "store_address": general.get("store_address") or "Plot 17, Chitemene Road, Northmead, Lusaka, Zambia",
    }


def build_robots_txt(db: Session) -> str:
    cfg = get_seo_settings_dict(db)
    custom = (cfg.get("robots_txt") or "").strip()
    base = cfg["canonical_domain"]
    if custom:
        if "Sitemap:" not in custom:
            custom += f"\nSitemap: {base}/sitemap.xml\n"
        return custom

    lines = [
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin",
        "Disallow: /admin/",
        "Disallow: /globalzmadmin",
        "Disallow: /globalzmadmin/",
        "Disallow: /login",
        "Disallow: /api/v1/auth/",
        "Disallow: /api/v1/staff",
        "Disallow: /api/v1/orders",
        "Disallow: /api/v1/customers",
        "Disallow: /api/v1/payments",
        "Disallow: /api/v1/settings",
        "Disallow: /api/v1/seo/",
        "Disallow: /shop?q=",
        "Disallow: /products?q=",
        "",
        f"Sitemap: {base}/sitemap.xml",
    ]
    return "\n".join(lines) + "\n"


def _abs_url(base: str, path: str) -> str:
    if not path:
        return base
    if path.startswith("http://") or path.startswith("https://"):
        return path
    return f"{base}{path if path.startswith('/') else '/' + path}"


def build_sitemap_index_xml(db: Session) -> str:
    cfg = get_seo_settings_dict(db)
    base = cfg["canonical_domain"]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    subs = [
        f"{base}/sitemap-pages.xml",
        f"{base}/sitemap-categories.xml",
        f"{base}/sitemap-products.xml",
        f"{base}/sitemap-blog.xml",
    ]
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for loc in subs:
        lines.append("  <sitemap>")
        lines.append(f"    <loc>{xml_escape(loc)}</loc>")
        lines.append(f"    <lastmod>{today}</lastmod>")
        lines.append("  </sitemap>")
    lines.append("</sitemapindex>")
    return "\n".join(lines)


def build_pages_sitemap_xml(db: Session) -> str:
    cfg = get_seo_settings_dict(db)
    base = cfg["canonical_domain"]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    pages = db.query(PageSeo).order_by(PageSeo.id).all()
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for p in pages:
        if "noindex" in (p.robots_directive or "").lower():
            continue
        loc = p.canonical_url or _abs_url(base, p.route_path)
        lastmod = (p.updated_at or today)[:10]
        prio = "1.0" if p.route_path == "/" else "0.9" if p.route_path in ("/shop", "/products") else "0.75"
        freq = "daily" if p.route_path in ("/shop", "/blog") else "weekly"
        lines.extend([
            "  <url>",
            f"    <loc>{xml_escape(loc)}</loc>",
            f"    <lastmod>{xml_escape(lastmod)}</lastmod>",
            f"    <changefreq>{freq}</changefreq>",
            f"    <priority>{prio}</priority>",
            "  </url>",
        ])
    lines.append("</urlset>")
    return "\n".join(lines)


def build_categories_sitemap_xml(db: Session) -> str:
    cfg = get_seo_settings_dict(db)
    base = cfg["canonical_domain"]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    cats = db.query(Category).filter(Category.is_visible == True).order_by(Category.id).all()
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ]
    for c in cats:
        if not c.slug:
            continue
        loc = c.canonical_url or f"{base}/products?category={c.slug}"
        lines.append("  <url>")
        lines.append(f"    <loc>{xml_escape(loc)}</loc>")
        lines.append(f"    <lastmod>{today}</lastmod>")
        lines.append("    <changefreq>weekly</changefreq>")
        lines.append("    <priority>0.85</priority>")
        if c.image:
            lines.append("    <image:image>")
            lines.append(f"      <image:loc>{xml_escape(_abs_url(base, c.image))}</image:loc>")
            lines.append(f"      <image:title>{xml_escape(c.image_alt or c.name)}</image:title>")
            lines.append("    </image:image>")
        lines.append("  </url>")
    lines.append("</urlset>")
    return "\n".join(lines)


def build_products_sitemap_xml(db: Session) -> str:
    cfg = get_seo_settings_dict(db)
    base = cfg["canonical_domain"]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    prods = db.query(Product).filter(Product.status == "published").order_by(desc(Product.id)).all()
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ]
    for p in prods:
        if not p.slug:
            continue
        loc = p.canonical_url or f"{base}/products/{p.slug}"
        lastmod = (p.updated_at or p.created_at or today)[:10]
        lines.append("  <url>")
        lines.append(f"    <loc>{xml_escape(loc)}</loc>")
        lines.append(f"    <lastmod>{xml_escape(lastmod)}</lastmod>")
        lines.append("    <changefreq>weekly</changefreq>")
        lines.append("    <priority>0.85</priority>")
        imgs = [p.main_image] if p.main_image else []
        try:
            gal = json.loads(p.gallery_json or "[]")
            if isinstance(gal, list):
                for g in gal:
                    if g and g not in imgs:
                        imgs.append(g)
        except Exception:
            pass
        for img in imgs[:5]:
            lines.append("    <image:image>")
            lines.append(f"      <image:loc>{xml_escape(_abs_url(base, img))}</image:loc>")
            lines.append(f"      <image:title>{xml_escape(p.image_alt or p.name)}</image:title>")
            lines.append("    </image:image>")
        lines.append("  </url>")
    lines.append("</urlset>")
    return "\n".join(lines)


def build_blog_sitemap_xml(db: Session) -> str:
    cfg = get_seo_settings_dict(db)
    base = cfg["canonical_domain"]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    posts = db.query(BlogArticle).filter(BlogArticle.status == "published").order_by(desc(BlogArticle.id)).all()
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ]
    for post in posts:
        if not post.slug:
            continue
        loc = post.canonical_url or f"{base}/blog/{post.slug}"
        lastmod = (post.updated_at or post.published_at or today)[:10]
        lines.append("  <url>")
        lines.append(f"    <loc>{xml_escape(loc)}</loc>")
        lines.append(f"    <lastmod>{xml_escape(lastmod)}</lastmod>")
        lines.append("    <changefreq>monthly</changefreq>")
        lines.append("    <priority>0.75</priority>")
        if post.featured_image:
            lines.append("    <image:image>")
            lines.append(f"      <image:loc>{xml_escape(_abs_url(base, post.featured_image))}</image:loc>")
            lines.append(f"      <image:title>{xml_escape(post.featured_image_alt or post.title)}</image:title>")
            lines.append("    </image:image>")
        lines.append("  </url>")
    lines.append("</urlset>")
    return "\n".join(lines)


def run_seo_audit(db: Session, triggered_by: str = "Administrator") -> dict:
    """Runs an automated technical & on-page SEO audit across pages, products, categories, blog & redirects."""
    issues = []
    passed = 0
    total_checked = 0

    def add_issue(severity: str, entity_type: str, entity_name: str, field: str, message: str, recommendation: str):
        issues.append({
            "severity": severity,  # critical | warning
            "entity_type": entity_type,
            "entity_name": entity_name,
            "field": field,
            "message": message,
            "recommendation": recommendation,
        })

    cfg = get_seo_settings_dict(db)

    # 1. Global SEO & Analytics readiness
    total_checked += 3
    if not cfg.get("google_site_verification"):
        add_issue("warning", "Global SEO", "Search Console", "google_site_verification",
                  "Google Search Console verification token is not configured.",
                  "Add your Google Search Console HTML tag token in SEO → Global Settings.")
    else:
        passed += 1

    if not cfg.get("ga4_measurement_id"):
        add_issue("warning", "Global SEO", "Analytics", "ga4_measurement_id",
                  "Google Analytics 4 (GA4) Measurement ID is not set.",
                  "Add your GA4 Measurement ID (G-XXXXXXXXXX) to track organic conversions.")
    else:
        passed += 1

    if not cfg.get("canonical_domain") or "localhost" in cfg.get("canonical_domain", ""):
        add_issue("critical", "Global SEO", "Canonical Domain", "canonical_domain",
                  "Canonical public domain is missing or points to localhost.",
                  "Set canonical domain to https://www.globalweighing.co.zm.")
    else:
        passed += 1

    seen_titles = {}
    seen_descs = {}

    # 2. Pages SEO
    for p in db.query(PageSeo).all():
        total_checked += 1
        title = (p.seo_title or "").strip()
        desc_txt = (p.meta_description or "").strip()
        h1 = (p.h1_title or "").strip()

        if not title:
            add_issue("critical", "Page", p.route_path, "seo_title", f"Page '{p.page_name}' is missing an SEO title.", "Add a unique 50–60 character SEO title.")
        else:
            key = title.lower()
            if key in seen_titles:
                add_issue("warning", "Page", p.route_path, "seo_title", f"Duplicate title shared with {seen_titles[key]}.", "Make each page title unique.")
            else:
                seen_titles[key] = f"Page {p.route_path}"

        if not desc_txt:
            add_issue("critical", "Page", p.route_path, "meta_description", f"Page '{p.page_name}' is missing a meta description.", "Write a compelling 130–160 character meta description.")
        elif len(desc_txt) < 70:
            add_issue("warning", "Page", p.route_path, "meta_description", f"Meta description on '{p.page_name}' is too short ({len(desc_txt)} chars).", "Expand to 130–160 characters for better SERP CTR.")
        else:
            dkey = desc_txt.lower()
            if dkey in seen_descs:
                add_issue("warning", "Page", p.route_path, "meta_description", f"Duplicate meta description shared with {seen_descs[dkey]}.", "Write a unique meta description per page.")
            else:
                seen_descs[dkey] = f"Page {p.route_path}"

        if not h1:
            add_issue("warning", "Page", p.route_path, "h1_title", f"Page '{p.page_name}' has no primary H1 heading configured.", "Set a single clear H1 heading.")

        if title and desc_txt and h1:
            passed += 1

    # 3. Published Products SEO
    for prod in db.query(Product).filter(Product.status == "published").all():
        total_checked += 1
        title = (prod.seo_title or "").strip()
        desc_txt = (prod.seo_description or prod.short_description or "").strip()
        alt = (prod.image_alt or "").strip()

        if not title:
            add_issue("critical", "Product", prod.name, "seo_title", f"Product '{prod.name}' is missing an SEO title.", "Set a unique SEO title in Products → Edit.")
        else:
            key = title.lower()
            if key in seen_titles:
                add_issue("warning", "Product", prod.name, "seo_title", f"Duplicate SEO title with {seen_titles[key]}.", "Differentiate product title with model/capacity.")
            else:
                seen_titles[key] = f"Product {prod.sku}"

        if not desc_txt:
            add_issue("critical", "Product", prod.name, "seo_description", f"Product '{prod.name}' is missing a meta description.", "Add a descriptive 140–160 char product meta description.")

        if not prod.main_image:
            add_issue("warning", "Product", prod.name, "main_image", f"Product '{prod.name}' has no main product image.", "Upload an optimized WebP image to MinIO.")
        elif not alt:
            add_issue("warning", "Product", prod.name, "image_alt", f"Product '{prod.name}' is missing image alt text.", "Add descriptive alt text (e.g. model + capacity + Zambia).")

        if title and desc_txt and prod.main_image and alt:
            passed += 1

    # 4. Visible Categories SEO
    for cat in db.query(Category).filter(Category.is_visible == True).all():
        total_checked += 1
        title = (cat.seo_title or "").strip()
        desc_txt = (cat.seo_description or cat.description or "").strip()
        if not title:
            add_issue("warning", "Category", cat.name, "seo_title", f"Category '{cat.name}' is missing an SEO title.", "Add a category SEO title in SEO Manager.")
        if not desc_txt:
            add_issue("warning", "Category", cat.name, "seo_description", f"Category '{cat.name}' is missing a meta description.", "Add a search-optimized category description.")
        if not cat.image_alt and cat.image:
            add_issue("warning", "Category", cat.name, "image_alt", f"Category '{cat.name}' image is missing alt text.", "Set descriptive alt text for the category image.")
        if title and desc_txt:
            passed += 1

    # 5. Redirect Chains & Loops
    redirects = db.query(SeoRedirect).filter(SeoRedirect.is_active == True).all()
    src_map = {r.source_path.strip(): r.target_path.strip() for r in redirects}
    for r in redirects:
        total_checked += 1
        src = r.source_path.strip()
        tgt = r.target_path.strip()
        if src == tgt:
            add_issue("critical", "Redirect", src, "target_path", f"Redirect loop detected: {src} -> {tgt}.", "Update target_path to a valid final destination.")
        elif tgt in src_map:
            add_issue("warning", "Redirect", src, "target_path", f"Redirect chain detected: {src} -> {tgt} -> {src_map[tgt]}.", "Point source_path directly to the final destination.")
        else:
            passed += 1

    critical_count = sum(1 for i in issues if i["severity"] == "critical")
    warning_count = sum(1 for i in issues if i["severity"] == "warning")
    score = max(0, min(100, round((passed / max(1, total_checked)) * 100)))
    summary = f"Checked {total_checked} SEO items: {passed} passed, {critical_count} critical, {warning_count} warnings."

    rec = SeoAuditRecord(
        run_at=utc_now_iso(),
        triggered_by=triggered_by,
        score=score,
        total_checked=total_checked,
        critical_count=critical_count,
        warning_count=warning_count,
        passed_count=passed,
        issues_json=json.dumps(issues),
        summary=summary,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)

    return {
        "id": rec.id,
        "run_at": rec.run_at,
        "triggered_by": rec.triggered_by,
        "score": score,
        "total_checked": total_checked,
        "critical_count": critical_count,
        "warning_count": warning_count,
        "passed_count": passed,
        "issues": issues,
        "summary": summary,
    }


def render_ssr_html(db: Session, path: str) -> tuple[int, str]:
    """
    Renders crawler-ready semantic HTML with full meta tags, canonical URL,
    OpenGraph, Twitter Cards, and Schema.org JSON-LD so Googlebot/Bingbot
    can index pages, products, categories, and articles without JS execution.
    """
    cfg = get_seo_settings_dict(db)
    base = cfg["canonical_domain"]
    clean_path = "/" + (path or "/").strip("/")
    if clean_path == "//":
        clean_path = "/"

    # Check redirects first
    redir = (
        db.query(SeoRedirect)
        .filter(SeoRedirect.source_path == clean_path, SeoRedirect.is_active == True)
        .first()
    )
    if redir:
        if redir.status_code == 410:
            return 410, f"<!DOCTYPE html><html><head><meta name='robots' content='noindex'><title>410 Gone</title></head><body><h1>410 Content Permanently Removed</h1></body></html>"
        # 301/302 handled by caller or meta refresh fallback
        target = _abs_url(base, redir.target_path)
        return redir.status_code, target

    title = cfg["meta_title"]
    desc = cfg["meta_description"]
    canonical = _abs_url(base, clean_path)
    og_image = _abs_url(base, cfg["og_image"])
    robots = "index, follow"
    h1 = cfg["store_name"]
    body_html = ""
    json_ld_blocks = [
        {
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            "name": cfg["store_name"],
            "url": base,
            "telephone": cfg["store_phone"],
            "email": cfg["store_email"],
            "priceRange": "ZMW",
            "address": {
                "@type": "PostalAddress",
                "streetAddress": cfg["store_address"],
                "addressLocality": "Lusaka",
                "addressCountry": "ZM",
            },
        }
    ]

    status_code = 200

    if clean_path.startswith("/products/") and len(clean_path) > len("/products/"):
        slug = clean_path.split("/products/", 1)[1].strip("/")
        prod = db.query(Product).filter(Product.slug == slug, Product.status == "published").first()
        if not prod:
            return 404, "<!DOCTYPE html><html><head><meta name='robots' content='noindex'><title>Product Not Found | Global Weighing Equipments Ltd</title></head><body><h1>404 Product Not Found</h1><a href='/shop'>Browse All Equipment</a></body></html>"
        title = prod.seo_title or f"{prod.name} | Global Weighing Equipments Ltd Zambia"
        desc = prod.seo_description or prod.short_description or desc
        canonical = prod.canonical_url or f"{base}/products/{prod.slug}"
        og_image = _abs_url(base, prod.main_image or cfg["og_image"])
        h1 = prod.name
        eff_price = prod.sale_price if (prod.sale_price and prod.sale_price > 0) else prod.regular_price
        avail = "https://schema.org/InStock" if prod.stock_quantity > 0 else "https://schema.org/OutOfStock"

        prod_schema = {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": prod.name,
            "sku": prod.sku,
            "image": [og_image],
            "description": prod.full_description or prod.short_description or desc,
            "brand": {"@type": "Brand", "name": prod.brand.name if prod.brand else "Global Weighing Equipments Ltd"},
            "category": prod.category.name if prod.category else "Weighing Equipment",
            "offers": {
                "@type": "Offer",
                "url": canonical,
                "priceCurrency": "ZMW",
                "price": round(float(eff_price or 0), 2),
                "availability": avail,
                "itemCondition": f"https://schema.org/{prod.product_condition or 'NewCondition'}",
            },
        }
        reviews = (
            db.query(ProductReview)
            .filter(ProductReview.product_id == prod.id, ProductReview.status == "Approved")
            .all()
        )
        if reviews:
            avg_r = round(sum(r.rating for r in reviews) / len(reviews), 2)
            prod_schema["aggregateRating"] = {
                "@type": "AggregateRating",
                "ratingValue": avg_r,
                "reviewCount": len(reviews),
            }
        json_ld_blocks.append(prod_schema)
        body_html = f"<p>{html.escape(prod.short_description or '')}</p><p>Price: ZMW {eff_price:,.2f} | SKU: {html.escape(prod.sku)}</p><p>{html.escape(prod.full_description or '')}</p>"
    elif clean_path.startswith("/blog/") and len(clean_path) > len("/blog/"):
        slug = clean_path.split("/blog/", 1)[1].strip("/")
        post = db.query(BlogArticle).filter(BlogArticle.slug == slug, BlogArticle.status == "published").first()
        if not post:
            return 404, "<!DOCTYPE html><html><head><meta name='robots' content='noindex'><title>Article Not Found</title></head><body><h1>404 Article Not Found</h1></body></html>"
        title = post.seo_title or f"{post.title} | Global Weighing Equipments Ltd"
        desc = post.seo_description or post.excerpt or desc
        canonical = post.canonical_url or f"{base}/blog/{post.slug}"
        og_image = _abs_url(base, post.featured_image or cfg["og_image"])
        h1 = post.title
        json_ld_blocks.append({
            "@context": "https://schema.org",
            "@type": "Article",
            "headline": post.title,
            "description": desc,
            "image": [og_image],
            "datePublished": post.published_at,
            "dateModified": post.updated_at,
            "author": {"@type": "Person", "name": post.author_name},
            "publisher": {"@type": "Organization", "name": cfg["store_name"]},
        })
        body_html = f"<p>{html.escape(post.excerpt or '')}</p><article>{html.escape(post.content or '')}</article>"
    else:
        page_seo = db.query(PageSeo).filter(PageSeo.route_path == clean_path).first()
        if page_seo:
            title = page_seo.seo_title or title
            desc = page_seo.meta_description or desc
            h1 = page_seo.h1_title or h1
            canonical = page_seo.canonical_url or canonical
            robots = page_seo.robots_directive or robots
            if page_seo.og_image:
                og_image = _abs_url(base, page_seo.og_image)

        prods = db.query(Product).filter(Product.status == "published").limit(20).all()
        cats = db.query(Category).filter(Category.is_visible == True).all()
        links_html = "".join(
            f"<li><a href='/products/{html.escape(p.slug)}'>{html.escape(p.name)} — ZMW {(p.sale_price or p.regular_price):,.2f}</a></li>"
            for p in prods
        )
        cat_html = "".join(
            f"<li><a href='/products?category={html.escape(c.slug)}'>{html.escape(c.name)}</a></li>"
            for c in cats
        )
        body_html = f"<p>{html.escape(desc)}</p><h2>Categories</h2><ul>{cat_html}</ul><h2>Featured Equipment</h2><ul>{links_html}</ul>"

    verif_tags = ""
    if cfg.get("google_site_verification"):
        verif_tags += f'<meta name="google-site-verification" content="{html.escape(cfg["google_site_verification"])}" />\n'
    if cfg.get("bing_site_verification"):
        verif_tags += f'<meta name="msvalidate.01" content="{html.escape(cfg["bing_site_verification"])}" />\n'

    ld_scripts = "\n".join(
        f'<script type="application/ld+json">{json.dumps(blk)}</script>'
        for blk in json_ld_blocks
    )

    rendered = f"""<!DOCTYPE html>
<html lang="en-ZM">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(desc)}" />
  <meta name="robots" content="{html.escape(robots)}" />
  <link rel="canonical" href="{html.escape(canonical)}" />
  {verif_tags}
  <meta property="og:locale" content="en_ZM" />
  <meta property="og:site_name" content="{html.escape(cfg['store_name'])}" />
  <meta property="og:title" content="{html.escape(title)}" />
  <meta property="og:description" content="{html.escape(desc)}" />
  <meta property="og:url" content="{html.escape(canonical)}" />
  <meta property="og:image" content="{html.escape(og_image)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{html.escape(title)}" />
  <meta name="twitter:description" content="{html.escape(desc)}" />
  <meta name="twitter:image" content="{html.escape(og_image)}" />
  {ld_scripts}
</head>
<body>
  <main>
    <h1>{html.escape(h1)}</h1>
    {body_html}
  </main>
</body>
</html>"""
    return status_code, rendered
