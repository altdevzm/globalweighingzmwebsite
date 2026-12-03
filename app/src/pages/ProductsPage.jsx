import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import { IconArrowRight, IconSearch, IconClose } from '../components/Icons';
import {
  PRODUCTS_CATALOG,
  PRODUCT_CATEGORIES,
  FEATURED_EQUIPMENT_SLIDES,
} from '../data/siteData';
import { downloadProductDatasheet } from '../utils/datasheetGenerator';
import { applyPageSEO, buildAbsoluteUrl, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';

export default function ProductsPage({ onOpenQuote }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('category') || 'all';
  const initialQuery = searchParams.get('q') || '';

  const [activeCategory, setActiveCategory] = useState(initialCat);
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    const cat = searchParams.get('category') || 'all';
    const q = searchParams.get('q') || '';
    setActiveCategory(cat);
    setSearchTerm(q);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    fetchPublicSeoConfig().then((seo) => {
      if (!active) return;
      if (seo) initAnalytics({ ga4MeasurementId: seo.ga4_measurement_id, gtmContainerId: seo.gtm_container_id });
      const domain = seo?.canonical_domain || 'https://globalweighingzm.com';
      const isSearch = Boolean(searchTerm.trim());
      const catObj = PRODUCT_CATEGORIES.find((c) => c.id === activeCategory);
      const path = activeCategory && activeCategory !== 'all' ? `/products?category=${activeCategory}` : '/products';
      applyPageSEO({
        title: catObj && activeCategory !== 'all'
          ? `${catObj.label} in Zambia | Global Weighing Equipments Ltd`
          : 'Weighbridges, Industrial & Retail Scales Catalogue | Global Weighing Zambia',
        description:
          'Browse ZABS-certified weighbridges, platform scales, retail POS scales, agricultural livestock scales, and digital load cell indicators in Zambia.',
        pathname: path,
        canonicalDomain: domain,
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        pageOverride: activeCategory === 'all' ? seo?.pages?.['/products'] : null,
        robots: isSearch ? 'noindex, follow' : 'index, follow',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Products', path: '/products' },
          ...(catObj && activeCategory !== 'all' ? [{ name: catObj.label, path }] : []),
        ],
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: catObj && activeCategory !== 'all' ? catObj.label : 'Weighing Equipment Catalogue',
          url: buildAbsoluteUrl(domain, path),
        },
      });
    });
    return () => { active = false; };
  }, [activeCategory, searchTerm]);

  const handleCategoryChange = (catId) => {
    setActiveCategory(catId);
    const nextParams = {};
    if (catId !== 'all') nextParams.category = catId;
    if (searchTerm.trim()) nextParams.q = searchTerm.trim();
    setSearchParams(nextParams);
  };

  const filteredProducts = useMemo(() => {
    return PRODUCTS_CATALOG.filter((item) => {
      const matchesCat = activeCategory === 'all' || item.category === activeCategory;
      const q = searchTerm.trim().toLowerCase();
      if (!q) return matchesCat;
      const matchesQuery =
        item.title.toLowerCase().includes(q) ||
        item.shortDesc.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.features.some((f) => f.toLowerCase().includes(q));
      return matchesCat && matchesQuery;
    });
  }, [activeCategory, searchTerm]);

  return (
    <>
      <Breadcrumb title="Products" currentLabel="Products" />
      <div className="site-content" id="content">
        <div
          className="elementor elementor-1001"
          data-elementor-id="1001"
          data-elementor-post-type="page"
          data-elementor-type="wp-page"
        >
          <div
            className="elementor-element elementor-element-396aa3c e-flex e-con-boxed e-con e-parent gw-section-surface"
            data-element_type="container"
            data-id="396aa3c"
          >
            <div className="e-con-inner">
              <div className="elementor-element elementor-element-4f5c9c7 elementor-widget elementor-widget-konstic-service-grid-widget w-100">
                <div className="elementor-widget-container">
                  {/* Professional Filter & Search Toolbar */}
                  <div className="gw-products-toolbar mb-5">
                    <div className="gw-category-pills" role="tablist" aria-label="Product Categories">
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          role="tab"
                          aria-selected={activeCategory === cat.id}
                          className={`gw-category-pill ${
                            activeCategory === cat.id ? 'is-active' : ''
                          }`}
                          onClick={() => handleCategoryChange(cat.id)}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="gw-product-search-box">
                      <span className="gw-search-icon">
                        <IconSearch size={16} />
                      </span>
                      <input
                        type="search"
                        placeholder="Filter by product, capacity, or industry..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label="Filter products"
                      />
                      {searchTerm && (
                        <button
                          type="button"
                          className="gw-clear-search"
                          onClick={() => setSearchTerm('')}
                          aria-label="Clear filter"
                        >
                          <IconClose size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Main Product Cards Grid */}
                  {filteredProducts.length === 0 ? (
                    <div className="gw-empty-products text-center py-5">
                      <h4>No matching weighing equipment found</h4>
                      <p className="mt-2 mb-4">
                        Try clearing your search filter or view all product categories.
                      </p>
                      <button
                        type="button"
                        className="theme-btn border-0"
                        onClick={() => {
                          setSearchTerm('');
                          handleCategoryChange('all');
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="row g-4">
                      {filteredProducts.map((product) => (
                        <div className="col-xl-4 col-lg-6 col-md-6" key={product.id}>
                          <div className="service-box-items items-bg gw-product-card">
                            <div className="service-thumb">
                              <Link to={`/products/${product.id}`}>
                                <img alt={product.title} src={product.image} />
                              </Link>
                              <div className="icon">
                                <img alt="" src={product.icon} />
                              </div>
                              <span className="gw-capacity-tag">{product.capacity}</span>
                            </div>
                            <div className="service-content">
                              <h2 className="number">{product.number}</h2>
                              <h3>
                                <Link to={`/products/${product.id}`}>{product.title}</Link>
                              </h3>
                              <p>{product.shortDesc}</p>
                              <div className="gw-card-actions d-flex flex-wrap align-items-center gap-2 mt-3">
                                <Link
                                  className="theme-btn border-0"
                                  to={`/products/${product.id}`}
                                >
                                  <span>EXPLORE MORE</span> <IconArrowRight size={15} />
                                </Link>
                                <button
                                  type="button"
                                  className="gw-quote-quick-btn"
                                  onClick={() => downloadProductDatasheet(product)}
                                  title="Download Technical Specification Datasheet"
                                >
                                  <i className="fas fa-file-pdf me-1"></i> PDF Datasheet
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Featured Individual Models Showcase */}
                  <div className="gw-featured-models-section mt-5 pt-4">
                    <div className="section-title mb-4">
                      <h6>
                        <i className="fa-sharp fa-solid fa-hammer me-2"></i>POPULAR MODELS &amp; SPECIFICATIONS
                      </h6>
                      <h2 className="mt-2">Featured Weighing Equipment</h2>
                    </div>
                    <div className="row g-4">
                      {FEATURED_EQUIPMENT_SLIDES.filter(
                        (item) => activeCategory === 'all' || item.category === activeCategory
                      ).map((model) => {
                        const parentProduct =
                          PRODUCTS_CATALOG.find((p) => p.category === model.category) ||
                          PRODUCTS_CATALOG[0];
                        return (
                          <div className="col-lg-6" key={model.id}>
                            <div className="gw-model-spec-card">
                              <div className="gw-model-spec-img">
                                <img src={model.image} alt={model.title} />
                              </div>
                              <div className="gw-model-spec-body">
                                <div>
                                  <div className="gw-model-badges">
                                    <span className="gw-badge-red">{model.categoryLabel}</span>
                                    <span className="gw-badge-dark">{model.capacity}</span>
                                  </div>
                                  <h4>
                                    <Link to={`/products/${parentProduct.id}`}>
                                      {model.title}
                                    </Link>
                                  </h4>
                                  <p>{model.shortDesc}</p>
                                  <ul className="gw-spec-list">
                                    {model.specs.slice(0, 3).map((s, i) => (
                                      <li key={i}>
                                        <i className="fas fa-check text-danger me-2"></i>
                                        {s}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="mt-3 d-flex flex-wrap gap-2">
                                  <Link
                                    className="theme-btn border-0"
                                    to={`/products/${parentProduct.id}`}
                                  >
                                    <span>Full Specs &amp; Datasheet</span>
                                    <IconArrowRight size={15} />
                                  </Link>
                                  <button
                                    type="button"
                                    className="gw-quote-quick-btn"
                                    onClick={() => onOpenQuote(model.title)}
                                  >
                                    Get Quote
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Preview Modal if triggered */}
      {selectedProduct && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProduct(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-detail-title"
        >
          <div className="gw-modal-card gw-product-modal-card">
            <button
              type="button"
              className="gw-modal-close"
              onClick={() => setSelectedProduct(null)}
              aria-label="Close product details"
            >
              <IconClose size={18} />
            </button>
            <div className="row g-4 align-items-center">
              <div className="col-md-5">
                <div className="gw-product-modal-img-wrap">
                  <img src={selectedProduct.image} alt={selectedProduct.title} />
                </div>
              </div>
              <div className="col-md-7">
                <span className="gw-modal-badge">
                  <i className="fa-sharp fa-solid fa-hammer me-2"></i>
                  {selectedProduct.certification}
                </span>
                <h3 id="product-detail-title" className="mt-2">
                  {selectedProduct.title}
                </h3>
                <p className="gw-product-modal-capacity">
                  <strong>Capacity Range:</strong> {selectedProduct.capacity}
                </p>
                <p className="mt-2">{selectedProduct.description}</p>
                <div className="d-flex flex-wrap gap-3 mt-4">
                  <Link
                    to={`/products/${selectedProduct.id}`}
                    className="theme-btn border-0"
                    onClick={() => setSelectedProduct(null)}
                  >
                    <span>Open Full Spec Page</span>
                    <IconArrowRight size={15} />
                  </Link>
                  <button
                    type="button"
                    className="gw-btn-outline"
                    onClick={() => downloadProductDatasheet(selectedProduct)}
                  >
                    <i className="fas fa-file-pdf me-1"></i> Download PDF Datasheet
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
