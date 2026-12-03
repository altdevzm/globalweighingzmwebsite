import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { COMPANY_INFO, PRODUCT_CATEGORIES } from '../data/siteData';
import { useTheme } from '../context/ThemeContext';
import { useCart } from '../context/CartContext';
import {
  IconArrowRight,
  IconSearch,
  IconSun,
  IconMoon,
  IconChevronDown,
  IconClose,
  IconMenu,
} from './Icons';

export default function Header({ onOpenQuote }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { totalCount, setCartOpen } = useCart();
  const [isSticky, setIsSticky] = useState(false);
  const [offcanvasOpen, setOffcanvasOpen] = useState(false);
  const [mobileSubmenuOpen, setMobileSubmenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 140) {
        setIsSticky(true);
      } else if (window.scrollY < 10) {
        setIsSticky(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  useEffect(() => {
    setOffcanvasOpen(false);
    setSearchOpen(false);
    document.body.style.overflow = '';
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOffcanvasOpen(false);
        setSearchOpen(false);
        document.body.style.overflow = '';
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleOffcanvas = (open) => {
    setOffcanvasOpen(open);
    document.body.style.overflow = open ? 'hidden' : '';
  };

  const toggleSearch = (open) => {
    setSearchOpen(open);
    document.body.style.overflow = open ? 'hidden' : '';
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    toggleSearch(false);
    if (q) {
      navigate(`/products?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/products');
    }
  };

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <>
      {/* Fullscreen Search Overlay */}
      <div
        className={`search-wrap ${searchOpen ? 'search-open' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) toggleSearch(false);
        }}
      >
        <div className="search-inner">
          <button
            type="button"
            className="search-close gw-search-close-btn"
            id="search-close"
            aria-label="Close search"
            onClick={() => toggleSearch(false)}
          >
            <IconClose size={24} />
          </button>
          <div className="search-cell">
            <form onSubmit={handleSearchSubmit}>
              <div className="search-field-holder">
                <input
                  className="main-search-input"
                  name="s"
                  placeholder="Search scales, weighbridges, calibration..."
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus={searchOpen}
                />
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Mobile & Desktop Off-Canvas Drawer */}
      <div className="fix-area">
        <div className={`offcanvas__info ${offcanvasOpen ? 'info-open' : ''}`}>
          <div className="offcanvas__wrapper">
            <div className="offcanvas__content">
              <div className="offcanvas__top mb-4 d-flex justify-content-between align-items-center">
                <div className="offcanvas__logo">
                  <Link className="d-inline-block site-logo gw-logo-pill" to="/">
                    <img alt={COMPANY_INFO.name} src="/assets/img/logo100-1.png" />
                  </Link>
                </div>
                <div className="offcanvas__close">
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => toggleOffcanvas(false)}
                  >
                    <IconClose size={18} />
                  </button>
                </div>
              </div>
              <p className="text d-none d-lg-block">{COMPANY_INFO.tagline}</p>

              {/* Theme Toggle inside Mobile Drawer */}
              <div className="gw-offcanvas-theme-row mb-3">
                <span>Appearance</span>
                <button
                  type="button"
                  className="gw-theme-pill-btn"
                  onClick={toggleTheme}
                  aria-label="Toggle color theme"
                >
                  {theme === 'dark' ? (
                    <>
                      <IconSun size={16} /> <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <IconMoon size={16} /> <span>Dark Mode</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mobile-menu fix mb-3 mean-container">
                <div className="mean-bar">
                  <nav className="mean-nav">
                    <ul id="menu-main-menu-mobile">
                      <li className={`menu-item ${isActive('/') ? 'current-menu-item' : ''}`}>
                        <Link to="/">Home</Link>
                      </li>
                      <li className={`menu-item ${isActive('/about-us') ? 'current-menu-item' : ''}`}>
                        <Link to="/about-us">About Us</Link>
                      </li>
                      <li className={`menu-item ${isActive('/services') ? 'current-menu-item' : ''}`}>
                        <Link to="/services">Services</Link>
                      </li>
                      <li
                        className={`menu-item menu-item-has-children ${
                          isActive('/products') ? 'current-menu-item' : ''
                        }`}
                      >
                        <Link to="/products">Our Products</Link>
                        <ul className={`sub-menu ${mobileSubmenuOpen ? 'is-open' : ''}`}>
                          {PRODUCT_CATEGORIES.map((cat) => (
                            <li key={cat.id} className="menu-item">
                              <Link
                                to={
                                  cat.id === 'all'
                                    ? '/products'
                                    : `/products?category=${cat.id}`
                                }
                              >
                                {cat.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <a
                          className="mean-expand"
                          href="#toggle-products"
                          style={{ fontSize: '18px' }}
                          aria-label="Toggle product categories"
                          onClick={(e) => {
                            e.preventDefault();
                            setMobileSubmenuOpen((prev) => !prev);
                          }}
                        >
                          <i
                            className={`fas ${mobileSubmenuOpen ? 'fa-minus' : 'fa-plus'}`}
                            aria-hidden="true"
                          ></i>
                        </a>
                      </li>
                      <li className={`menu-item ${isActive('/shop') ? 'current-menu-item' : ''}`}>
                        <Link to="/shop">Shop Online</Link>
                      </li>
                      <li className={`menu-item ${isActive('/blog') ? 'current-menu-item' : ''}`}>
                        <Link to="/blog">Blog &amp; Guides</Link>
                      </li>
                      <li
                        className={`menu-item mean-last ${
                          isActive('/contact-us') ? 'current-menu-item' : ''
                        }`}
                      >
                        <Link to="/contact-us">Contact Us</Link>
                      </li>
                    </ul>
                  </nav>
                </div>
              </div>

              <div className="offcanvas__contact">
                <h4>Contact Info</h4>
                <ul>
                  <li className="d-flex align-items-center">
                    <div className="offcanvas__contact-icon mr-15">
                      <i className="far fa-envelope"></i>
                    </div>
                    <div className="offcanvas__contact-text">
                      <a href={`mailto:${COMPANY_INFO.email}`}>{COMPANY_INFO.email}</a>
                    </div>
                  </li>
                  <li className="d-flex align-items-center">
                    <div className="offcanvas__contact-icon mr-15">
                      <i className="fas fa-map-marker-alt"></i>
                    </div>
                    <div className="offcanvas__contact-text">
                      <Link to="/contact-us">{COMPANY_INFO.address}</Link>
                    </div>
                  </li>
                  <li className="d-flex align-items-center">
                    <div className="offcanvas__contact-icon mr-15">
                      <i className="fas fa-phone-alt"></i>
                    </div>
                    <div className="offcanvas__contact-text">
                      <a href={`tel:${COMPANY_INFO.phoneRaw}`}>
                        {COMPANY_INFO.phonePrimary} / {COMPANY_INFO.phoneMobile}
                      </a>
                    </div>
                  </li>
                </ul>
                <div className="header-button mt-4">
                  <button
                    type="button"
                    className="theme-btn text-center w-100 border-0"
                    onClick={() => {
                      toggleOffcanvas(false);
                      onOpenQuote();
                    }}
                  >
                    <span className="d-inline-flex align-items-center gap-2">
                      Get A Quote <IconArrowRight size={16} />
                    </span>
                  </button>
                </div>
                <div className="social-icon d-flex align-items-center">
                  <a href={COMPANY_INFO.socials.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">
                    <i className="fab fa-facebook-f" aria-hidden="true"></i>
                  </a>
                  <a href={COMPANY_INFO.socials.twitter} target="_blank" rel="noreferrer" aria-label="Twitter">
                    <i className="fab fa-twitter" aria-hidden="true"></i>
                  </a>
                  <a href={COMPANY_INFO.socials.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn">
                    <i className="fab fa-linkedin-in" aria-hidden="true"></i>
                  </a>
                  <a href={COMPANY_INFO.socials.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
                    <i className="fab fa-instagram" aria-hidden="true"></i>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        className={`offcanvas__overlay ${offcanvasOpen ? 'overlay-open' : ''}`}
        onClick={() => toggleOffcanvas(false)}
      ></div>

      {/* Main Site Header */}
      <header className="site-header" id="masthead">
        <div className="header-section-new">
          {/* Top Utility Bar */}
          <div className="header-top-wrapper-new">
            <div className="container-fluid">
              <ul className="contact-list">
                <li>
                  <i className="far fa-envelope"></i>
                  <a className="link" href={`mailto:${COMPANY_INFO.email}`}>
                    {COMPANY_INFO.email}
                  </a>
                </li>
                <li>
                  <i className="fas fa-map-marker-alt"></i>
                  <Link className="link" to="/contact-us">
                    {COMPANY_INFO.address}
                  </Link>
                </li>
                <li>
                  <i className="fas fa-phone-alt"></i>
                  <a className="link" href={`tel:${COMPANY_INFO.phoneRaw}`}>
                    {COMPANY_INFO.phonePrimary} / {COMPANY_INFO.phoneMobile}
                  </a>
                </li>
              </ul>
              <div className="shape-box"></div>
              <div className="top-right">
                <div className="social-icon d-flex align-items-center">
                  <a href={COMPANY_INFO.socials.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">
                    <i className="fab fa-facebook-f"></i>
                  </a>
                  <a href={COMPANY_INFO.socials.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn">
                    <i className="fab fa-linkedin-in"></i>
                  </a>
                  <a href={COMPANY_INFO.socials.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
                    <i className="fab fa-instagram"></i>
                  </a>
                  <a href={`https://wa.me/${COMPANY_INFO.whatsappNumber}`} target="_blank" rel="noreferrer" aria-label="WhatsApp">
                    <i className="fab fa-whatsapp"></i>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Main Navigation Bar — Solid high-contrast surface in both Light & Dark Mode */}
          <div className="gw-navbar-outer">
            <div className="container-fluid">
              <div
                className={`header-new gw-solid-header ${isSticky ? 'is-stuck' : ''}`}
                id="header-sticky"
              >
                <div className="mega-menu-wrapper">
                  <div className="header-main">
                    <div className="header-left">
                      <div className="logo">
                        <Link className="header-logo gw-logo-pill" to="/">
                          <img alt={COMPANY_INFO.name} src="/assets/img/logo100-1.png" />
                        </Link>
                      </div>
                    </div>
                    <div className="header-right d-flex justify-content-end align-items-center">
                      <div className="mean__menu-wrapper">
                        <div className="main-menu">
                          <div className="menu-main-menu-container" id="konstic_main_menu">
                            <ul id="menu-main-menu">
                              <li
                                className={`menu-item ${
                                  isActive('/') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/">Home</Link>
                              </li>
                              <li
                                className={`menu-item ${
                                  isActive('/about-us') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/about-us">About Us</Link>
                              </li>
                              <li
                                className={`menu-item ${
                                  isActive('/services') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/services">Services</Link>
                              </li>
                              <li
                                className={`menu-item menu-item-has-children ${
                                  isActive('/products') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/products" className="d-inline-flex align-items-center gap-1">
                                  Our Products <IconChevronDown size={13} />
                                </Link>
                                <ul className="sub-menu">
                                  {PRODUCT_CATEGORIES.map((cat) => (
                                    <li key={cat.id} className="menu-item">
                                      <Link
                                        to={
                                          cat.id === 'all'
                                            ? '/products'
                                            : `/products?category=${cat.id}`
                                        }
                                      >
                                        {cat.label}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              </li>
                              <li
                                className={`menu-item ${
                                  isActive('/shop') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/shop">Shop Online</Link>
                              </li>
                              <li
                                className={`menu-item ${
                                  isActive('/blog') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/blog">Blog &amp; Guides</Link>
                              </li>
                              <li
                                className={`menu-item ${
                                  isActive('/contact-us') ? 'current-menu-item current_page_item' : ''
                                }`}
                              >
                                <Link to="/contact-us">Contact Us</Link>
                              </li>
                            </ul>
                          </div>
                        </div>
                      </div>

                      <div className="header-button">
                        <button
                          type="button"
                          className="gw-header-cart-btn"
                          aria-label="Open shopping cart"
                          title="Shopping Cart"
                          onClick={() => {
                            if (location.pathname !== '/shop') {
                              navigate('/shop');
                              setTimeout(() => setCartOpen(true), 50);
                            } else {
                              setCartOpen(true);
                            }
                          }}
                        >
                          <i className="fas fa-shopping-cart"></i>
                          <span className="gw-header-cart-count">{totalCount}</span>
                        </button>

                        <button
                          type="button"
                          className="gw-theme-toggle-btn"
                          onClick={toggleTheme}
                          aria-label={
                            theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
                          }
                          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                        >
                          {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
                          <span className="gw-theme-toggle-label">
                            {theme === 'dark' ? 'Light' : 'Dark'}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="theme-btn black gw-quote-cta-btn border-0"
                          onClick={() => onOpenQuote()}
                        >
                          <span>Get A Quote</span>
                          <IconArrowRight size={16} />
                        </button>

                        <div className="header__hamburger d-xl-block my-auto">
                          <button
                            type="button"
                            className="sidebar__toggle"
                            aria-label="Open navigation drawer"
                            onClick={() => toggleOffcanvas(true)}
                          >
                            <IconMenu size={20} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
