import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import LightboxModal from './LightboxModal';
import { COMPANY_INFO, GALLERY_SHOWCASE } from '../data/siteData';
import { apiRequest } from '../services/api';

export default function Footer({ onOpenQuote }) {
  const [galleryState, setGalleryState] = useState({ open: false, index: 0 });
  const [nlEmail, setNlEmail] = useState('');
  const [nlStatus, setNlStatus] = useState({ type: '', msg: '' });
  const [nlBusy, setNlBusy] = useState(false);

  const handleNewsletterSubscribe = async (e) => {
    e.preventDefault();
    if (!nlEmail.trim()) return;
    setNlBusy(true);
    setNlStatus({ type: '', msg: '' });
    try {
      await apiRequest('/public/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: nlEmail.trim(), source: 'Website Footer' }),
      });
      setNlStatus({ type: 'success', msg: 'Subscribed to ZABS calibration & product alerts!' });
      setNlEmail('');
    } catch (err) {
      setNlStatus({ type: 'error', msg: err.message || 'Subscription failed.' });
    } finally {
      setNlBusy(false);
    }
  };

  return (
    <>
      <footer className="footer-section bg-cover" style={{ backgroundImage: 'none' }}>
        <div className="container">
          <div
            className="contact-info-area"
            style={{
              paddingTop: '60px',
              paddingRight: '0px',
              paddingBottom: '60px',
              paddingLeft: '0px',
            }}
          >
            <div className="inner">
              <Link className="logo-img" to="/">
                <img alt={COMPANY_INFO.name} src="/assets/img/logo100-1.png" />
              </Link>
              <div className="contact-info-items">
                <div className="icon">
                  <i className="fas fa-map-marker-alt"></i>
                </div>
                <div className="content">
                  <p>Office location</p>
                  <h3>
                    <Link to="/contact-us">{COMPANY_INFO.address}</Link>
                  </h3>
                </div>
              </div>
              <div className="contact-info-items">
                <div className="icon">
                  <i className="far fa-envelope"></i>
                </div>
                <div className="content">
                  <p>send email</p>
                  <h3>
                    <a href={`mailto:${COMPANY_INFO.email}`}>{COMPANY_INFO.email}</a>
                  </h3>
                </div>
              </div>
              <div className="contact-info-items">
                <div className="icon">
                  <i className="fas fa-phone-volume"></i>
                </div>
                <div className="content">
                  <p>call emergency</p>
                  <h3>
                    <a href={`tel:${COMPANY_INFO.phoneRaw}`}>0972483006</a>
                  </h3>
                </div>
              </div>
            </div>
          </div>

          <div
            className="footer-widgets-wrapper"
            style={{
              paddingTop: '25px',
              paddingRight: '0px',
              paddingBottom: '55px',
              paddingLeft: '0px',
            }}
          >
            <div className="row">
              <div className="col-xl-4 col-lg-4 col-md-6">
                <div className="single-footer-widget">
                  <div className="widget-head">
                    <h5>About Company</h5>
                  </div>
                  <div className="footer-content">
                    <p>
                      Global Weighing Equipments Ltd – Your trusted partner in precision weighing solutions for over 10 years. Delivering accuracy, reliability, and innovation across Zambia and beyond.
                    </p>
                    <form onSubmit={handleNewsletterSubscribe} className="mt-3 mb-3">
                      <label className="small text-white-50 d-block mb-1">
                        Subscribe for Industrial Scale Deals &amp; Calibration Reminders
                      </label>
                      <div className="d-flex gap-2">
                        <input
                          type="email"
                          required
                          placeholder="Enter your email..."
                          value={nlEmail}
                          onChange={(e) => setNlEmail(e.target.value)}
                          style={{
                            flex: 1,
                            background: 'rgba(255,255,255,0.08)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            borderRadius: '999px',
                            color: '#fff',
                            padding: '7px 14px',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                        <button
                          type="submit"
                          disabled={nlBusy}
                          style={{
                            background: '#f30f0f',
                            color: '#fff',
                            border: 0,
                            borderRadius: '999px',
                            padding: '7px 16px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {nlBusy ? '...' : 'Subscribe'}
                        </button>
                      </div>
                      {nlStatus.msg && (
                        <small
                          className={`d-block mt-1 ${
                            nlStatus.type === 'success' ? 'text-success' : 'text-danger'
                          }`}
                        >
                          {nlStatus.msg}
                        </small>
                      )}
                    </form>
                    <div className="social-icon d-flex align-items-center">
                      <a
                        href={COMPANY_INFO.socials.facebook}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Facebook"
                      >
                        <i className="fab fa-facebook-f" aria-hidden="true"></i>
                      </a>
                      <a
                        href={COMPANY_INFO.socials.twitter}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Twitter"
                      >
                        <i className="fab fa-twitter" aria-hidden="true"></i>
                      </a>
                      <a
                        href={COMPANY_INFO.socials.instagram}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Instagram"
                      >
                        <i className="fab fa-instagram" aria-hidden="true"></i>
                      </a>
                      <a
                        href={COMPANY_INFO.socials.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="LinkedIn"
                      >
                        <i className="fab fa-linkedin-in" aria-hidden="true"></i>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-xl-2 col-lg-4 col-md-6">
                <div className="single-footer-widget widget_nav_menu" id="nav_menu-1">
                  <div className="widget-head">
                    <h5>Quick Link</h5>
                  </div>
                  <div className="menu-footer-menu-1-container">
                    <ul className="menu" id="menu-footer-menu-1">
                      <li className="menu-item">
                        <Link to="/">Home</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/products">Our Products</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/shop">Online Store (Shop)</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/blog">Weighing Guides &amp; Blog</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/services">Our Services</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/about-us">About Us</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/contact-us">Contact Us</Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-xl-3 col-lg-4 col-md-6 ps-lg-5">
                <div className="single-footer-widget style-margin widget_nav_menu" id="nav_menu-2">
                  <div className="widget-head">
                    <h5>Services &amp; Products</h5>
                  </div>
                  <div className="menu-footer-menu-2-container">
                    <ul className="menu" id="menu-footer-menu-2">
                      <li className="menu-item">
                        <Link to="/products/industrial-products">Industrial Products</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/products/weighbridges">Weighbridges</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/products/retail-weighing">Retail</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/products/instrumentation">Instrumentation</Link>
                      </li>
                      <li className="menu-item">
                        <Link to="/products/process-weighing">Process Weighing</Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-xl-3 col-lg-4 col-md-6 ps-lg-5">
                <div className="single-footer-widget">
                  <div className="widget-head">
                    <h5>Our Gallery</h5>
                  </div>
                  <div className="footer-gallery">
                    <div className="gallery-wrap">
                      <div className="gallery-item">
                        <div className="thumb">
                          <a
                            className="img-popup"
                            href="#open-gallery"
                            aria-label="Open interactive equipment and project gallery"
                            onClick={(e) => {
                              e.preventDefault();
                              setGalleryState({ open: true, index: 3 });
                            }}
                          >
                            <img
                              alt="Checkout Scale Gallery"
                              src="/assets/img/checkout-scale.png"
                            />
                            <div className="icon">
                              <i className="far fa-plus"></i>
                            </div>
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <p>© 2026 Global Weighing Equipments Ltd. All Rights Reserved.</p>
          </div>
        </div>
      </footer>

      <LightboxModal
        isOpen={galleryState.open}
        items={GALLERY_SHOWCASE}
        currentIndex={galleryState.index}
        onClose={() => setGalleryState((prev) => ({ ...prev, open: false }))}
        onPrev={() =>
          setGalleryState((prev) => ({
            ...prev,
            index: (prev.index - 1 + GALLERY_SHOWCASE.length) % GALLERY_SHOWCASE.length,
          }))
        }
        onNext={() =>
          setGalleryState((prev) => ({
            ...prev,
            index: (prev.index + 1) % GALLERY_SHOWCASE.length,
          }))
        }
        onSelectIndex={(idx) => setGalleryState((prev) => ({ ...prev, index: idx }))}
        onOpenQuote={onOpenQuote}
      />
    </>
  );
}
