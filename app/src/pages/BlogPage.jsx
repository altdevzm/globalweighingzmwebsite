import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applyPageSEO, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';

export default function BlogPage({ onOpenQuote }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const activeCategory = searchParams.get('category') || '';

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (activeCategory) params.set('category', activeCategory);
    if (searchParams.get('q')) params.set('q', searchParams.get('q'));

    setLoading(true);
    fetch(`/api/v1/public/blog${params.toString() ? `?${params.toString()}` : ''}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (active) setArticles(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setArticles([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeCategory, searchParams]);

  useEffect(() => {
    let active = true;
    fetchPublicSeoConfig().then((seo) => {
      if (!active) return;
      if (seo) {
        initAnalytics({
          ga4MeasurementId: seo.ga4_measurement_id,
          gtmContainerId: seo.gtm_container_id,
        });
      }
      const isSearch = Boolean(searchParams.get('q'));
      applyPageSEO({
        title: 'Weighing Guides & ZABS Compliance Blog | Global Weighing Equipments Ltd',
        description:
          'Technical guides on ZABS weighbridge verification, industrial scale calibration, mining & agriculture weighing in Lusaka, Kitwe, Ndola, and Solwezi.',
        keywords: 'ZABS calibration Zambia, weighbridge guide Lusaka, industrial scale maintenance Zambia',
        pathname: '/blog',
        canonicalDomain: seo?.canonical_domain,
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        pageOverride: seo?.pages?.['/blog'],
        robots: isSearch ? 'noindex, follow' : 'index, follow',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Blog & Guides', path: '/blog' },
        ],
      });
    });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const categories = ['Technical Guides', 'ZABS Compliance', 'Mining & Industry', 'Agriculture', 'Retail POS'];

  const handleSearch = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (searchTerm.trim()) next.set('q', searchTerm.trim());
    else next.delete('q');
    setSearchParams(next);
  };

  return (
    <main className="py-5" style={{ backgroundColor: '#f8fafc', minHeight: '70vh' }}>
      <div className="container">
        <nav aria-label="breadcrumb" className="mb-3">
          <ol className="breadcrumb small mb-0">
            <li className="breadcrumb-item"><Link to="/">Home</Link></li>
            <li className="breadcrumb-item active" aria-current="page">Weighing Guides &amp; Blog</li>
          </ol>
        </nav>

        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4 pb-3 border-bottom">
          <div>
            <span className="badge text-bg-danger mb-2">TECHNICAL KNOWLEDGE BASE</span>
            <h1 className="h2 fw-bold mb-1" style={{ color: '#0f172a' }}>
              Industrial Weighing &amp; ZABS Compliance Guides
            </h1>
            <p className="text-muted mb-0">
              Practical engineering resources for Zambian mining, logistics, agriculture, and retail operations.
            </p>
          </div>
          <form onSubmit={handleSearch} className="d-flex gap-2" style={{ maxWidth: 360, width: '100%' }}>
            <input
              type="search"
              className="form-control"
              placeholder="Search guides..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search blog guides"
            />
            <button type="submit" className="btn btn-dark px-3">Search</button>
          </form>
        </div>

        <div className="d-flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            className={`btn btn-sm ${!activeCategory ? 'btn-danger' : 'btn-outline-secondary'}`}
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('category');
              setSearchParams(next);
            }}
          >
            All Topics
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm ${activeCategory === cat ? 'btn-danger' : 'btn-outline-secondary'}`}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.set('category', cat);
                setSearchParams(next);
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-5 text-muted">Loading technical articles...</div>
        ) : articles.length === 0 ? (
          <div className="card border-0 shadow-sm p-5 text-center">
            <h2 className="h5 fw-bold mb-2">No matching guides found</h2>
            <p className="text-muted mb-3">
              Try another keyword or contact our Lusaka engineering team for ZABS calibration advice.
            </p>
            <div>
              <button
                type="button"
                className="btn btn-danger me-2"
                onClick={() => onOpenQuote?.('Technical Consultation')}
              >
                Ask an Engineer
              </button>
              <Link to="/shop" className="btn btn-outline-dark">Browse Weighing Equipment</Link>
            </div>
          </div>
        ) : (
          <div className="row g-4">
            {articles.map((article) => (
              <div key={article.id} className="col-12 col-md-6 col-lg-4">
                <article className="card h-100 border-0 shadow-sm overflow-hidden">
                  <Link to={`/blog/${article.slug}`} className="text-decoration-none">
                    <img
                      src={article.featured_image || '/assets/img/industrial-scales.png'}
                      alt={article.image_alt || article.title}
                      className="card-img-top"
                      loading="lazy"
                      width="400"
                      height="220"
                      style={{ height: 220, objectFit: 'cover' }}
                    />
                  </Link>
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-center small text-muted mb-2">
                      <span className="badge bg-light text-danger border">{article.category || 'Technical Guide'}</span>
                      <span>{(article.published_at || '').slice(0, 10)}</span>
                    </div>
                    <h2 className="h5 fw-bold mb-2">
                      <Link to={`/blog/${article.slug}`} className="text-dark text-decoration-none">
                        {article.title}
                      </Link>
                    </h2>
                    <p className="text-muted small flex-grow-1 mb-3">{article.excerpt}</p>
                    <div className="d-flex justify-content-between align-items-center pt-2 border-top small">
                      <span className="text-muted">{article.author_name || 'GWE Engineering'}</span>
                      <Link to={`/blog/${article.slug}`} className="fw-semibold text-danger text-decoration-none">
                        Read Guide &rarr;
                      </Link>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
