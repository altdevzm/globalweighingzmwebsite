import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { applyPageSEO, buildArticleSchema, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';

export default function BlogDetailPage({ onOpenQuote }) {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/v1/public/blog/${encodeURIComponent(slug || '')}`)
      .then((r) => {
        if (!r.ok) throw new Error('Not found');
        return r.json();
      })
      .then((data) => {
        if (!active) return;
        setArticle(data.article || null);
        setRelated(Array.isArray(data.related) ? data.related : []);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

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
      if (notFound) {
        applyPageSEO({
          title: 'Article Not Found | Global Weighing Equipments Ltd',
          description: 'The requested technical article could not be found.',
          pathname: `/blog/${slug || ''}`,
          robots: 'noindex, nofollow',
          canonicalDomain: seo?.canonical_domain,
        });
        return;
      }
      if (!article) return;
      applyPageSEO({
        title: article.seo_title || `${article.title} | Global Weighing Equipments Ltd`,
        description: article.seo_description || article.excerpt,
        keywords: article.seo_keywords || (article.tags || []).join(', '),
        pathname: `/blog/${article.slug}`,
        canonicalUrl: article.canonical_url || `/blog/${article.slug}`,
        canonicalDomain: seo?.canonical_domain,
        ogImage: article.featured_image,
        ogType: 'article',
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Blog & Guides', path: '/blog' },
          { name: article.title, path: `/blog/${article.slug}` },
        ],
        jsonLd: buildArticleSchema(seo?.canonical_domain, article),
      });
    });
    return () => {
      active = false;
    };
  }, [article, notFound, slug]);

  if (loading) {
    return (
      <main className="py-5 text-center" style={{ minHeight: '60vh' }}>
        <div className="container text-muted">Loading article...</div>
      </main>
    );
  }

  if (notFound || !article) {
    return (
      <main className="py-5" style={{ minHeight: '60vh' }}>
        <div className="container text-center">
          <h1 className="h3 fw-bold mb-2">Article Not Found</h1>
          <p className="text-muted mb-4">This guide may have been moved or unpublished.</p>
          <Link to="/blog" className="btn btn-danger">Back to All Guides</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="py-5" style={{ backgroundColor: '#ffffff' }}>
      <div className="container" style={{ maxWidth: 920 }}>
        <nav aria-label="breadcrumb" className="mb-3">
          <ol className="breadcrumb small mb-0">
            <li className="breadcrumb-item"><Link to="/">Home</Link></li>
            <li className="breadcrumb-item"><Link to="/blog">Blog &amp; Guides</Link></li>
            <li className="breadcrumb-item active" aria-current="page">{article.title}</li>
          </ol>
        </nav>

        <header className="mb-4">
          <span className="badge text-bg-danger mb-2">{article.category || 'Technical Guide'}</span>
          <h1 className="display-6 fw-bold mb-3" style={{ color: '#0f172a' }}>{article.title}</h1>
          <div className="d-flex flex-wrap gap-3 text-muted small pb-3 border-bottom">
            <span>By <strong>{article.author_name || 'GWE Engineering Team'}</strong> ({article.author_role || 'ZABS Calibration Specialist'})</span>
            <span>Published: {(article.published_at || '').slice(0, 10)}</span>
            {article.updated_at && <span>Updated: {article.updated_at.slice(0, 10)}</span>}
          </div>
        </header>

        {article.featured_image && (
          <figure className="mb-4">
            <img
              src={article.featured_image}
              alt={article.image_alt || article.title}
              className="img-fluid rounded-3 shadow-sm w-100"
              width="900"
              height="460"
              style={{ maxHeight: 460, objectFit: 'cover' }}
            />
          </figure>
        )}

        <article
          className="fs-6 lh-lg text-dark mb-5"
          dangerouslySetInnerHTML={{ __html: article.content_html || `<p>${article.excerpt || ''}</p>` }}
        />

        {Array.isArray(article.tags) && article.tags.length > 0 && (
          <div className="d-flex flex-wrap gap-2 mb-5">
            {article.tags.map((t) => (
              <span key={t} className="badge bg-light text-dark border px-3 py-2">#{t}</span>
            ))}
          </div>
        )}

        <div className="p-4 rounded-3 border bg-light d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-5">
          <div>
            <h2 className="h5 fw-bold mb-1">Need ZABS-Certified Weighing Equipment or Calibration?</h2>
            <p className="text-muted small mb-0">
              Speak directly with our Lusaka &amp; Copperbelt engineering specialists for a tailored quotation.
            </p>
          </div>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-danger" onClick={() => onOpenQuote?.(article.title)}>
              Request Quote
            </button>
            <Link to="/shop" className="btn btn-outline-dark">Shop Equipment</Link>
          </div>
        </div>

        {related.length > 0 && (
          <section className="pt-4 border-top">
            <h2 className="h4 fw-bold mb-3">Related Technical Guides</h2>
            <div className="row g-3">
              {related.map((rel) => (
                <div key={rel.id} className="col-12 col-md-4">
                  <div className="card h-100 border-0 shadow-sm">
                    <div className="card-body">
                      <div className="small text-danger fw-semibold mb-1">{rel.category}</div>
                      <h3 className="h6 fw-bold mb-2">
                        <Link to={`/blog/${rel.slug}`} className="text-dark text-decoration-none">
                          {rel.title}
                        </Link>
                      </h3>
                      <p className="small text-muted mb-0">{rel.excerpt}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
