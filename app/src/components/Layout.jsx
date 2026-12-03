import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import QuoteModal from './QuoteModal';
import { COMPANY_INFO } from '../data/siteData';
import { applyPageSEO } from '../utils/seo';

const PAGE_METADATA = {
  '/': {
    bodyClass: 'page-id-1220 elementor-page elementor-page-1220 page-home',
    title: 'Global Weighing Equipments Ltd — Precision Weighing Solutions in Zambia',
    description:
      'Leading Zambian supplier of ZABS-certified weighbridges, industrial scales, retail POS scales, agricultural scales, and turnkey calibration services.',
  },
  '/about-us': {
    bodyClass: 'page-id-1063 elementor-page elementor-page-1063 page-about-us',
    title: 'About Us — Global Weighing Equipments Ltd Zambia',
    description:
      'Over 10 years delivering reliable industrial, mining, retail, and agricultural weighing systems across Lusaka, Copperbelt, and all 10 provinces of Zambia.',
  },
  '/services': {
    bodyClass: 'page-id-2528 elementor-page elementor-page-2528 page-services',
    title: 'ZABS Calibration, Weighbridge Installation & Servicing — Global Weighing',
    description:
      'End-to-end weighbridge civil works, installation, preventative maintenance, load cell upgrades, and ZABS-certified calibration across Zambia.',
  },
  '/products': {
    bodyClass: 'page-id-1001 elementor-page elementor-page-1001 page-products',
    title: 'Industrial Scales & Weighbridges Catalogue — Global Weighing Zambia',
    description:
      'Browse heavy-duty weighbridges, industrial platform scales, retail POS scales, livestock scales, and OIML C3 digital load cells.',
  },
  '/shop': {
    bodyClass: 'page-id-1001 elementor-page elementor-page-1001 page-shop',
    title: 'Online Weighing Equipment Shop (ZMW) — Global Weighing Zambia',
    description:
      'Order ZABS-certified scales, indicators, and weighbridge accessories online in ZMW with Lipila MTN/Airtel/Zamtel Mobile Money, Visa/Mastercard, and nationwide delivery.',
  },
  '/contact-us': {
    bodyClass: 'page-id-1133 elementor-page elementor-page-1133 page-contact-us',
    title: 'Contact Us — Global Weighing Equipments Ltd (Lusaka HQ)',
    description:
      'Visit Plot 17, Chitemene Road Northmead, Lusaka or call +260 972 483006 for weighbridge quotes, scale calibration, and nationwide technical support.',
  },
};

export default function Layout({ children, onOpenQuote, quoteModalState, onCloseQuote }) {
  const location = useLocation();
  const [showBackTop, setShowBackTop] = useState(false);
  const [seoConfig, setSeoConfig] = useState(null);

  useEffect(() => {
    fetch('/api/v1/public/seo')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSeoConfig(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  useEffect(() => {
    let meta = PAGE_METADATA[location.pathname];
    if (!meta) {
      if (location.pathname.startsWith('/products/')) {
        meta = PAGE_METADATA['/products'];
      } else {
        meta = PAGE_METADATA['/'];
      }
    }

    const isHome = location.pathname === '/';
    const resolvedTitle = isHome && seoConfig?.meta_title ? seoConfig.meta_title : meta.title;
    const resolvedDesc =
      isHome && seoConfig?.meta_description ? seoConfig.meta_description : meta.description;

    // Product detail pages inject their own product-specific schema & tags
    if (!location.pathname.startsWith('/products/')) {
      applyPageSEO({
        title: resolvedTitle,
        description: resolvedDesc,
        pathname: location.pathname,
        canonicalDomain: seoConfig?.canonical_domain,
        ogImage: seoConfig?.og_image,
        ogType: 'website',
      });
    }

    const baseClasses =
      'wp-singular page-template page-template-elementor_header_footer page wp-embed-responsive wp-theme-konstic elementor-default elementor-template-full-width elementor-kit-9 gw-page';
    document.body.className = `${baseClasses} ${meta.bodyClass}`;
    document.body.removeAttribute('data-elementor-device-mode');
  }, [location.pathname, seoConfig]);

  useEffect(() => {
    const onScroll = () => {
      setShowBackTop(window.scrollY > 500);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <button
        className={`back-to-top ${showBackTop ? 'is-visible show' : ''}`}
        id="back-top"
        aria-label="Back to top"
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        <i className="fas fa-angle-up" aria-hidden="true"></i>
      </button>

      <div className="site" id="page">
        <a className="skip-link screen-reader-text" href="#content">
          Skip to content
        </a>
        <Header onOpenQuote={onOpenQuote} />
        {children}
        <Footer onOpenQuote={onOpenQuote} />
      </div>

      {/* Floating WhatsApp CTA */}
      <div
        className="ht-ctc ht-ctc-chat"
        id="ht-ctc-chat"
        style={{
          display: 'block',
          position: 'fixed',
          bottom: '18px',
          right: '18px',
          zIndex: 9999,
        }}
      >
        <a
          href={`https://wa.me/${COMPANY_INFO.whatsappNumber}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          title="WhatsApp us"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '64px',
            height: '64px',
            backgroundColor: '#25D366',
            borderRadius: '50%',
            boxShadow: '0 4px 16px rgba(37, 211, 102, 0.45)',
            color: '#fff',
            fontSize: '34px',
            lineHeight: 1,
            textDecoration: 'none',
          }}
        >
          <i className="fab fa-whatsapp" aria-hidden="true"></i>
        </a>
      </div>

      <QuoteModal
        isOpen={quoteModalState.open}
        initialSubject={quoteModalState.subject}
        onClose={onCloseQuote}
      />
    </>
  );
}
