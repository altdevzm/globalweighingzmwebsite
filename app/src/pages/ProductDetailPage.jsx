import React, { useState, useEffect } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import LightboxModal from '../components/LightboxModal';
import { IconArrowRight, IconArrowLeft } from '../components/Icons';
import { PRODUCTS_CATALOG, COMPANY_INFO } from '../data/siteData';
import {
  downloadProductDatasheet,
  printProductDatasheet,
} from '../utils/datasheetGenerator';
import { applyPageSEO, buildProductSchema, fetchPublicSeoConfig, initAnalytics, trackSeoEvent } from '../utils/seo';
import { apiRequest } from '../services/api';

export default function ProductDetailPage({ onOpenQuote }) {
  const { id } = useParams();
  const staticProduct = PRODUCTS_CATALOG.find((p) => p.id === id || p.category === id);
  const [dbProduct, setDbProduct] = useState(null);
  const [dbLoading, setDbLoading] = useState(!staticProduct);

  useEffect(() => {
    let active = true;
    apiRequest('/public/products?status=published')
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        const match = items.find(
          (p) =>
            p.slug === id ||
            String(p.id) === String(id) ||
            (p.sku && p.sku.toLowerCase() === String(id).toLowerCase())
        );
        if (match) {
          const allImgs = Array.from(
            new Set(
              [match.main_image, ...(Array.isArray(match.gallery) ? match.gallery : [])].filter(
                Boolean
              )
            )
          );
          setDbProduct({
            id: match.slug,
            title: match.name,
            modelCode: match.sku,
            category: match.category_slug,
            categoryLabel: match.category_name,
            capacity: match.capacity_label || 'Industrial Capacity',
            certification: match.certification || 'ZABS & OIML Class III Certified',
            image: match.main_image,
            image_alt: match.image_alt || match.name,
            seo_title: match.seo_title || '',
            seo_description: match.seo_description || '',
            seo_keywords: match.seo_keywords || '',
            canonical_url: match.canonical_url || '',
            product_condition: match.product_condition || 'NewCondition',
            effective_price: match.effective_price || match.sale_price || match.regular_price || 0,
            in_stock: match.in_stock,
            stock_quantity: match.stock_quantity,
            brand_name: match.brand_name,
            icon: '/assets/img/icon-1.png',
            gallery: allImgs.length > 0 ? allImgs : [match.main_image],
            shortDesc: match.short_description || match.name,
            description: match.full_description || match.short_description || match.name,
            features: Array.isArray(match.tags) && match.tags.length > 0 ? match.tags : ['ZABS Certified', 'Nationwide Delivery & Support'],
            applications: [match.category_name, 'Zambia Commercial & Industrial Trade'],
            technicalSpecs:
              Array.isArray(match.specs) && match.specs.length > 0
                ? match.specs
                : [
                    { label: 'Model / SKU', value: match.sku },
                    { label: 'Capacity', value: match.capacity_label || 'Standard' },
                    { label: 'Certification', value: match.certification || 'ZABS Class III' },
                    { label: 'Warranty', value: match.warranty || '24 Months' },
                  ],
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setDbLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const product = dbProduct || staticProduct;

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewForm, setReviewForm] = useState({
    customer_name: '',
    customer_email: '',
    rating: 5,
    comment: '',
  });
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    apiRequest('/public/reviews')
      .then((res) => setReviews(res.items || []))
      .catch(() => {});
  }, [id]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewForm.customer_name.trim() || !reviewForm.comment.trim()) return;
    setReviewBusy(true);
    setReviewMsg('');
    try {
      await apiRequest('/public/reviews', {
        method: 'POST',
        body: JSON.stringify({
          product_name: product?.title || 'Weighing Equipment',
          customer_name: reviewForm.customer_name.trim(),
          customer_email: reviewForm.customer_email.trim(),
          rating: Number(reviewForm.rating || 5),
          comment: reviewForm.comment.trim(),
        }),
      });
      setReviewMsg('Thank you! Your review has been submitted for moderation.');
      setReviewForm({ customer_name: '', customer_email: '', rating: 5, comment: '' });
    } catch (err) {
      setReviewMsg(err.message || 'Could not submit review.');
    } finally {
      setReviewBusy(false);
    }
  };

  useEffect(() => {
    if (!product) return;
    let active = true;
    fetchPublicSeoConfig().then((seo) => {
      if (!active) return;
      if (seo) {
        initAnalytics({
          ga4MeasurementId: seo.ga4_measurement_id,
          gtmContainerId: seo.gtm_container_id,
        });
      }
      const domain = seo?.canonical_domain || 'https://globalweighingzm.com';
      const productSchema = buildProductSchema(
        domain,
        {
          ...product,
          name: product.title,
          slug: product.id,
          sku: product.modelCode,
          category_name: product.categoryLabel,
          main_image: product.image,
          short_description: product.shortDesc,
        },
        reviews
      );
      applyPageSEO({
        title: product.seo_title || `${product.title} — ${product.categoryLabel} | Global Weighing Zambia`,
        description: product.seo_description || product.shortDesc,
        keywords: product.seo_keywords || `${product.title}, ${product.categoryLabel}, ZABS weighing Zambia`,
        pathname: `/products/${product.id}`,
        canonicalUrl: product.canonical_url || `/products/${product.id}`,
        canonicalDomain: domain,
        ogImage: product.image,
        ogType: 'product',
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Products', path: '/products' },
          { name: product.title, path: `/products/${product.id}` },
        ],
        jsonLd: productSchema,
      });
      trackSeoEvent('view_item', {
        currency: 'ZMW',
        value: Number(product.effective_price || 0),
        items: [{ item_id: product.modelCode || product.id, item_name: product.title, item_category: product.categoryLabel }],
      });
    });
    return () => { active = false; };
  }, [product, reviews]);

  if (dbLoading && !product) {
    return (
      <div className="container py-5 text-center">
        <h4>Loading product details...</h4>
      </div>
    );
  }

  if (!product) {
    return <Navigate to="/products" replace />;
  }

  const galleryImages =
    product.gallery && product.gallery.length > 0 ? product.gallery : [product.image];

  const lightboxItems = galleryImages.map((imgUrl, idx) => ({
    id: `${product.id}-img-${idx}`,
    title: `${product.title} — View ${idx + 1}`,
    category: product.categoryLabel,
    location: 'Global Weighing Equipments Ltd — Zambia',
    capacityInstalled: product.capacity,
    image: imgUrl,
    summary: product.shortDesc,
  }));

  const relatedProducts = PRODUCTS_CATALOG.filter((p) => p.id !== product.id).slice(0, 3);

  return (
    <>
      <Breadcrumb title={product.title} currentLabel={product.title} />

      <div className="site-content" id="content">
        <div className="gw-product-detail-section gw-section-surface py-5">
          <div className="container">
            {/* Back to Catalog Bar */}
            <div className="gw-detail-topbar mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
              <Link to="/products" className="gw-back-catalog-link">
                <IconArrowLeft size={16} />
                <span>Back to All Weighing Products</span>
              </Link>
              <div className="gw-detail-meta-pills">
                <span className="gw-badge-red">{product.categoryLabel}</span>
                <span className="gw-badge-dark">Model: {product.modelCode}</span>
              </div>
            </div>

            {/* Main Product Hero Card */}
            <div className="gw-detail-hero-card mb-5">
              <div className="row g-4 align-items-start">
                {/* Left Column: Interactive Gallery */}
                <div className="col-lg-5">
                  <div
                    className="gw-detail-main-img"
                    onClick={() => setLightboxOpen(true)}
                    role="button"
                    tabIndex={0}
                    title="Click to enlarge in full-screen lightbox"
                  >
                    <img
                      src={galleryImages[activeImageIdx] || product.image}
                      alt={product.title}
                    />
                    <span className="gw-zoom-hint">
                      <i className="fas fa-search-plus me-1"></i> Click to Enlarge
                    </span>
                  </div>

                  {galleryImages.length > 1 && (
                    <div className="gw-detail-thumbs mt-3">
                      {galleryImages.map((imgUrl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className={`gw-detail-thumb-btn ${
                            idx === activeImageIdx ? 'is-active' : ''
                          }`}
                          onClick={() => setActiveImageIdx(idx)}
                          aria-label={`View image ${idx + 1}`}
                        >
                          <img src={imgUrl} alt={`${product.title} thumbnail ${idx + 1}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right Column: Overview, Badges, Key Features & CTAs */}
                <div className="col-lg-7">
                  <div className="gw-detail-summary">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                      <span className="gw-modal-badge">
                        <i className="fa-sharp fa-solid fa-hammer me-2"></i>
                        {product.certification}
                      </span>
                      <span className="gw-warranty-pill">
                        <i className="fas fa-shield-alt me-1"></i>
                        {product.warranty}
                      </span>
                    </div>

                    <h2 className="gw-detail-title">{product.title}</h2>
                    <p className="gw-detail-lead">{product.shortDesc}</p>

                    <div className="gw-detail-highlights-grid my-3">
                      <div className="gw-highlight-box">
                        <span className="gw-highlight-label">Capacity Range</span>
                        <strong>{product.capacity}</strong>
                      </div>
                      <div className="gw-highlight-box">
                        <span className="gw-highlight-label">Compliance Standard</span>
                        <strong>{product.certification}</strong>
                      </div>
                      <div className="gw-highlight-box">
                        <span className="gw-highlight-label">Service Coverage</span>
                        <strong>Lusaka, Kitwe, Ndola &amp; Choma</strong>
                      </div>
                    </div>

                    <p className="gw-detail-description">
                      {product.longDescription || product.description}
                    </p>

                    {/* Action Buttons: Request Quote + Download Datasheet + Print PDF */}
                    <div className="gw-detail-cta-row mt-4 pt-3 border-top d-flex flex-wrap align-items-center gap-3">
                      <button
                        type="button"
                        className="theme-btn border-0"
                        onClick={() => onOpenQuote(product.title)}
                      >
                        <span>Request Custom Quote</span>
                        <IconArrowRight size={16} />
                      </button>

                      <button
                        type="button"
                        className="gw-btn-datasheet"
                        onClick={() => downloadProductDatasheet(product)}
                      >
                        <i className="fas fa-file-download me-2"></i>
                        <span>Download Spec Sheet</span>
                      </button>

                      <button
                        type="button"
                        className="gw-btn-outline"
                        onClick={() => printProductDatasheet(product)}
                      >
                        <i className="fas fa-print me-2"></i>
                        <span>Print / PDF Datasheet</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Technical Specifications Table & Key Engineering Features */}
            <div className="row g-4 mb-5">
              <div className="col-lg-7">
                <div className="gw-spec-table-card h-100">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div>
                      <span className="gw-modal-badge">Engineering Data</span>
                      <h3 className="mt-2 mb-0">Full Technical Specifications</h3>
                    </div>
                    <button
                      type="button"
                      className="gw-spec-download-link"
                      onClick={() => downloadProductDatasheet(product)}
                    >
                      <i className="fas fa-download me-1"></i> Save Datasheet (.HTML/PDF)
                    </button>
                  </div>

                  <div className="table-responsive">
                    <table className="gw-tech-spec-table">
                      <tbody>
                        {(product.technicalSpecs || []).map((row, idx) => (
                          <tr key={idx}>
                            <th>{row.label}</th>
                            <td>{row.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="gw-spec-side-card mb-4">
                  <h4>
                    <i className="fas fa-cogs text-danger me-2"></i>
                    Key Features &amp; Capabilities
                  </h4>
                  <ul className="gw-detail-feature-list mt-3">
                    {product.features.map((feat, idx) => (
                      <li key={idx}>
                        <i className="fas fa-check-circle text-danger me-2"></i>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {product.applications && (
                  <div className="gw-spec-side-card mb-4">
                    <h4>
                      <i className="fas fa-industry text-danger me-2"></i>
                      Recommended Industry Applications
                    </h4>
                    <ul className="gw-detail-feature-list mt-3">
                      {product.applications.map((app, idx) => (
                        <li key={idx}>
                          <i className="fas fa-arrow-circle-right text-danger me-2"></i>
                          <span>{app}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="gw-spec-support-banner">
                  <h5>Need Installation or 20-Ton Calibration?</h5>
                  <p>
                    Our certified technicians provide turnkey installation, civil foundation works, and ZABS legal-for-trade calibration across all 10 provinces of Zambia.
                  </p>
                  <div className="d-flex flex-wrap gap-2 mt-3">
                    <a href={`tel:${COMPANY_INFO.phoneRaw}`} className="theme-btn">
                      <i className="fas fa-phone-alt me-1"></i> {COMPANY_INFO.phoneMobile}
                    </a>
                    <Link to="/services" className="gw-btn-outline">
                      View Services
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* Verified Customer Reviews & Submission */}
            <div className="gwe-ebay-filter-card my-5 p-4">
              <div className="row g-4">
                <div className="col-lg-7">
                  <h4 className="fw-bold mb-3">
                    <i className="fas fa-star text-warning me-2"></i>
                    Verified Customer Reviews ({reviews.length})
                  </h4>
                  {reviews.length === 0 ? (
                    <p className="text-muted small">
                      No published reviews yet. Be the first to review {product.title}.
                    </p>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {reviews.slice(0, 6).map((rev) => (
                        <div key={rev.id} className="border-bottom pb-3">
                          <div className="d-flex align-items-center justify-content-between mb-1">
                            <strong>{rev.customer_name}</strong>
                            <span className="text-warning small">
                              {'★'.repeat(Math.max(1, Math.min(5, Number(rev.rating || 5))))}
                            </span>
                          </div>
                          <p className="small mb-1">{rev.comment}</p>
                          {rev.admin_reply && (
                            <div className="small text-muted ps-3 border-start border-danger">
                              <strong>Global Weighing Reply:</strong> {rev.admin_reply}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="col-lg-5">
                  <h5 className="fw-bold mb-3">Write a Review</h5>
                  <form onSubmit={handleSubmitReview} className="d-flex flex-column gap-2">
                    <input
                      type="text"
                      required
                      className="gw-input"
                      placeholder="Your Name / Company"
                      value={reviewForm.customer_name}
                      onChange={(e) =>
                        setReviewForm((f) => ({ ...f, customer_name: e.target.value }))
                      }
                    />
                    <input
                      type="email"
                      className="gw-input"
                      placeholder="Email (optional)"
                      value={reviewForm.customer_email}
                      onChange={(e) =>
                        setReviewForm((f) => ({ ...f, customer_email: e.target.value }))
                      }
                    />
                    <select
                      className="gw-input"
                      value={reviewForm.rating}
                      onChange={(e) =>
                        setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))
                      }
                    >
                      <option value={5}>★★★★★ (5 / 5 — Excellent)</option>
                      <option value={4}>★★★★☆ (4 / 5 — Very Good)</option>
                      <option value={3}>★★★☆☆ (3 / 5 — Good)</option>
                      <option value={2}>★★☆☆☆ (2 / 5 — Fair)</option>
                      <option value={1}>★☆☆☆☆ (1 / 5 — Poor)</option>
                    </select>
                    <textarea
                      required
                      rows={3}
                      className="gw-input"
                      placeholder="Share your experience with accuracy, calibration, or delivery..."
                      value={reviewForm.comment}
                      onChange={(e) =>
                        setReviewForm((f) => ({ ...f, comment: e.target.value }))
                      }
                    />
                    <button
                      type="submit"
                      className="gwe-ebay-btn-primary justify-content-center"
                      disabled={reviewBusy}
                    >
                      {reviewBusy ? 'Submitting...' : 'Submit Review'}
                    </button>
                    {reviewMsg && <small className="text-success fw-semibold">{reviewMsg}</small>}
                  </form>
                </div>
              </div>
            </div>

            {/* Related Weighing Solutions */}
            <div className="gw-related-products pt-4 border-top">
              <div className="d-flex flex-wrap align-items-center justify-content-between mb-4">
                <div>
                  <span className="gw-modal-badge">Explore More</span>
                  <h3 className="mt-2">Other Weighing Categories</h3>
                </div>
                <Link to="/products" className="gw-back-catalog-link">
                  <span>View Full Catalog</span> <IconArrowRight size={15} />
                </Link>
              </div>
              <div className="row g-4">
                {relatedProducts.map((item) => (
                  <div className="col-lg-4 col-md-6" key={item.id}>
                    <div className="service-box-items items-bg gw-product-card h-100">
                      <div className="service-thumb">
                        <img alt={item.title} src={item.image} />
                        <div className="icon">
                          <img alt="" src={item.icon} />
                        </div>
                        <span className="gw-capacity-tag">{item.capacity}</span>
                      </div>
                      <div className="service-content">
                        <h3>
                          <Link to={`/products/${item.id}`}>{item.title}</Link>
                        </h3>
                        <p>{item.shortDesc}</p>
                        <Link className="theme-btn mt-2" to={`/products/${item.id}`}>
                          <span>VIEW SPECS</span> <IconArrowRight size={15} />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <LightboxModal
        isOpen={lightboxOpen}
        items={lightboxItems}
        currentIndex={activeImageIdx}
        onClose={() => setLightboxOpen(false)}
        onPrev={() =>
          setActiveImageIdx((prev) => (prev - 1 + lightboxItems.length) % lightboxItems.length)
        }
        onNext={() => setActiveImageIdx((prev) => (prev + 1) % lightboxItems.length)}
        onSelectIndex={(idx) => setActiveImageIdx(idx)}
        onOpenQuote={onOpenQuote}
      />
    </>
  );
}
