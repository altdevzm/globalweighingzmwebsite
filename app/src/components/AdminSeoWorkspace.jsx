import React, { useState, useEffect, useCallback } from 'react';

function computeSeoCompleteness({ title = '', description = '', keywords = '', canonical = '', imageAlt = '', h1 = '' }) {
  let score = 0;
  const tips = [];
  const tLen = (title || '').trim().length;
  const dLen = (description || '').trim().length;

  if (tLen >= 30 && tLen <= 65) score += 25;
  else if (tLen > 0) {
    score += 12;
    tips.push(tLen < 30 ? 'SEO title is short (aim for 30–65 chars)' : 'SEO title may truncate in SERPs (>65 chars)');
  } else {
    tips.push('Missing SEO title');
  }

  if (dLen >= 70 && dLen <= 165) score += 25;
  else if (dLen > 0) {
    score += 12;
    tips.push(dLen < 70 ? 'Meta description is short (aim for 70–165 chars)' : 'Meta description may truncate (>165 chars)');
  } else {
    tips.push('Missing meta description');
  }

  if ((keywords || '').trim().length > 0) score += 15;
  else tips.push('Add target Zambian keywords');

  if ((canonical || '').trim().length > 0) score += 15;
  else tips.push('Canonical URL defaults automatically');

  if ((imageAlt || '').trim().length > 0 || (h1 || '').trim().length > 0) score += 20;
  else tips.push('Add H1 / image alt text');

  return { score: Math.min(100, score), tips };
}

export default function AdminSeoWorkspace({ apiRequest, showNotice, PUBLIC_STOREFRONT_URL, confirmAction }) {
  const [subTab, setSubTab] = useState('global');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);

  const [globalForm, setGlobalForm] = useState({
    canonical_domain: 'https://www.globalweighing.co.zm',
    meta_title: '',
    meta_description: '',
    og_image: '/assets/img/logo-2.png',
    google_site_verification: '',
    bing_site_verification: '',
    ga4_measurement_id: '',
    gtm_container_id: '',
    robots_txt_custom: '',
  });

  const [selectedPage, setSelectedPage] = useState(null);
  const [pageForm, setPageForm] = useState({
    route_path: '/',
    page_name: 'Homepage',
    seo_title: '',
    seo_description: '',
    seo_keywords: '',
    canonical_url: '',
    og_image: '/assets/img/logo-2.png',
    robots: 'index, follow',
    h1_text: '',
    schema_type: 'WebPage',
  });

  const [redirectForm, setRedirectForm] = useState({
    source_path: '',
    target_path: '/',
    status_code: 301,
    notes: '',
  });

  const [blogForm, setBlogForm] = useState({
    id: null,
    title: '',
    slug: '',
    category: 'Technical Guides',
    author_name: 'GWE Engineering Team',
    author_role: 'ZABS Calibration Specialist',
    featured_image: '/assets/img/industrial-scales.png',
    image_alt: '',
    excerpt: '',
    content_html: '',
    tags: '',
    seo_title: '',
    seo_description: '',
    seo_keywords: '',
    status: 'published',
  });

  const [editingProdSeo, setEditingProdSeo] = useState(null);
  const [editingCatSeo, setEditingCatSeo] = useState(null);
  const [auditing, setAuditing] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/seo/overview');
      setOverview(data);
      if (data?.settings) {
        setGlobalForm({
          canonical_domain: data.settings.canonical_domain || 'https://www.globalweighing.co.zm',
          meta_title: data.settings.meta_title || '',
          meta_description: data.settings.meta_description || '',
          og_image: data.settings.og_image || '/assets/img/logo-2.png',
          google_site_verification: data.settings.google_site_verification || '',
          bing_site_verification: data.settings.bing_site_verification || '',
          ga4_measurement_id: data.settings.ga4_measurement_id || '',
          gtm_container_id: data.settings.gtm_container_id || '',
          robots_txt_custom: data.settings.robots_txt_custom || '',
        });
      }
      if (Array.isArray(data?.pages) && data.pages.length > 0 && !selectedPage) {
        const first = data.pages[0];
        setSelectedPage(first);
        setPageForm({ ...first });
      }
    } catch (err) {
      showNotice(err.message || 'Could not load SEO overview', 'error');
    } finally {
      setLoading(false);
    }
  }, [apiRequest, showNotice, selectedPage]);

  useEffect(() => {
    loadOverview();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const baseDomain = (globalForm.canonical_domain || 'https://www.globalweighing.co.zm').replace(/\/+$/, '');
  const storefrontBase = (PUBLIC_STOREFRONT_URL || baseDomain).replace(/\/shop\/?$/, '');

  const handleSaveGlobal = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/settings', {
        method: 'POST',
        body: JSON.stringify({
          setting_key: 'seo',
          setting_value: globalForm,
        }),
      });
      showNotice('Global SEO, verification & analytics settings saved', { category: 'updated' });
      loadOverview();
    } catch (err) {
      showNotice(err.message || 'Failed to save SEO settings', 'error');
    }
  };

  const handleSavePageSeo = async (e) => {
    e.preventDefault();
    try {
      const endpoint = pageForm.id ? `/seo/pages/${pageForm.id}` : '/seo/pages';
      const method = pageForm.id ? 'PUT' : 'POST';
      await apiRequest(endpoint, { method, body: JSON.stringify(pageForm) });
      showNotice(`Saved SEO metadata for ${pageForm.route_path}`, { category: 'updated' });
      loadOverview();
    } catch (err) {
      showNotice(err.message || 'Failed to save page SEO', 'error');
    }
  };

  const handleSaveProductSeo = async (e) => {
    e.preventDefault();
    if (!editingProdSeo) return;
    try {
      await apiRequest(`/products/${editingProdSeo.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          slug: editingProdSeo.slug,
          seo_title: editingProdSeo.seo_title,
          seo_description: editingProdSeo.seo_description,
          seo_keywords: editingProdSeo.seo_keywords,
          image_alt: editingProdSeo.image_alt,
          canonical_url: editingProdSeo.canonical_url,
          product_condition: editingProdSeo.product_condition,
        }),
      });
      showNotice(`Updated SEO for ${editingProdSeo.name}`, { category: 'updated' });
      setEditingProdSeo(null);
      loadOverview();
    } catch (err) {
      showNotice(err.message || 'Failed to save product SEO', 'error');
    }
  };

  const handleSaveCategorySeo = async (e) => {
    e.preventDefault();
    if (!editingCatSeo) return;
    try {
      await apiRequest(`/categories/${editingCatSeo.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          slug: editingCatSeo.slug,
          seo_title: editingCatSeo.seo_title,
          seo_description: editingCatSeo.seo_description,
          seo_keywords: editingCatSeo.seo_keywords,
          image_alt: editingCatSeo.image_alt,
          canonical_url: editingCatSeo.canonical_url,
        }),
      });
      showNotice(`Updated SEO for ${editingCatSeo.name}`, { category: 'updated' });
      setEditingCatSeo(null);
      loadOverview();
    } catch (err) {
      showNotice(err.message || 'Failed to save category SEO', 'error');
    }
  };

  const handleCreateRedirect = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/seo/redirects', { method: 'POST', body: JSON.stringify(redirectForm) });
      showNotice(`Redirect created: ${redirectForm.source_path} -> ${redirectForm.target_path}`, { category: 'created' });
      setRedirectForm({ source_path: '', target_path: '/', status_code: 301, notes: '' });
      loadOverview();
    } catch (err) {
      showNotice(err.message || 'Failed to create redirect', 'error');
    }
  };

  const handleDeleteRedirect = async (r) => {
    const ok = confirmAction
      ? await confirmAction({
          title: 'Delete Redirect Rule',
          message: `Remove ${r.status_code} redirect from "${r.source_path}"?`,
          confirmLabel: 'Delete Redirect',
          tone: 'danger',
        })
      : true;
    if (!ok) return;
    await apiRequest(`/seo/redirects/${r.id}`, { method: 'DELETE' });
    showNotice('Redirect rule deleted', { category: 'deleted' });
    loadOverview();
  };

  const handleSaveBlog = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...blogForm,
        tags: String(blogForm.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      const endpoint = blogForm.id ? `/blog/${blogForm.id}` : '/blog';
      const method = blogForm.id ? 'PUT' : 'POST';
      await apiRequest(endpoint, { method, body: JSON.stringify(payload) });
      showNotice(`Blog article "${blogForm.title}" saved`, { category: blogForm.id ? 'updated' : 'created' });
      setBlogForm({
        id: null,
        title: '',
        slug: '',
        category: 'Technical Guides',
        author_name: 'GWE Engineering Team',
        author_role: 'ZABS Calibration Specialist',
        featured_image: '/assets/img/industrial-scales.png',
        image_alt: '',
        excerpt: '',
        content_html: '',
        tags: '',
        seo_title: '',
        seo_description: '',
        seo_keywords: '',
        status: 'published',
      });
      loadOverview();
    } catch (err) {
      showNotice(err.message || 'Failed to save blog article', 'error');
    }
  };

  const handleDeleteBlog = async (art) => {
    const ok = confirmAction
      ? await confirmAction({
          title: 'Delete Blog Article',
          message: `Delete "${art.title}" permanently?`,
          confirmLabel: 'Delete Article',
          tone: 'danger',
        })
      : true;
    if (!ok) return;
    await apiRequest(`/blog/${art.id}`, { method: 'DELETE' });
    showNotice('Blog article deleted', { category: 'deleted' });
    loadOverview();
  };

  const handleRunAudit = async () => {
    setAuditing(true);
    try {
      const res = await apiRequest('/seo/audit', { method: 'POST' });
      showNotice(`SEO Audit complete: ${res.score}/100`, { category: 'updated' });
      await loadOverview();
    } catch (err) {
      showNotice(err.message || 'Audit failed', 'error');
    } finally {
      setAuditing(false);
    }
  };

  const pageCompleteness = computeSeoCompleteness({
    title: pageForm.seo_title,
    description: pageForm.seo_description,
    keywords: pageForm.seo_keywords,
    canonical: pageForm.canonical_url || `${baseDomain}${pageForm.route_path}`,
    h1: pageForm.h1_text,
  });

  const latestAudit = overview?.audits?.[0] || null;

  return (
    <div className="gwe-panel">
      <div className="gwe-panel-header flex-wrap gap-2">
        <div>
          <h5>SEO Command Center, Structured Data, Blog &amp; Automated Auditing</h5>
          <small>
            Manage search engine indexing for <strong>{baseDomain}</strong> while keeping admin routes strictly{' '}
            <code>noindex, nofollow</code>.
          </small>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="gwe-outline-btn" onClick={loadOverview} disabled={loading}>
            <i className="fas fa-sync-alt"></i> Refresh
          </button>
          <button type="button" className="gwe-solid-btn is-primary" onClick={handleRunAudit} disabled={auditing}>
            <i className="fas fa-stethoscope"></i> {auditing ? 'Auditing...' : 'Run SEO Audit'}
          </button>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="d-flex flex-wrap gap-2 mb-3 pb-2 border-bottom">
        {[
          { id: 'global', label: 'Global, Analytics & robots.txt', icon: 'fa-globe' },
          { id: 'pages', label: `Page SEO & SERP (${overview?.pages?.length || 0})`, icon: 'fa-file-alt' },
          { id: 'catalog', label: 'Products & Categories SEO', icon: 'fa-boxes' },
          { id: 'redirects', label: `Redirects (${overview?.redirects?.length || 0})`, icon: 'fa-directions' },
          { id: 'blog', label: `Blog CMS (${overview?.blog_articles?.length || 0})`, icon: 'fa-newspaper' },
          { id: 'audit', label: `SEO Audit ${latestAudit ? `(${latestAudit.score}/100)` : ''}`, icon: 'fa-clipboard-check' },
          { id: 'sitemaps', label: 'XML Sitemaps', icon: 'fa-sitemap' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={subTab === t.id ? 'gwe-solid-btn is-primary' : 'gwe-outline-btn'}
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setSubTab(t.id)}
          >
            <i className={`fas ${t.icon} me-1`}></i> {t.label}
          </button>
        ))}
      </div>

      {/* 1. GLOBAL, VERIFICATION, GA4 & ROBOTS.TXT */}
      {subTab === 'global' && (
        <form onSubmit={handleSaveGlobal}>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Canonical Public Domain</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                value={globalForm.canonical_domain}
                onChange={(e) => setGlobalForm({ ...globalForm, canonical_domain: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Default OG Share Image</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                value={globalForm.og_image}
                onChange={(e) => setGlobalForm({ ...globalForm, og_image: e.target.value })}
              />
            </div>
            <div className="col-12">
              <label className="small fw-bold d-block mb-1">Default Storefront Meta Title</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                value={globalForm.meta_title}
                onChange={(e) => setGlobalForm({ ...globalForm, meta_title: e.target.value })}
              />
            </div>
            <div className="col-12">
              <label className="small fw-bold d-block mb-1">Default Meta Description</label>
              <textarea
                rows={2}
                className="gwe-flat-input w-100"
                value={globalForm.meta_description}
                onChange={(e) => setGlobalForm({ ...globalForm, meta_description: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Google Search Console Verification Token</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                placeholder="google-site-verification content value"
                value={globalForm.google_site_verification}
                onChange={(e) => setGlobalForm({ ...globalForm, google_site_verification: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Bing Webmaster Verification Token</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                placeholder="msvalidate.01 content value"
                value={globalForm.bing_site_verification}
                onChange={(e) => setGlobalForm({ ...globalForm, bing_site_verification: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Google Analytics 4 Measurement ID</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                placeholder="G-XXXXXXXXXX"
                value={globalForm.ga4_measurement_id}
                onChange={(e) => setGlobalForm({ ...globalForm, ga4_measurement_id: e.target.value })}
              />
              <small className="text-muted">
                {globalForm.ga4_measurement_id
                  ? 'GA4 ecommerce tracking active (view_item, add_to_cart, purchase, search).'
                  : 'Integration pending — enter a valid GA4 Measurement ID to activate live tracking.'}
              </small>
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Google Tag Manager Container ID (Optional)</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                placeholder="GTM-XXXXXXX"
                value={globalForm.gtm_container_id}
                onChange={(e) => setGlobalForm({ ...globalForm, gtm_container_id: e.target.value })}
              />
            </div>
            <div className="col-12">
              <label className="small fw-bold d-block mb-1">
                Additional <code>robots.txt</code> Directives (Admin/API disallows are always enforced)
              </label>
              <textarea
                rows={3}
                className="gwe-flat-input w-100 font-monospace"
                placeholder="Disallow: /tmp/"
                value={globalForm.robots_txt_custom}
                onChange={(e) => setGlobalForm({ ...globalForm, robots_txt_custom: e.target.value })}
              />
            </div>
          </div>
          <button type="submit" className="gwe-solid-btn is-primary">
            <i className="fas fa-save"></i> Save Global SEO &amp; Analytics
          </button>
        </form>
      )}

      {/* 2. PAGE SEO + LIVE SERP PREVIEW + COMPLETENESS SCORE */}
      {subTab === 'pages' && (
        <div className="row g-3">
          <div className="col-lg-4">
            <div className="gwe-flat-box h-100">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong className="small">Public Pages</strong>
                <button
                  type="button"
                  className="gwe-outline-btn"
                  style={{ fontSize: 11, padding: '3px 8px' }}
                  onClick={() => {
                    setSelectedPage(null);
                    setPageForm({
                      route_path: '/new-landing-page',
                      page_name: 'New Landing Page',
                      seo_title: '',
                      seo_description: '',
                      seo_keywords: '',
                      canonical_url: '',
                      og_image: '/assets/img/logo-2.png',
                      robots: 'index, follow',
                      h1_text: '',
                      schema_type: 'WebPage',
                    });
                  }}
                >
                  + Add Page
                </button>
              </div>
              <div className="d-flex flex-column gap-2">
                {(overview?.pages || []).map((pg) => {
                  const comp = computeSeoCompleteness({
                    title: pg.seo_title,
                    description: pg.seo_description,
                    keywords: pg.seo_keywords,
                    canonical: pg.canonical_url || `${baseDomain}${pg.route_path}`,
                    h1: pg.h1_text,
                  });
                  return (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => {
                        setSelectedPage(pg);
                        setPageForm({ ...pg });
                      }}
                      className={`text-start p-2 rounded border ${
                        pageForm.id === pg.id ? 'border-danger bg-danger bg-opacity-10' : 'border-secondary border-opacity-25 bg-transparent'
                      }`}
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <strong className="small">{pg.page_name}</strong>
                        <span className={`badge ${comp.score >= 80 ? 'text-bg-success' : 'text-bg-warning'}`}>
                          {comp.score}%
                        </span>
                      </div>
                      <div className="small text-muted">{pg.route_path}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="col-lg-8">
            <form onSubmit={handleSavePageSeo} className="gwe-flat-box mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>Edit Page Metadata: {pageForm.route_path}</strong>
                <span className="badge text-bg-info">
                  Internal Completeness: {pageCompleteness.score}/100
                </span>
              </div>
              <div className="row g-2 mb-3">
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Route Path</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={pageForm.route_path}
                    onChange={(e) => setPageForm({ ...pageForm, route_path: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Page Label</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={pageForm.page_name}
                    onChange={(e) => setPageForm({ ...pageForm, page_name: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Robots Directive</label>
                  <select
                    className="gwe-flat-input w-100"
                    value={pageForm.robots}
                    onChange={(e) => setPageForm({ ...pageForm, robots: e.target.value })}
                  >
                    <option value="index, follow">index, follow</option>
                    <option value="noindex, follow">noindex, follow</option>
                    <option value="noindex, nofollow">noindex, nofollow</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="small fw-bold d-block mb-1">
                    SEO Title ({(pageForm.seo_title || '').length}/65 chars)
                  </label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={pageForm.seo_title}
                    onChange={(e) => setPageForm({ ...pageForm, seo_title: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="small fw-bold d-block mb-1">
                    Meta Description ({(pageForm.seo_description || '').length}/165 chars)
                  </label>
                  <textarea
                    rows={2}
                    className="gwe-flat-input w-100"
                    value={pageForm.seo_description}
                    onChange={(e) => setPageForm({ ...pageForm, seo_description: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Target Keywords (Zambia/Lusaka)</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={pageForm.seo_keywords || ''}
                    onChange={(e) => setPageForm({ ...pageForm, seo_keywords: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Primary H1 Heading</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={pageForm.h1_text || ''}
                    onChange={(e) => setPageForm({ ...pageForm, h1_text: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Canonical URL Override</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    placeholder={`${baseDomain}${pageForm.route_path}`}
                    value={pageForm.canonical_url || ''}
                    onChange={(e) => setPageForm({ ...pageForm, canonical_url: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Schema Type</label>
                  <select
                    className="gwe-flat-input w-100"
                    value={pageForm.schema_type || 'WebPage'}
                    onChange={(e) => setPageForm({ ...pageForm, schema_type: e.target.value })}
                  >
                    <option value="WebPage">WebPage</option>
                    <option value="CollectionPage">CollectionPage</option>
                    <option value="LocalBusiness">LocalBusiness</option>
                    <option value="AboutPage">AboutPage</option>
                    <option value="ContactPage">ContactPage</option>
                    <option value="Service">Service</option>
                  </select>
                </div>
              </div>

              {pageCompleteness.tips.length > 0 && (
                <div className="small text-warning mb-2">
                  <strong>Recommendations:</strong> {pageCompleteness.tips.join(' • ')}
                </div>
              )}

              <button type="submit" className="gwe-solid-btn is-primary">
                <i className="fas fa-save"></i> Save Page SEO
              </button>
            </form>

            {/* Live Google SERP Preview */}
            <div className="p-3 rounded border bg-white text-dark">
              <div className="small text-muted fw-bold mb-2">LIVE GOOGLE SEARCH PREVIEW (GUIDANCE ONLY)</div>
              <div style={{ fontSize: 12, color: '#202124' }}>
                {baseDomain}
                {pageForm.route_path}
              </div>
              <div style={{ fontSize: 18, color: '#1a0dab', fontWeight: 500, lineHeight: 1.3 }}>
                {pageForm.seo_title || globalForm.meta_title || 'Global Weighing Equipments Ltd'}
              </div>
              <div style={{ fontSize: 13, color: '#4d5156', marginTop: 4 }}>
                {pageForm.seo_description || globalForm.meta_description || 'Add a compelling meta description...'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. PRODUCTS & CATEGORIES SEO */}
      {subTab === 'catalog' && (
        <div className="d-flex flex-column gap-4">
          {editingProdSeo && (
            <form onSubmit={handleSaveProductSeo} className="gwe-flat-box border border-danger">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>Editing Product SEO: {editingProdSeo.name}</strong>
                <button type="button" className="gwe-outline-btn" onClick={() => setEditingProdSeo(null)}>Cancel</button>
              </div>
              <div className="row g-2 mb-2">
                <div className="col-md-4">
                  <label className="small fw-bold">URL Slug</label>
                  <input className="gwe-flat-input w-100" value={editingProdSeo.slug} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, slug: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold">Image Alt Text</label>
                  <input className="gwe-flat-input w-100" value={editingProdSeo.image_alt} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, image_alt: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold">Condition (Schema.org)</label>
                  <select className="gwe-flat-input w-100" value={editingProdSeo.product_condition} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, product_condition: e.target.value })}>
                    <option value="NewCondition">New</option>
                    <option value="RefurbishedCondition">Refurbished</option>
                    <option value="UsedCondition">Used</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">SEO Title</label>
                  <input className="gwe-flat-input w-100" value={editingProdSeo.seo_title} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, seo_title: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">SEO Keywords</label>
                  <input className="gwe-flat-input w-100" value={editingProdSeo.seo_keywords} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, seo_keywords: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="small fw-bold">Meta Description</label>
                  <textarea rows={2} className="gwe-flat-input w-100" value={editingProdSeo.seo_description} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, seo_description: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="small fw-bold">Canonical URL Override</label>
                  <input className="gwe-flat-input w-100" placeholder={`/products/${editingProdSeo.slug}`} value={editingProdSeo.canonical_url} onChange={(e) => setEditingProdSeo({ ...editingProdSeo, canonical_url: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="gwe-solid-btn is-primary">Save Product SEO</button>
            </form>
          )}

          {editingCatSeo && (
            <form onSubmit={handleSaveCategorySeo} className="gwe-flat-box border border-danger">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>Editing Category SEO: {editingCatSeo.name}</strong>
                <button type="button" className="gwe-outline-btn" onClick={() => setEditingCatSeo(null)}>Cancel</button>
              </div>
              <div className="row g-2 mb-2">
                <div className="col-md-4">
                  <label className="small fw-bold">Slug</label>
                  <input className="gwe-flat-input w-100" value={editingCatSeo.slug} onChange={(e) => setEditingCatSeo({ ...editingCatSeo, slug: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold">Image Alt Text</label>
                  <input className="gwe-flat-input w-100" value={editingCatSeo.image_alt} onChange={(e) => setEditingCatSeo({ ...editingCatSeo, image_alt: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold">Keywords</label>
                  <input className="gwe-flat-input w-100" value={editingCatSeo.seo_keywords} onChange={(e) => setEditingCatSeo({ ...editingCatSeo, seo_keywords: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">SEO Title</label>
                  <input className="gwe-flat-input w-100" value={editingCatSeo.seo_title} onChange={(e) => setEditingCatSeo({ ...editingCatSeo, seo_title: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">Canonical URL</label>
                  <input className="gwe-flat-input w-100" value={editingCatSeo.canonical_url} onChange={(e) => setEditingCatSeo({ ...editingCatSeo, canonical_url: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="small fw-bold">Meta Description</label>
                  <textarea rows={2} className="gwe-flat-input w-100" value={editingCatSeo.seo_description} onChange={(e) => setEditingCatSeo({ ...editingCatSeo, seo_description: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="gwe-solid-btn is-primary">Save Category SEO</button>
            </form>
          )}

          <div>
            <h6 className="fw-bold mb-2">Products SEO Status</h6>
            <div className="table-responsive">
              <table className="gwe-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Slug</th>
                    <th>SEO Title</th>
                    <th>Image Alt</th>
                    <th>Score</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.products_seo || []).map((p) => {
                    const c = computeSeoCompleteness({
                      title: p.seo_title,
                      description: p.seo_description,
                      keywords: p.seo_keywords,
                      canonical: p.canonical_url || `/products/${p.slug}`,
                      imageAlt: p.image_alt,
                    });
                    return (
                      <tr key={p.id}>
                        <td><strong>{p.name}</strong></td>
                        <td><code>{p.slug}</code></td>
                        <td className="small">{p.seo_title || <span className="text-danger">Missing</span>}</td>
                        <td className="small">{p.image_alt || <span className="text-warning">Missing</span>}</td>
                        <td><span className={`badge ${c.score >= 80 ? 'text-bg-success' : 'text-bg-warning'}`}>{c.score}%</span></td>
                        <td>
                          <button type="button" className="gwe-outline-btn" onClick={() => setEditingProdSeo({ ...p })}>
                            Edit SEO
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h6 className="fw-bold mb-2">Categories SEO Status</h6>
            <div className="table-responsive">
              <table className="gwe-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Slug</th>
                    <th>SEO Title</th>
                    <th>Image Alt</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.categories_seo || []).map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong></td>
                      <td><code>{c.slug}</code></td>
                      <td className="small">{c.seo_title || <span className="text-danger">Missing</span>}</td>
                      <td className="small">{c.image_alt || <span className="text-warning">Missing</span>}</td>
                      <td>
                        <button type="button" className="gwe-outline-btn" onClick={() => setEditingCatSeo({ ...c })}>
                          Edit SEO
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. REDIRECTS MANAGER */}
      {subTab === 'redirects' && (
        <div>
          <form onSubmit={handleCreateRedirect} className="gwe-flat-box mb-3">
            <div className="row g-2 align-items-end">
              <div className="col-md-4">
                <label className="small fw-bold">Source Path (Old URL)</label>
                <input
                  type="text"
                  className="gwe-flat-input w-100"
                  placeholder="/old-scale-page"
                  value={redirectForm.source_path}
                  onChange={(e) => setRedirectForm({ ...redirectForm, source_path: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="small fw-bold">Target Path (New URL)</label>
                <input
                  type="text"
                  className="gwe-flat-input w-100"
                  placeholder="/shop"
                  value={redirectForm.target_path}
                  onChange={(e) => setRedirectForm({ ...redirectForm, target_path: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-2">
                <label className="small fw-bold">HTTP Code</label>
                <select
                  className="gwe-flat-input w-100"
                  value={redirectForm.status_code}
                  onChange={(e) => setRedirectForm({ ...redirectForm, status_code: Number(e.target.value) })}
                >
                  <option value={301}>301 Permanent</option>
                  <option value={302}>302 Temporary</option>
                  <option value={410}>410 Gone</option>
                </select>
              </div>
              <div className="col-md-2">
                <button type="submit" className="gwe-solid-btn is-primary w-100">Add Rule</button>
              </div>
            </div>
          </form>
          <div className="table-responsive">
            <table className="gwe-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Target</th>
                  <th>Code</th>
                  <th>Hits</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.redirects || []).length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-muted py-3">No redirect rules configured yet.</td></tr>
                ) : (
                  (overview?.redirects || []).map((r) => (
                    <tr key={r.id}>
                      <td><code>{r.source_path}</code></td>
                      <td><code>{r.target_path}</code></td>
                      <td><span className="badge text-bg-secondary">{r.status_code}</span></td>
                      <td>{r.hit_count || 0}</td>
                      <td>
                        <button type="button" className="gwe-outline-btn text-danger" onClick={() => handleDeleteRedirect(r)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. BLOG & CONTENT CMS */}
      {subTab === 'blog' && (
        <div className="row g-3">
          <div className="col-lg-6">
            <form onSubmit={handleSaveBlog} className="gwe-flat-box">
              <h6 className="fw-bold mb-2">{blogForm.id ? 'Edit Blog Article' : 'Publish New SEO Article'}</h6>
              <div className="row g-2 mb-2">
                <div className="col-12">
                  <label className="small fw-bold">Article Title *</label>
                  <input className="gwe-flat-input w-100" value={blogForm.title} onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })} required />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">Category</label>
                  <select className="gwe-flat-input w-100" value={blogForm.category} onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}>
                    <option value="Technical Guides">Technical Guides</option>
                    <option value="ZABS Compliance">ZABS Compliance</option>
                    <option value="Mining & Industry">Mining &amp; Industry</option>
                    <option value="Agriculture">Agriculture</option>
                    <option value="Retail POS">Retail POS</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">Status</label>
                  <select className="gwe-flat-input w-100" value={blogForm.status} onChange={(e) => setBlogForm({ ...blogForm, status: e.target.value })}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">Featured Image URL</label>
                  <input className="gwe-flat-input w-100" value={blogForm.featured_image} onChange={(e) => setBlogForm({ ...blogForm, featured_image: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">Image Alt Text</label>
                  <input className="gwe-flat-input w-100" value={blogForm.image_alt} onChange={(e) => setBlogForm({ ...blogForm, image_alt: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="small fw-bold">Excerpt (Meta Summary)</label>
                  <textarea rows={2} className="gwe-flat-input w-100" value={blogForm.excerpt} onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="small fw-bold">Article Body (HTML)</label>
                  <textarea rows={5} className="gwe-flat-input w-100 font-monospace" value={blogForm.content_html} onChange={(e) => setBlogForm({ ...blogForm, content_html: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">SEO Title</label>
                  <input className="gwe-flat-input w-100" value={blogForm.seo_title} onChange={(e) => setBlogForm({ ...blogForm, seo_title: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold">Tags (comma separated)</label>
                  <input className="gwe-flat-input w-100" value={blogForm.tags} onChange={(e) => setBlogForm({ ...blogForm, tags: e.target.value })} />
                </div>
              </div>
              <div className="d-flex gap-2">
                <button type="submit" className="gwe-solid-btn is-primary">
                  {blogForm.id ? 'Update Article' : 'Publish Article'}
                </button>
                {blogForm.id && (
                  <button
                    type="button"
                    className="gwe-outline-btn"
                    onClick={() =>
                      setBlogForm({
                        id: null, title: '', slug: '', category: 'Technical Guides', author_name: 'GWE Engineering Team',
                        author_role: 'ZABS Calibration Specialist', featured_image: '/assets/img/industrial-scales.png',
                        image_alt: '', excerpt: '', content_html: '', tags: '', seo_title: '', seo_description: '',
                        seo_keywords: '', status: 'published',
                      })
                    }
                  >
                    New Article
                  </button>
                )}
              </div>
            </form>
          </div>
          <div className="col-lg-6">
            <div className="gwe-flat-box">
              <h6 className="fw-bold mb-2">Published &amp; Draft Articles</h6>
              {(overview?.blog_articles || []).length === 0 ? (
                <div className="text-muted small py-3">No blog articles yet.</div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {(overview?.blog_articles || []).map((art) => (
                    <div key={art.id} className="p-2 border rounded d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-bold small">{art.title}</div>
                        <div className="small text-muted">
                          <code>/blog/{art.slug}</code> • {art.category} •{' '}
                          <span className={`badge ${art.status === 'published' ? 'text-bg-success' : 'text-bg-secondary'}`}>
                            {art.status}
                          </span>
                        </div>
                      </div>
                      <div className="d-flex gap-1">
                        <button
                          type="button"
                          className="gwe-outline-btn"
                          style={{ fontSize: 11, padding: '3px 8px' }}
                          onClick={() =>
                            setBlogForm({
                              ...art,
                              tags: Array.isArray(art.tags) ? art.tags.join(', ') : '',
                            })
                          }
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="gwe-outline-btn text-danger"
                          style={{ fontSize: 11, padding: '3px 8px' }}
                          onClick={() => handleDeleteBlog(art)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. AUTOMATED SEO AUDIT */}
      {subTab === 'audit' && (
        <div>
          {!latestAudit ? (
            <div className="gwe-flat-box text-center py-4">
              <p className="mb-2">No SEO audit has been run yet.</p>
              <button type="button" className="gwe-solid-btn is-primary" onClick={handleRunAudit} disabled={auditing}>
                Run First SEO Audit
              </button>
            </div>
          ) : (
            <div>
              <div className="row g-3 mb-3">
                <div className="col-md-3">
                  <div className="gwe-flat-box text-center">
                    <div className="small text-muted">Internal SEO Score</div>
                    <div className="h3 fw-bold mb-0">{latestAudit.score}/100</div>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="gwe-flat-box text-center">
                    <div className="small text-muted">URLs Checked</div>
                    <div className="h3 fw-bold mb-0">{latestAudit.total_pages_checked}</div>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="gwe-flat-box text-center">
                    <div className="small text-muted">Critical Issues</div>
                    <div className="h3 fw-bold text-danger mb-0">{latestAudit.critical_count}</div>
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="gwe-flat-box text-center">
                    <div className="small text-muted">Warnings</div>
                    <div className="h3 fw-bold text-warning mb-0">{latestAudit.warning_count}</div>
                  </div>
                </div>
              </div>
              <div className="table-responsive">
                <table className="gwe-table">
                  <thead>
                    <tr>
                      <th>Severity</th>
                      <th>Type</th>
                      <th>Target</th>
                      <th>Recommendation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(latestAudit.issues || []).length === 0 ? (
                      <tr><td colSpan={4} className="text-center text-success py-3">All checked pages, products, categories, and sitemaps passed!</td></tr>
                    ) : (
                      (latestAudit.issues || []).map((iss, idx) => (
                        <tr key={idx}>
                          <td>
                            <span className={`badge ${iss.severity === 'critical' ? 'text-bg-danger' : 'text-bg-warning'}`}>
                              {iss.severity}
                            </span>
                          </td>
                          <td className="small fw-bold">{iss.type}</td>
                          <td className="small"><code>{iss.target}</code></td>
                          <td className="small">{iss.recommendation}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. XML SITEMAPS */}
      {subTab === 'sitemaps' && (
        <div className="d-flex flex-column gap-3">
          <div className="gwe-flat-box small">
            <strong>Automated Sitemap Regeneration &amp; Redis Caching:</strong> Sitemaps automatically invalidate and regenerate whenever a product, category, blog article, or SEO page setting is created, updated, or deleted. Admin routes are strictly excluded.
          </div>
          <div className="table-responsive">
            <table className="gwe-table">
              <thead>
                <tr>
                  <th>Sitemap</th>
                  <th>Public URL</th>
                  <th>Indexed Entries</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.sitemaps || []).map((sm) => (
                  <tr key={sm.name}>
                    <td><strong>{sm.name}</strong></td>
                    <td><code>{sm.url}</code></td>
                    <td>{sm.count !== undefined ? sm.count : 'Index'}</td>
                    <td>
                      <a
                        href={`${storefrontBase}${sm.api_url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="gwe-outline-btn"
                      >
                        Open XML
                      </a>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td><strong>robots.txt</strong></td>
                  <td><code>{baseDomain}/robots.txt</code></td>
                  <td>Dynamic</td>
                  <td>
                    <a
                      href={`${storefrontBase}/api/v1/public/robots.txt`}
                      target="_blank"
                      rel="noreferrer"
                      className="gwe-outline-btn"
                    >
                      Open robots.txt
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
