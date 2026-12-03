import React, { useEffect } from 'react';
import Breadcrumb from '../components/Breadcrumb';
import ContactBlock from '../components/ContactBlock';
import { applyPageSEO, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';

export default function ServicesPage({ onOpenQuote }) {
  useEffect(() => {
    let active = true;
    fetchPublicSeoConfig().then((seo) => {
      if (!active) return;
      if (seo) initAnalytics({ ga4MeasurementId: seo.ga4_measurement_id, gtmContainerId: seo.gtm_container_id });
      applyPageSEO({
        title: 'ZABS Calibration, Weighbridge Installation & Maintenance Zambia | Global Weighing',
        description: 'Turnkey weighbridge installation, ZABS-certified calibration, load cell replacement, and preventative maintenance across Zambia.',
        pathname: '/services',
        canonicalDomain: seo?.canonical_domain,
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        pageOverride: seo?.pages?.['/services'],
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Services', path: '/services' },
        ],
      });
    });
    return () => { active = false; };
  }, []);
  return (
    <>
      <Breadcrumb title="Services" currentLabel="Services" />
      <div className="site-content" id="content">
        <div
          className="elementor elementor-2528"
          data-elementor-id="2528"
          data-elementor-post-type="page"
          data-elementor-type="wp-page"
        >
          {/* INTRO SECTION */}
          <div
            className="elementor-element elementor-element-191f5c8 e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="191f5c8"
          >
            <div className="e-con-inner">
              <div
                className="elementor-element elementor-element-61b23fa e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="61b23fa"
              >
                <div
                  className="elementor-element elementor-element-6d12867 e-con-full elementor-hidden-tablet elementor-hidden-mobile e-flex e-con e-child"
                  data-element_type="container"
                  data-id="6d12867"
                >
                  <div className="elementor-element elementor-element-b200541 elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Professional Weighing Equipment"
                        className="attachment-large size-large wp-image-1931"
                        height="438"
                        src="/assets/img/equip1-removebg-preview.png"
                        width="336"
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="elementor-element elementor-element-fe34db2 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="fe34db2"
                >
                  <div className="elementor-element elementor-element-e2c8698 elementor-widget elementor-widget-konstic-heading-title-widget">
                    <div className="elementor-widget-container">
                      <div className="section-title m-0">
                        <h6>
                          <i className="fa-sharp fa-solid fa-hammer me-2"></i>SERVICES
                        </h6>
                      </div>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-963001b elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h2 className="elementor-heading-title elementor-size-default">
                        Professional Weighing Solutions
                      </h2>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-f062111 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        At <strong>Global Weighing Equipments Ltd</strong>, we go beyond just delivering products—we offer comprehensive, end-to-end services that cover every stage of your weighing system’s lifecycle. From groundwork and installation to upgrades, software support, and calibration, our services are delivered by experienced professionals using certified tools and processes.
                      </p>
                      <p>
                        We’re committed to helping you achieve maximum system performance, legal compliance, and long-term reliability in all your weighing operations.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SERVICES 1–4 */}
          <div
            className="elementor-element elementor-element-195e1c40 e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="195e1c40"
          >
            <div className="e-con-inner">
              <div
                className="elementor-element elementor-element-756f2e06 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="756f2e06"
              >
                <div
                  className="elementor-element elementor-element-26ea2018 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="26ea2018"
                >
                  <div className="elementor-element elementor-element-5ebcf5a elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        1. Civil Works for Weighbridges
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-7491b902 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        We provide <strong>complete civil engineering services</strong> for both pit-mounted and surface-mounted weighbridges. This includes foundation construction, approach ramps, drainage, and structural base works that meet industry standards and manufacturer specifications. Our civil works ensure long-term stability, precise alignment, and a strong foundation for your investment.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-46f7d51b elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        2. Turnkey Weighbridge Projects
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-34c01155 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        Let us handle everything—from site planning and construction to final commissioning and training. Our turnkey solutions mean you get a fully installed, tested, and operational weighbridge system, with all the supporting infrastructure, electricals, and documentation. One team, one contract, total peace of mind.
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className="elementor-element elementor-element-5ba90c1e e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="5ba90c1e"
                >
                  <div className="elementor-element elementor-element-a614616 elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Weighbridge Civil Works and Turnkey Project"
                        className="attachment-large size-large wp-image-2544"
                        height="430"
                        src="/assets/img/project2-1.jpg"
                        width="370"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-58fde8e5 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="58fde8e5"
              >
                <div
                  className="elementor-element elementor-element-639694ac e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="639694ac"
                >
                  <div className="elementor-element elementor-element-966bf61 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        3. Installation &amp; Commissioning
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-5c67e060 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        Our skilled technicians carry out professional installation and system commissioning for all types of weighing equipment. This includes mechanical assembly, load cell wiring, terminal configuration, calibration, and performance testing. We ensure your system is accurate, compliant, and ready for operation from day one.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-33b21d0d elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Installation & Commissioning"
                        className="attachment-large size-large wp-image-2589"
                        height="514"
                        src="/assets/img/group-images-1.png"
                        width="570"
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="elementor-element elementor-element-ae1b540 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="ae1b540"
                >
                  <div className="elementor-element elementor-element-e643fd6 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        4. Consultancy &amp; System Design
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-334963d elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        We offer expert guidance in the planning and selection of optimal weighing solutions for your operations. This includes support with site layout, system design, hardware selection, and software integration, ensuring your system is both cost-effective and fully aligned with your operational needs.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-ff2d66f elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Consultancy & System Design"
                        className="attachment-large size-large wp-image-2590"
                        height="512"
                        loading="lazy"
                        src="/assets/img/engineer-consultancy.png"
                        width="570"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SERVICES 5–9 */}
          <div
            className="elementor-element elementor-element-548ed3b e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="548ed3b"
          >
            <div className="e-con-inner">
              <div
                className="elementor-element elementor-element-193d950 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="193d950"
              >
                <div
                  className="elementor-element elementor-element-6cf7dfb e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="6cf7dfb"
                >
                  <div className="elementor-element elementor-element-c987c91 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        5. Calibration Services
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-7a3397f elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        We conduct traceable, certified calibration for a wide range of weighing systems using our own 20-ton certified test weights. Calibration services include testing, adjustment, and issuance of calibration certificates to ensure your equipment remains compliant with legal-for-trade and ZABS standards.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-1d64ebd elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Calibration Services"
                        className="attachment-large size-large wp-image-2591"
                        height="512"
                        loading="lazy"
                        src="/assets/img/cashier-using-weighing-machine-store.jpg"
                        width="570"
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="elementor-element elementor-element-a327a04 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="a327a04"
                >
                  <div className="elementor-element elementor-element-d3b4603 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        6. Repairs &amp; Refurbishment
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-5343f59 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        Whether your system has electrical faults, load cell failures, or display issues—we provide efficient troubleshooting and repairs for all types of scales and weighbridges. We also offer refurbishment services to upgrade or restore old weighing systems, extending their service life and improving performance.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-aa1c91d elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Repairs & Refurbishment"
                        className="attachment-large size-large wp-image-2592"
                        height="512"
                        loading="lazy"
                        src="/assets/img/calibration_weighing_scale_balance_mass_ISO_17025_accreditedrepair_service_maintenance.jpg"
                        width="570"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-4194ee9 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="4194ee9"
              >
                <div
                  className="elementor-element elementor-element-ff04ca3 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="ff04ca3"
                >
                  <div className="elementor-element elementor-element-6bdb4c7 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        7. Mechanical to Electronic Conversions
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-99d4078 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        Still using an old mechanical weighbridge? We can upgrade it to a modern electronic system, replacing outdated levers and dials with digital load cells and smart indicators. This not only enhances accuracy and user-friendliness but also enables data logging and software integration.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-ebe28a6 elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Mechanical to Electronic Conversions"
                        className="attachment-large size-large wp-image-2596"
                        height="512"
                        loading="lazy"
                        src="/assets/img/mechanical.jpg"
                        width="570"
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="elementor-element elementor-element-1be5215 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="1be5215"
                >
                  <div className="elementor-element elementor-element-65998cf elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        8. Weighbridge Extensions
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-e0f10b6 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        As your operations grow, your weighbridge may need to handle larger or longer vehicles. We offer professional extension services to modify and expand your existing bridge structure, increasing its capacity and platform length without the need for a full replacement.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-009ad48 elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Weighbridge Extensions"
                        className="attachment-large size-large wp-image-2600"
                        height="512"
                        loading="lazy"
                        src="/assets/img/weighbridge-extension.jpg"
                        width="570"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-0c1a238 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="0c1a238"
              >
                <div
                  className="elementor-element elementor-element-750dbe0 e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="750dbe0"
                >
                  <div className="elementor-element elementor-element-a854d03 elementor-widget elementor-widget-heading">
                    <div className="elementor-widget-container">
                      <h4 className="elementor-heading-title elementor-size-default">
                        9. Load Cell Upgrades (Analog to Digital)
                      </h4>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-33b5120 elementor-widget elementor-widget-text-editor">
                    <div className="elementor-widget-container">
                      <p>
                        Improve your system’s performance with a load cell upgrade. We replace analog load cells with digital ones, offering better signal clarity, response time, and integration capabilities with advanced weighing software and automation platforms.
                      </p>
                    </div>
                  </div>
                  <div className="elementor-element elementor-element-acbcb2b elementor-widget elementor-widget-image">
                    <div className="elementor-widget-container">
                      <img
                        alt="Load Cell Upgrades"
                        className="attachment-large size-large wp-image-2602"
                        height="161"
                        loading="lazy"
                        src="/assets/img/digital.jpg"
                        width="275"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CONTACT SECTION */}
          <div
            className="elementor-element elementor-element-81a7ac5 e-con-full e-flex e-con e-parent"
            data-element_type="container"
            data-id="81a7ac5"
          >
            <ContactBlock containerId="69acee1" formColId="f21e0d0" infoColId="2f0bf2d" />
          </div>
        </div>
      </div>
    </>
  );
}
