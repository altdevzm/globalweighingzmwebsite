import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import AnimatedCounter from '../components/AnimatedCounter';
import VideoModal from '../components/VideoModal';
import { IconArrowRight } from '../components/Icons';
import { applyPageSEO, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';

const CHECK_ICON = (
  <svg
    aria-hidden="true"
    className="e-font-icon-svg e-fas-check-circle"
    viewBox="0 0 512 512"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M504 256c0 136.967-111.033 248-248 248S8 392.967 8 256 119.033 8 256 8s248 111.033 248 248zM227.314 387.314l184-184c6.248-6.248 6.248-16.379 0-22.627l-22.627-22.627c-6.248-6.249-16.379-6.249-22.628 0L216 308.118l-70.059-70.059c-6.248-6.248-16.379-6.248-22.628 0l-22.627 22.627c-6.248 6.248-6.248 16.379 0 22.627l104 104c6.249 6.249 16.379 6.249 22.628.001z"></path>
  </svg>
);

const HIGHLIGHTS = [
  'Industry Expertise – Over 10 years of experience in precision weighing solutions.',
  'Diverse Solutions – Specializing in industrial, retail, and agricultural weighing systems.',
  'Reliable & Accurate – Delivering high-quality, durable, and precise weighing equipment.',
  'Wide Industry Coverage – Serving logistics, retail, agriculture, manufacturing, and mining.',
];

const WHY_CHOOSE_US = [
  'Industry Experts – Over a decade of experience in delivering world-class weighing solutions.',
  'Comprehensive Product Range – We offer weighbridges, industrial scales, retail solutions, and instrumentation.',
  'Certified & Reliable – Our equipment meets international accuracy and durability standards.',
  'Custom-Tailored Solutions – Designed to fit the specific needs of businesses across multiple industries.',
  'Nationwide Presence – With offices in Lusaka, Choma, Kitwe, and Ndola, we ensure easy accessibility and service coverage.',
  'Exceptional After-Sales Support – We provide installation, calibration, and maintenance services to keep your equipment running efficiently.',
];

export default function AboutPage({ onOpenQuote }) {
  useEffect(() => {
    let active = true;
    fetchPublicSeoConfig().then((seo) => {
      if (!active) return;
      if (seo) initAnalytics({ ga4MeasurementId: seo.ga4_measurement_id, gtmContainerId: seo.gtm_container_id });
      applyPageSEO({
        title: 'About Us — 10+ Years of Precision Weighing in Zambia | Global Weighing Equipments Ltd',
        description: 'Learn about Global Weighing Equipments Ltd in Lusaka, Kitwe, Ndola, and Choma — ZABS-certified calibration, weighbridges, and industrial scales.',
        pathname: '/about-us',
        canonicalDomain: seo?.canonical_domain,
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        pageOverride: seo?.pages?.['/about-us'],
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'About Us', path: '/about-us' },
        ],
      });
    });
    return () => { active = false; };
  }, []);
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  return (
    <>
      <Breadcrumb title="About Us" currentLabel="About Us" />
      <div className="site-content" id="content">
        <div
          className="elementor elementor-1063"
          data-elementor-id="1063"
          data-elementor-post-type="page"
          data-elementor-type="wp-page"
        >
          {/* SECTION 1: INNOVATIVE WEIGHING SOLUTIONS */}
          <div
            className="elementor-element elementor-element-3a39e3c e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="3a39e3c"
          >
            <div className="e-con-inner">
              <div
                className="elementor-element elementor-element-95c58d4 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="95c58d4"
              >
                <div className="elementor-element elementor-element-ad5cd4a elementor-widget elementor-widget-konstic-theme-image-box-widget">
                  <div className="elementor-widget-container">
                    <div className="about-wrapper">
                      <div className="about-image">
                        <img
                          alt="Global Weighing Equipments Facility"
                          className="wow fadeInLeft"
                          src="/assets/img/web-4.jpg"
                        />
                        <div className="about-image-2 wow fadeInUp">
                          <img alt="Heavy Duty Scale" src="/assets/img/heavy-duty-scale-1.png" />
                          <div className="video-box">
                            <button
                              type="button"
                              className="video-btn video-popup border-0"
                              onClick={() => setVideoModalOpen(true)}
                              aria-label="Play company operations showcase"
                              title="Play company operations showcase"
                            >
                              <i className="fas fa-play"></i>
                            </button>
                          </div>
                        </div>
                        <div className="about-line-shape"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-07b5454 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="07b5454"
              >
                <div className="elementor-element elementor-element-0b412f2 elementor-widget elementor-widget-konstic-heading-title-widget">
                  <div className="elementor-widget-container">
                    <div className="section-title m-0">
                      <h6>
                        <i className="fa-sharp fa-solid fa-hammer me-2"></i>About Us – Global Weighing Equipments Ltd
                      </h6>
                    </div>
                  </div>
                </div>
                <div className="elementor-element elementor-element-02a970b elementor-widget elementor-widget-heading">
                  <div className="elementor-widget-container">
                    <h2 className="elementor-heading-title elementor-size-default">
                      Innovative Weighing Solutions
                    </h2>
                  </div>
                </div>
                <div className="elementor-element elementor-element-87bc45b elementor-widget elementor-widget-text-editor">
                  <div className="elementor-widget-container">
                    <p>
                      At <strong>Global Weighing Equipments Ltd</strong>, we are Zambia’s leading provider of high-quality weighing solutions, delivering reliable, accurate, and durable weighing systems for industrial, retail, and agricultural applications.
                    </p>
                    <p>
                      With over 10 years of experience, we have built a reputation for excellence, precision, and customer satisfaction. Whether you need a weighbridge for heavy-duty transport, a price computing scale for retail, or advanced instrumentation for industrial use, we offer tailored solutions to meet your business needs.
                    </p>
                  </div>
                </div>
                <div className="elementor-element elementor-element-558617a elementor-icon-list--layout-traditional elementor-list-item-link-full_width elementor-widget elementor-widget-icon-list">
                  <div className="elementor-widget-container">
                    <ul className="elementor-icon-list-items">
                      {HIGHLIGHTS.map((text, idx) => (
                        <li className="elementor-icon-list-item" key={idx}>
                          <span className="elementor-icon-list-icon">{CHECK_ICON}</span>
                          <span className="elementor-icon-list-text">{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="elementor-element elementor-element-09153bb elementor-widget-divider--view-line elementor-widget elementor-widget-divider">
                  <div className="elementor-widget-container">
                    <div className="elementor-divider">
                      <span className="elementor-divider-separator"></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: MISSION, VISION & WHY CHOOSE US */}
          <div
            className="elementor-element elementor-element-9f554ca e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="9f554ca"
          >
            <div className="e-con-inner">
              <div
                className="elementor-element elementor-element-b7b36de e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="b7b36de"
              >
                <div
                  className="elementor-element elementor-element-0102a19 e-con-full elementor-hidden-tablet elementor-hidden-mobile e-flex e-con e-child"
                  data-element_type="container"
                  data-id="0102a19"
                >
                  <div
                    className="elementor-element elementor-element-3ef5a7b e-con-full konstic-counter elementor-hidden-tablet elementor-hidden-mobile e-flex e-con e-child"
                    data-element_type="container"
                    data-id="3ef5a7b"
                    data-settings='{"position":"absolute"}'
                  >
                    <div className="elementor-element elementor-element-eec3fbf elementor-widget elementor-widget-counter">
                      <div className="elementor-widget-container">
                        <AnimatedCounter to={10} suffix="+" />
                      </div>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-706a067 elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Weighing Equipment"
                        className="attachment-large size-large wp-image-1931"
                        height="438"
                        src="/assets/img/equip1-removebg-preview.png"
                        width="336"
                      />
                    </div>
                  </div>
                  <div
                    className="elementor-element elementor-element-9f4791f elementor-absolute elementor-widget elementor-widget-image"
                    data-settings='{"_position":"absolute"}'
                  >
                    <div className="elementor-widget-container">
                      <img
                        alt="Counter Scale"
                        className="attachment-large size-large wp-image-1935"
                        height="279"
                        src="/assets/img/equip2-removebg-preview.png"
                        width="336"
                      />
                    </div>
                  </div>
                  <div
                    className="elementor-element elementor-element-711ffb1 elementor-absolute elementor-widget elementor-widget-image"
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
                  className="elementor-element elementor-element-b25c2bb e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="b25c2bb"
                >
                  <div className="elementor-element elementor-element-b217e93 elementor-widget elementor-widget-konstic-heading-title-widget">
                    <div className="elementor-widget-container">
                      <div className="section-title m-0">
                        <h6>
                          <i className="fa-sharp fa-solid fa-hammer me-2"></i>Our Mission
                        </h6>
                      </div>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-8de8062 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        To provide cutting-edge weighing technology that enhances efficiency, accuracy, and operational excellence for businesses of all sizes.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-5d37856 elementor-widget elementor-widget-konstic-heading-title-widget">
                    <div className="elementor-widget-container">
                      <div className="section-title m-0">
                        <h6>
                          <i className="fa-sharp fa-solid fa-hammer me-2"></i>Our Vision
                        </h6>
                      </div>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-4b0acc4 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        To be the preferred strategic partner for weighing solutions, offering innovative products, exceptional service, and seamless integration tailored to our clients’ needs.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-5a767f0 elementor-widget-divider--view-line elementor-widget elementor-widget-divider">
                    <div className="elementor-widget-container">
                      <div className="elementor-divider">
                        <span className="elementor-divider-separator"></span>
                      </div>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-e111e65 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h2 className="elementor-heading-title elementor-size-default">
                        Why Choose Us?
                      </h2>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-44faf87 elementor-icon-list--layout-traditional elementor-list-item-link-full_width elementor-widget elementor-widget-icon-list">
                    <div className="elementor-widget-container">
                      <ul className="elementor-icon-list-items">
                        {WHY_CHOOSE_US.map((text, idx) => (
                          <li className="elementor-icon-list-item" key={idx}>
                            <span className="elementor-icon-list-icon">{CHECK_ICON}</span>
                            <span className="elementor-icon-list-text">{text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-7c8dfb1 elementor-widget elementor-widget-konstic-theme-button-widget">
                    <div className="elementor-widget-container">
                      <Link className="theme-btn" to="/products">
                        <span>Our Products</span> <IconArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <VideoModal
        isOpen={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        onOpenQuote={onOpenQuote}
      />
    </>
  );
}
