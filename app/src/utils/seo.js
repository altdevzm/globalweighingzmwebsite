/**
 * Dynamic SEO, OpenGraph, Twitter Card, Schema.org JSON-LD & GA4/GTM Analytics Manager
 * for Global Weighing Equipments Ltd (https://www.globalweighing.co.zm)
 */

const DEFAULT_CANONICAL_DOMAIN = 'https://globalweighingzm.com';
const DEFAULT_OG_IMAGE = '/assets/img/logo-2.png';

let _seoConfigPromise = null;
let _gaInitializedId = '';
let _gtmInitializedId = '';

function upsertMeta(selector, attrName, attrValue, content) {
  let el = document.head.querySelector(selector);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel, href, extraAttrs = {}) {
  if (!href) return;
  const selector = extraAttrs.hreflang
    ? `link[rel="${rel}"][hreflang="${extraAttrs.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    Object.entries(extraAttrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function upsertJsonLd(id, schemaObj) {
  let el = document.getElementById(id);
  if (!schemaObj) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = id;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(schemaObj);
}

export function buildAbsoluteUrl(domain, path = '/') {
  const base = (domain || DEFAULT_CANONICAL_DOMAIN).replace(/\/+$/, '');
  if (!path) return base;
  if (/^https?:\/\//i.test(path)) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function fetchPublicSeoConfig(forceRefresh = false) {
  if (!forceRefresh && _seoConfigPromise) return _seoConfigPromise;
  _seoConfigPromise = fetch('/api/v1/public/seo')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return _seoConfigPromise;
}

export function initAnalytics({ ga4MeasurementId = '', gtmContainerId = '' } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const gtmId = (gtmContainerId || '').trim();
  const ga4Id = (ga4MeasurementId || '').trim();

  if (gtmId && /^GTM-[A-Z0-9]+$/i.test(gtmId) && _gtmInitializedId !== gtmId) {
    _gtmInitializedId = gtmId;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
    document.head.appendChild(s);
  }

  if (ga4Id && /^G-[A-Z0-9]+$/i.test(ga4Id) && _gaInitializedId !== ga4Id) {
    _gaInitializedId = ga4Id;
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', ga4Id, { send_page_view: false });
  }
}

export function trackSeoEvent(eventName, params = {}) {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, ...params });
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  } catch {
    // Ignore analytics errors so storefront UX is never impacted
  }
}

export function buildLocalBusinessSchema(domain, localBiz = {}) {
  const base = (domain || DEFAULT_CANONICAL_DOMAIN).replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${base}/#localbusiness`,
    name: localBiz.name || 'Global Weighing Equipments Ltd',
    url: base,
    logo: buildAbsoluteUrl(base, DEFAULT_OG_IMAGE),
    image: buildAbsoluteUrl(base, DEFAULT_OG_IMAGE),
    telephone: localBiz.telephone || '+260 972 483006',
    email: localBiz.email || 'info@globalweighing.co.zm',
    priceRange: localBiz.priceRange || 'ZMW',
    address: {
      '@type': 'PostalAddress',
      streetAddress: localBiz.streetAddress || 'Plot 17, Chitemene Road Northmead',
      addressLocality: localBiz.addressLocality || 'Lusaka',
      addressRegion: localBiz.addressRegion || 'Lusaka Province',
      addressCountry: localBiz.addressCountry || 'ZM',
    },
    areaServed: localBiz.areaServed || ['Lusaka', 'Kitwe', 'Ndola', 'Solwezi', 'Livingstone', 'Chipata', 'Zambia'],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '08:00',
        closes: '17:00',
      },
    ],
  };
}

export function buildWebsiteSchema(domain) {
  const base = (domain || DEFAULT_CANONICAL_DOMAIN).replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    url: base,
    name: 'Global Weighing Equipments Ltd',
    inLanguage: 'en-ZM',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${base}/shop?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbSchema(domain, items = []) {
  if (!items || !items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildAbsoluteUrl(domain, item.path || '/'),
    })),
  };
}

export function buildProductSchema(domain, product, reviews = []) {
  if (!product) return null;
  const base = (domain || DEFAULT_CANONICAL_DOMAIN).replace(/\/+$/, '');
  const price = Number(product.effective_price || product.sale_price || product.regular_price || 0);
  const conditionMap = {
    NewCondition: 'https://schema.org/NewCondition',
    UsedCondition: 'https://schema.org/UsedCondition',
    RefurbishedCondition: 'https://schema.org/RefurbishedCondition',
  };
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku || undefined,
    description: product.seo_description || product.short_description || product.name,
    image: [buildAbsoluteUrl(base, product.main_image || DEFAULT_OG_IMAGE)],
    brand: {
      '@type': 'Brand',
      name: product.brand_name || 'Global Weighing Equipments Ltd',
    },
    category: product.category_name || 'Industrial Weighing Equipment',
    offers: {
      '@type': 'Offer',
      url: buildAbsoluteUrl(base, product.canonical_url || `/shop?product=${product.slug || product.id}`),
      priceCurrency: 'ZMW',
      price: price.toFixed(2),
      itemCondition: conditionMap[product.product_condition] || 'https://schema.org/NewCondition',
      availability:
        product.in_stock === false || Number(product.stock_quantity || 0) <= 0
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: 'Global Weighing Equipments Ltd',
      },
    },
  };
  // Only include AggregateRating & Review when genuine verified reviews exist
  if (Array.isArray(reviews) && reviews.length > 0) {
    const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 5), 0);
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: (sum / reviews.length).toFixed(1),
      reviewCount: reviews.length,
    };
    schema.review = reviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.customer_name || 'Verified Customer' },
      reviewRating: { '@type': 'Rating', ratingValue: Number(r.rating || 5), bestRating: 5, worstRating: 1 },
      reviewBody: r.comment || '',
      datePublished: (r.created_at || '').slice(0, 10) || undefined,
    }));
  }
  return schema;
}

export function buildArticleSchema(domain, article) {
  if (!article) return null;
  const base = (domain || DEFAULT_CANONICAL_DOMAIN).replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.seo_title || article.title,
    description: article.seo_description || article.excerpt,
    image: [buildAbsoluteUrl(base, article.featured_image || DEFAULT_OG_IMAGE)],
    datePublished: article.published_at || article.created_at,
    dateModified: article.updated_at || article.published_at || article.created_at,
    author: {
      '@type': 'Person',
      name: article.author_name || 'Global Weighing Engineering Team',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Global Weighing Equipments Ltd',
      logo: {
        '@type': 'ImageObject',
        url: buildAbsoluteUrl(base, DEFAULT_OG_IMAGE),
      },
    },
    mainEntityOfPage: buildAbsoluteUrl(base, article.canonical_url || `/blog/${article.slug}`),
  };
}

export function applyPageSEO({
  title,
  description,
  keywords = '',
  pathname = '/',
  canonicalUrl = '',
  canonicalDomain = DEFAULT_CANONICAL_DOMAIN,
  ogImage = DEFAULT_OG_IMAGE,
  ogType = 'website',
  robots = 'index, follow',
  googleVerification = '',
  bingVerification = '',
  localBusiness = {},
  breadcrumbs = null,
  jsonLd = null,
  pageOverride = null,
}) {
  const effectiveTitle = pageOverride?.seo_title || title;
  const effectiveDesc = pageOverride?.seo_description || description;
  const effectiveKeywords = pageOverride?.seo_keywords || keywords;
  const effectiveRobots = robots !== 'index, follow' ? robots : (pageOverride?.robots || robots);
  const effectiveOgImage = pageOverride?.og_image || ogImage || DEFAULT_OG_IMAGE;

  const finalCanonicalUrl = buildAbsoluteUrl(
    canonicalDomain,
    canonicalUrl || pageOverride?.canonical_url || pathname
  );
  const absoluteImage = buildAbsoluteUrl(canonicalDomain, effectiveOgImage);

  if (effectiveTitle) document.title = effectiveTitle;
  upsertLink('canonical', finalCanonicalUrl);
  upsertLink('alternate', finalCanonicalUrl, { hreflang: 'en-zm' });

  upsertMeta('meta[name="description"]', 'name', 'description', effectiveDesc);
  upsertMeta('meta[name="keywords"]', 'name', 'keywords', effectiveKeywords);
  upsertMeta('meta[name="robots"]', 'name', 'robots', effectiveRobots);
  upsertMeta('meta[name="google-site-verification"]', 'name', 'google-site-verification', googleVerification);
  upsertMeta('meta[name="msvalidate.01"]', 'name', 'msvalidate.01', bingVerification);

  // OpenGraph
  upsertMeta('meta[property="og:locale"]', 'property', 'og:locale', 'en_ZM');
  upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Global Weighing Equipments Ltd');
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', ogType);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', effectiveTitle);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', effectiveDesc);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', finalCanonicalUrl);
  upsertMeta('meta[property="og:image"]', 'property', 'og:image', absoluteImage);

  // Twitter Card
  upsertMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', effectiveTitle);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', effectiveDesc);
  upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absoluteImage);

  // Base LocalBusiness & WebSite JSON-LD
  upsertJsonLd('gwe-seo-org-jsonld', buildLocalBusinessSchema(canonicalDomain, localBusiness));
  upsertJsonLd('gwe-seo-website-jsonld', buildWebsiteSchema(canonicalDomain));

  // Optional BreadcrumbList JSON-LD
  upsertJsonLd('gwe-seo-breadcrumb-jsonld', breadcrumbs ? buildBreadcrumbSchema(canonicalDomain, breadcrumbs) : null);

  // Optional Page/Product/Article-specific JSON-LD
  upsertJsonLd('gwe-seo-page-jsonld', jsonLd || null);

  // Track page_view in GA4/GTM if configured
  trackSeoEvent('page_view', {
    page_title: effectiveTitle,
    page_location: finalCanonicalUrl,
    page_path: pathname,
  });
}
