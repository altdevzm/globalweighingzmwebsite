import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import AnimatedCounter from '../components/AnimatedCounter';
import ContactBlock from '../components/ContactBlock';
import LightboxModal from '../components/LightboxModal';
import { IconArrowRight, IconArrowLeft } from '../components/Icons';
import { applyPageSEO, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';
import {
  FEATURED_EQUIPMENT_SLIDES,
  PROJECTS_GALLERY,
  PRODUCTS_CATALOG,
  WORKFLOW_STEPS,
  FAQ_ITEMS,
} from '../data/siteData';

export default function HomePage({ onOpenQuote }) {
  const [openFaqId, setOpenFaqId] = useState('faq1');
  const [lightboxState, setLightboxState] = useState({ open: false, index: 0 });
  const serviceSliderRef = useRef(null);
  const serviceNextRef = useRef(null);
  const servicePrevRef = useRef(null);
  const projectSliderRef = useRef(null);
  const projectDotsRef = useRef(null);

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
      applyPageSEO({
        title: seo?.meta_title || 'Global Weighing Equipments Ltd — Industrial Weighbridges & ZABS Scales Zambia',
        description:
          seo?.meta_description ||
          'Leading supplier of weighbridges, industrial scales, retail POS scales, and ZABS-certified calibration services across Lusaka, Kitwe, Ndola, and Solwezi.',
        pathname: '/',
        canonicalDomain: seo?.canonical_domain,
        ogImage: seo?.og_image,
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        pageOverride: seo?.pages?.['/'],
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let serviceSwiper = null;
    let projectSwiper = null;

    if (typeof window.Swiper === 'function') {
      if (serviceSliderRef.current) {
        serviceSwiper = new window.Swiper(serviceSliderRef.current, {
          loop: true,
          spaceBetween: 30,
          speed: 900,
          grabCursor: true,
          watchOverflow: true,
          autoplay: { delay: 3500, disableOnInteraction: false },
          slidesPerView: 1,
          navigation: {
            nextEl: serviceNextRef.current,
            prevEl: servicePrevRef.current,
          },
          breakpoints: {
            0: { slidesPerView: 1 },
            575: { slidesPerView: 1 },
            767: { slidesPerView: 2 },
            991: { slidesPerView: 2 },
            1199: { slidesPerView: 3 },
            1399: { slidesPerView: 4 },
          },
        });
      }

      if (projectSliderRef.current) {
        projectSwiper = new window.Swiper(projectSliderRef.current, {
          loop: true,
          centeredSlides: true,
          spaceBetween: 30,
          speed: 900,
          grabCursor: true,
          watchOverflow: true,
          autoplay: { delay: 3800, disableOnInteraction: false },
          slidesPerView: 1,
          pagination: {
            el: projectDotsRef.current,
            clickable: true,
          },
          breakpoints: {
            0: { slidesPerView: 1 },
            575: { slidesPerView: 1 },
            767: { slidesPerView: 2 },
            991: { slidesPerView: 2 },
            1199: { slidesPerView: 3 },
          },
        });
      }
    }

    return () => {
      if (serviceSwiper && serviceSwiper.destroy) serviceSwiper.destroy(true, true);
      if (projectSwiper && projectSwiper.destroy) projectSwiper.destroy(true, true);
    };
  }, []);

  const toggleFaq = (id) => {
    setOpenFaqId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="site-content" id="content">
      <div
        className="elementor elementor-1220"
        data-elementor-id="1220"
        data-elementor-post-type="page"
        data-elementor-type="wp-page"
      >
        {/* HERO SECTION */}
        <div
          className="elementor-element elementor-element-a7ecb2a e-con-full e-flex e-con e-parent e-lazyloaded gw-hero-banner"
          data-element_type="container"
          data-id="a7ecb2a"
          data-settings='{"background_background":"classic"}'
        >
          <div
            className="elementor-element elementor-element-1c56d19 e-con-full e-flex e-con e-child gw-hero-content"
            data-element_type="container"
            data-id="1c56d19"
          >
            <div className="elementor-element elementor-element-cd9dbd5 elementor-widget elementor-widget-heading">
              <div className="elementor-widget-container">
                <h4 className="elementor-heading-title elementor-size-default">
                  Precision Weighing
                </h4>
              </div>
            </div>
            <div className="elementor-element elementor-element-31d1deb elementor-widget elementor-widget-heading">
              <div className="elementor-widget-container">
                <p className="elementor-heading-title elementor-size-default">
                  Trusted for 10+ Years – Reliable Weighing Solutions in Zambia
                </p>
              </div>
            </div>
            <div className="elementor-element elementor-element-d807c33 elementor-widget elementor-widget-konstic-theme-button-widget">
              <div className="elementor-widget-container">
                <Link className="theme-btn hover-new" to="/products">
                  <span>let’s get started</span>
                  <IconArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
          <div
            className="elementor-element elementor-element-3fdad48 e-con-full e-flex e-con e-child"
            data-element_type="container"
            data-id="3fdad48"
          ></div>
        </div>

        {/* ABOUT OUR COMPANY SECTION */}
        <div
          className="elementor-element elementor-element-218f773 e-flex e-con-boxed e-con e-parent e-lazyloaded gw-section-surface"
          data-element_type="container"
          data-id="218f773"
        >
          <div className="e-con-inner">
            <div
              className="elementor-element elementor-element-263968d e-con-full elementor-hidden-tablet elementor-hidden-mobile e-flex e-con e-child"
              data-element_type="container"
              data-id="263968d"
            >
              <div
                className="elementor-element elementor-element-0e1e496 e-con-full konstic-counter elementor-hidden-tablet elementor-hidden-mobile e-flex e-con e-child"
                data-element_type="container"
                data-id="0e1e496"
                data-settings='{"position":"absolute"}'
              >
                <div className="elementor-element elementor-element-9bb210b elementor-widget elementor-widget-counter">
                  <div className="elementor-widget-container">
                    <AnimatedCounter to={10} suffix="+" />
                  </div>
                </div>
              </div>
              <div className="elementor-element elementor-element-f386c50 elementor-widget elementor-widget-image">
                <div className="elementor-widget-container">
                  <img
                    alt="Precision Industrial Weighing Equipment"
                    className="attachment-large size-large wp-image-1931"
                    height="438"
                    src="/assets/img/equip1-removebg-preview.png"
                    width="336"
                  />
                </div>
              </div>
              <div
                className="elementor-element elementor-element-c9eb650 elementor-absolute elementor-widget elementor-widget-image"
                data-settings='{"_position":"absolute"}'
              >
                <div className="elementor-widget-container">
                  <img
                    alt="Commercial Scale"
                    className="attachment-large size-large wp-image-1935"
                    height="279"
                    src="/assets/img/equip2-removebg-preview.png"
                    width="336"
                  />
                </div>
              </div>
              <div
                className="elementor-element elementor-element-8b90b98 elementor-absolute elementor-widget elementor-widget-image"
                data-settings='{"_position":"absolute"}'
              >
                <div className="elementor-widget-container">
                  <img
                    alt=""
                    className="attachment-large size-large wp-image-1269"
                    height="178"
                    src="/assets/img/Clip-path-group.png"
                    width="185"
                  />
                </div>
              </div>
            </div>

            <div
              className="elementor-element elementor-element-ae0ad4b e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="ae0ad4b"
            >
              <div className="elementor-element elementor-element-af16cce elementor-widget elementor-widget-konstic-heading-title-widget">
                <div className="elementor-widget-container">
                  <div className="section-title m-0">
                    <h6>
                      <i className="fa-sharp fa-solid fa-hammer me-2"></i>About Our Company
                    </h6>
                  </div>
                </div>
              </div>
              <div className="elementor-element elementor-element-0185b91 elementor-widget elementor-widget-heading">
                <div className="elementor-widget-container">
                  <h2 className="elementor-heading-title elementor-size-default">
                    Global Weighing Equipment – Precision You Can Trust
                  </h2>
                </div>
              </div>
              <div className="elementor-element elementor-element-e6d2da9 elementor-widget elementor-widget-text-editor">
                <div className="elementor-widget-container">
                  <p>
                    At <strong>Global Weighing Equipments Ltd</strong>, we are a preferred provider of high-quality weighing solutions in Zambia. With over a decade of experience, we specialize in supplying and servicing a wide range of weighbridges, industrial scales, and precision weighing equipment for various industries, including transportation, mining, agriculture, and manufacturing.
                  </p>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-5f819f4 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="5f819f4"
              >
                <div
                  className="elementor-element elementor-element-4ab831e e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="4ab831e"
                >
                  <div className="elementor-element elementor-element-fce27c3 elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Worldwide services"
                        className="attachment-large size-large wp-image-1261"
                        height="50"
                        src="/assets/img/worldwide-shipping.png"
                        width="50"
                      />
                    </div>
                  </div>
                </div>
                <div
                  className="elementor-element elementor-element-b60d900 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="b60d900"
                >
                  <div className="elementor-element elementor-element-bd77ae3 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h5 className="elementor-heading-title elementor-size-default">
                        Worldwide services
                      </h5>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-02d1983 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        At <strong>Global Weighing Equipments Ltd</strong>, our expertise goes beyond Zambia. We provide high-precision weighing solutions to businesses across Africa and beyond, ensuring accuracy, efficiency, and compliance with international standards.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="elementor-element elementor-element-c1a3167 elementor-widget-divider--view-line elementor-widget elementor-widget-divider">
                <div className="elementor-widget-container">
                  <div className="elementor-divider">
                    <span className="elementor-divider-separator"></span>
                  </div>
                </div>
              </div>

              <div className="elementor-element elementor-element-8f635e3 elementor-widget elementor-widget-konstic-theme-button-widget">
                <div className="elementor-widget-container">
                  <Link className="theme-btn" to="/about-us">
                    <span>Read More</span> <IconArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* QUALITY EQUIPMENTS SLIDER SECTION */}
        <div
          className="elementor-element elementor-element-9b24748 e-flex e-con-boxed e-con e-parent e-lazyloaded"
          data-element_type="container"
          data-id="9b24748"
          data-settings='{"background_background":"classic"}'
        >
          <div className="e-con-inner">
            <div
              className="elementor-element elementor-element-06d2a78 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="06d2a78"
            >
              <div
                className="elementor-element elementor-element-6955f7b e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="6955f7b"
              >
                <div className="elementor-element elementor-element-b1efd83 elementor-widget elementor-widget-konstic-heading-title-widget">
                  <div className="elementor-widget-container">
                    <div className="section-title m-0">
                      <h6>
                        <i className="fa-sharp fa-solid fa-hammer me-2"></i>quality Equipments
                      </h6>
                    </div>
                  </div>
                </div>
                <div className="elementor-element elementor-element-a1cdbd4 elementor-widget elementor-widget-heading">
                  <div className="elementor-widget-container">
                    <h2 className="elementor-heading-title elementor-size-default">
                      Precision Weighing Solutions for Every Industry
                    </h2>
                  </div>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-9a9b4ba e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="9a9b4ba"
              >
                <div className="elementor-element elementor-element-72f5d0c elementor-widget elementor-widget-konstic-theme-button-widget">
                  <div className="elementor-widget-container">
                    <div className="array-button">
                      <button
                        ref={serviceNextRef}
                        aria-label="Previous slide"
                        className="array-next me-2"
                        type="button"
                      >
                        <IconArrowLeft size={18} />
                      </button>
                      <button
                        ref={servicePrevRef}
                        aria-label="Next slide"
                        className="array-prev"
                        type="button"
                      >
                        <IconArrowRight size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="elementor-element elementor-element-cc87e92 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="cc87e92"
            >
              <div className="elementor-element elementor-element-c0ee1a9 elementor-widget elementor-widget-konstic-service-grid-widget w-100">
                <div className="elementor-widget-container">
                  <div className="swiper service-slider-2 new fix" ref={serviceSliderRef}>
                    <div className="swiper-wrapper">
                      {FEATURED_EQUIPMENT_SLIDES.map((item) => (
                        <div className="swiper-slide" key={item.id}>
                          <div className="new-service-card-items">
                            <div className="service-image">
                              <img alt={item.title} src={item.image} />
                            </div>
                            <div className="content">
                              <div className="bar-shape">
                                <div className="shape-box">
                                  <img alt="" className="shape-1" src="/assets/img/shape-1-3.png" />
                                  <img alt="" className="shape-2" src="/assets/img/shape-2-3.png" />
                                </div>
                              </div>
                              <div className="items-shape">
                                <img alt="" src="/assets/img/bg-shape-3.png" />
                              </div>
                              <div className="icon">
                                <img alt="" src={item.icon} />
                              </div>
                              <h3>
                                <Link
                                  to={`/products/${
                                    (
                                      PRODUCTS_CATALOG.find(
                                        (p) => p.category === item.category
                                      ) || { id: item.category }
                                    ).id
                                  }`}
                                >
                                  {item.title}
                                </Link>
                              </h3>
                              <p className="mb-3">{item.shortDesc}</p>
                              <Link
                                className="theme-btn"
                                to={`/products/${
                                  (
                                    PRODUCTS_CATALOG.find(
                                      (p) => p.category === item.category
                                    ) || { id: item.category }
                                  ).id
                                }`}
                              >
                                <span>Explore more</span> <IconArrowRight size={16} />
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
          </div>
        </div>

        {/* EXPLORE OUR PROJECT GALLERY SECTION */}
        <div
          className="elementor-element elementor-element-708a66a e-flex e-con-boxed e-con e-parent e-lazyloaded gw-section-tinted"
          data-element_type="container"
          data-id="708a66a"
          data-settings='{"background_background":"classic"}'
        >
          <div className="e-con-inner">
            <div
              className="elementor-element elementor-element-d38baf6 elementor-absolute elementor-hidden-tablet elementor-hidden-mobile elementor-widget elementor-widget-image"
              data-settings='{"_position":"absolute"}'
            >
              <div className="elementor-widget-container">
                <img
                  alt=""
                  className="attachment-large size-large wp-image-1353"
                  height="419"
                  src="/assets/img/shape-3-1.png"
                  width="114"
                />
              </div>
            </div>

            <div
              className="elementor-element elementor-element-f62a722 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="f62a722"
            >
              <div
                className="elementor-element elementor-element-280f275 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="280f275"
              >
                <div className="elementor-element elementor-element-2b275fe elementor-widget elementor-widget-konstic-heading-title-widget">
                  <div className="elementor-widget-container">
                    <div className="section-title m-0">
                      <h6>
                        <i className="fa-sharp fa-solid fa-hammer me-2"></i>latest project gallery
                      </h6>
                    </div>
                  </div>
                </div>
                <div className="elementor-element elementor-element-c1540d8 elementor-widget elementor-widget-heading">
                  <div className="elementor-widget-container">
                    <h2 className="elementor-heading-title elementor-size-default">
                      Explore Our Project
                    </h2>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="elementor-element elementor-element-59bd4a5 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="59bd4a5"
            >
              <div className="elementor-element elementor-element-76fdbae elementor-widget elementor-widget-konstic-project-grid-widget w-100">
                <div className="elementor-widget-container">
                  <div className="project-wrapper-new">
                    <div className="swiper project-slider" ref={projectSliderRef}>
                      <div className="swiper-wrapper">
                        {PROJECTS_GALLERY.map((proj, projIdx) => (
                          <div className="swiper-slide" key={proj.id}>
                            <div
                              className="new-project-area gw-clickable-project"
                              onClick={() =>
                                setLightboxState({ open: true, index: projIdx })
                              }
                              role="button"
                              tabIndex={0}
                            >
                              <div className="project-image">
                                <img alt={proj.title} src={proj.image} loading="lazy" decoding="async" />
                              </div>
                              <div className="content">
                                <span>{proj.category}</span>
                                <h4>
                                  <a
                                    href={`#${proj.id}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      setLightboxState({ open: true, index: projIdx });
                                    }}
                                  >
                                    {proj.title}
                                  </a>
                                </h4>
                              </div>
                              <div className="arrow-btn">
                                <a
                                  href={`#${proj.id}`}
                                  aria-label={`View ${proj.title} case study`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setLightboxState({ open: true, index: projIdx });
                                  }}
                                >
                                  <IconArrowRight size={16} />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div
                        ref={projectDotsRef}
                        className="project-dot new mt-4 text-center swiper-pagination-bullets swiper-pagination-horizontal"
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* OUR EXPERTISE & PROGRESS BARS SECTION */}
        <div
          className="elementor-element elementor-element-24ad088 e-flex e-con-boxed e-con e-parent e-lazyloaded gw-section-surface"
          data-element_type="container"
          data-id="24ad088"
        >
          <div className="e-con-inner">
            <div
              className="elementor-element elementor-element-47ec087 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="47ec087"
            >
              <div className="elementor-element elementor-element-130907c elementor-widget__width-initial elementor-widget elementor-widget-image">
                <div className="elementor-widget-container">
                  <img
                    alt="Counter Scale"
                    className="attachment-large size-large wp-image-2017"
                    height="520"
                    src="/assets/img/counter-scale2-1.png"
                    width="324"
                  />
                </div>
              </div>
              <div className="elementor-element elementor-element-9cbc172 elementor-widget__width-initial elementor-widget elementor-widget-image">
                <div className="elementor-widget-container">
                  <img
                    alt="Axle Weighing Application"
                    className="attachment-large size-large wp-image-2023"
                    height="520"
                    src="/assets/img/Gedge-Application-Axle-weighing.jpg"
                    width="227"
                  />
                </div>
              </div>
            </div>

            <div
              className="elementor-element elementor-element-502f0fa e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="502f0fa"
            >
              <div className="elementor-element elementor-element-bc8062e elementor-widget elementor-widget-konstic-heading-title-widget">
                <div className="elementor-widget-container">
                  <div className="section-title m-0">
                    <h6>
                      <i className="fa-sharp fa-solid fa-hammer me-2"></i>OUR EXPERTISE
                    </h6>
                  </div>
                </div>
              </div>
              <div className="elementor-element elementor-element-ed59664 elementor-widget elementor-widget-heading">
                <div className="elementor-widget-container">
                  <h2 className="elementor-heading-title elementor-size-default">
                    We Specialize in Precision Weighing Solutions
                  </h2>
                </div>
              </div>
              <div className="elementor-element elementor-element-4caa2be elementor-widget elementor-widget-text-editor">
                <div className="elementor-widget-container">
                  <p>
                    At Global Weighing Equipments Ltd, we provide cutting-edge weighing technology for industrial, commercial, and agricultural applications. Our expertise ensures accurate measurements, seamless integration, and enhanced operational efficiency for businesses across various industries.
                  </p>
                </div>
              </div>
              <div className="elementor-element elementor-element-e083ce8 elementor-widget-divider--view-line elementor-widget elementor-widget-divider">
                <div className="elementor-widget-container">
                  <div className="elementor-divider">
                    <span className="elementor-divider-separator"></span>
                  </div>
                </div>
              </div>
              <div className="elementor-element elementor-element-809f701 elementor-widget elementor-widget-konstic-progress-bar-widget">
                <div className="elementor-widget-container">
                  <div className="skills-wrapper">
                    <div className="skill-content ms-0">
                      <div className="skill-feature-items">
                        <div className="skill-feature">
                          <h3 className="box-title">Retail Efficiency</h3>
                          <div className="progress">
                            <div className="progress-bar" style={{ width: '75%', opacity: 1 }}>
                              <div className="progress-value">
                                <span className="counter-number2">75</span>%
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="skill-feature">
                          <h3 className="box-title">Industrial Strength</h3>
                          <div className="progress">
                            <div className="progress-bar" style={{ width: '90%', opacity: 1 }}>
                              <div className="progress-value">
                                <span className="counter-number2">90</span>%
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="skill-feature">
                          <h3 className="box-title">Agricultural Accuracy</h3>
                          <div className="progress">
                            <div className="progress-bar" style={{ width: '99%', opacity: 1 }}>
                              <div className="progress-value">
                                <span className="counter-number2">99</span>%
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* WORKFLOW & FAQ SECTION */}
        <div
          className="elementor-element elementor-element-0653116 e-flex e-con-boxed e-con e-parent e-lazyloaded gw-section-tinted"
          data-element_type="container"
          data-id="0653116"
          data-settings='{"background_background":"classic"}'
        >
          <div className="e-con-inner">
            <div
              className="elementor-element elementor-element-71739b8 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="71739b8"
            >
              <div className="elementor-element elementor-element-d268cff elementor-widget elementor-widget-konstic-heading-title-widget">
                <div className="elementor-widget-container">
                  <div className="section-title m-0">
                    <h6>
                      <i className="fa-sharp fa-solid fa-hammer me-2"></i>Faq&apos;s
                    </h6>
                  </div>
                </div>
              </div>
              <div className="elementor-element elementor-element-d681222 elementor-widget elementor-widget-heading">
                <div className="elementor-widget-container">
                  <h2 className="elementor-heading-title elementor-size-default">
                    Learn more about our project workflow
                  </h2>
                </div>
              </div>
              <div className="elementor-element elementor-element-6c569d9 elementor-widget elementor-widget-text-editor">
                <div className="elementor-widget-container">
                  <p>
                    At Global Weighing Equipments Ltd, we follow a structured, efficient, and customer-focused workflow to ensure seamless execution and optimal results for every project.
                  </p>
                </div>
              </div>

              {WORKFLOW_STEPS.map((step, idx) => {
                const elementIds = ['887a046', '24584b8', 'e853218', '38e51fb'];
                const elId = elementIds[idx] || '887a046';
                return (
                  <div
                    key={step.id}
                    className={`elementor-element elementor-element-${elId} elementor-view-stacked elementor-position-left elementor-vertical-align-middle elementor-shape-circle elementor-mobile-position-top elementor-widget elementor-widget-icon-box`}
                  >
                    <div className="elementor-widget-container">
                      <div className="elementor-icon-box-wrapper">
                        <div className="elementor-icon-box-icon">
                          <span className="elementor-icon">
                            <svg
                              aria-hidden="true"
                              className="e-font-icon-svg e-far-sun"
                              viewBox="0 0 512 512"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path d="M494.2 221.9l-59.8-40.5 13.7-71c2.6-13.2-1.6-26.8-11.1-36.4-9.6-9.5-23.2-13.7-36.2-11.1l-70.9 13.7-40.4-59.9c-15.1-22.3-51.9-22.3-67 0l-40.4 59.9-70.8-13.7C98 60.4 84.5 64.5 75 74.1c-9.5 9.6-13.7 23.1-11.1 36.3l13.7 71-59.8 40.5C6.6 229.5 0 242 0 255.5s6.7 26 17.8 33.5l59.8 40.5-13.7 71c-2.6 13.2 1.6 26.8 11.1 36.3 9.5 9.5 22.9 13.7 36.3 11.1l70.8-13.7 40.4 59.9C230 505.3 242.6 512 256 512s26-6.7 33.5-17.8l40.4-59.9 70.9 13.7c13.4 2.7 26.8-1.6 36.3-11.1 9.5-9.5 13.6-23.1 11.1-36.3l-13.7-71 59.8-40.5c11.1-7.5 17.8-20.1 17.8-33.5-.1-13.6-6.7-26.1-17.9-33.7zm-112.9 85.6l17.6 91.2-91-17.6L256 458l-51.9-77-90.9 17.6 17.6-91.2-76.8-52 76.8-52-17.6-91.2 91 17.6L256 53l51.9 76.9 91-17.6-17.6 91.1 76.8 52-76.8 52.1zM256 152c-57.3 0-104 46.7-104 104s46.7 104 104 104 104-46.7 104-104-46.7-104-104-104zm0 160c-30.9 0-56-25.1-56-56s25.1-56 56-56 56 25.1 56 56-25.1 56-56 56z"></path>
                            </svg>
                          </span>
                        </div>
                        <div className="elementor-icon-box-content">
                          <h3 className="elementor-icon-box-title">
                            <span>{step.title}</span>
                          </h3>
                          <p className="elementor-icon-box-description">{step.description}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="elementor-element elementor-element-2bb5e90 e-con-full e-flex e-con e-child"
              data-element_type="container"
              data-id="2bb5e90"
            >
              <div className="elementor-element elementor-element-0af44ed elementor-widget elementor-widget-konstic-theme-accordion-widget w-100">
                <div className="elementor-widget-container">
                  <div className="faq-wrapper">
                    <div className="faq-accordion ms-0">
                      <div className="accordion" id="accordion">
                        {FAQ_ITEMS.map((faq) => {
                          const isOpen = openFaqId === faq.id;
                          return (
                            <div className="accordion-item mb-3" key={faq.id}>
                              <h5 className="accordion-header">
                                <button
                                  aria-controls={faq.id}
                                  aria-expanded={isOpen}
                                  className={`accordion-button ${isOpen ? '' : 'collapsed'}`}
                                  type="button"
                                  onClick={() => toggleFaq(faq.id)}
                                >
                                  {faq.question}
                                </button>
                              </h5>
                              <div
                                className={`accordion-collapse collapse ${isOpen ? 'show' : ''}`}
                                id={faq.id}
                              >
                                <div className="accordion-body">{faq.answer}</div>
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

        {/* CONTACT SECTION */}
        <ContactBlock containerId="e7e094d" formColId="bcbfa43" infoColId="4d85047" />
      </div>

      <LightboxModal
        isOpen={lightboxState.open}
        items={PROJECTS_GALLERY}
        currentIndex={lightboxState.index}
        onClose={() => setLightboxState((prev) => ({ ...prev, open: false }))}
        onPrev={() =>
          setLightboxState((prev) => ({
            ...prev,
            index: (prev.index - 1 + PROJECTS_GALLERY.length) % PROJECTS_GALLERY.length,
          }))
        }
        onNext={() =>
          setLightboxState((prev) => ({
            ...prev,
            index: (prev.index + 1) % PROJECTS_GALLERY.length,
          }))
        }
        onSelectIndex={(idx) => setLightboxState((prev) => ({ ...prev, index: idx }))}
        onOpenQuote={onOpenQuote}
      />
    </div>
  );
}
