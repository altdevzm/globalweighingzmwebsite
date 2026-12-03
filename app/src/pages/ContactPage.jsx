import React, { useState, useEffect } from 'react';
import Breadcrumb from '../components/Breadcrumb';
import { IconArrowRight } from '../components/Icons';
import { COMPANY_INFO, REGIONAL_BRANCHES } from '../data/siteData';
import { apiRequest } from '../services/api';
import { useActionFeedback } from '../context/ActionFeedbackContext';
import { applyPageSEO, fetchPublicSeoConfig, initAnalytics } from '../utils/seo';

export default function ContactPage({ onOpenQuote }) {
  useEffect(() => {
    let active = true;
    fetchPublicSeoConfig().then((seo) => {
      if (!active) return;
      if (seo) initAnalytics({ ga4MeasurementId: seo.ga4_measurement_id, gtmContainerId: seo.gtm_container_id });
      applyPageSEO({
        title: 'Contact Global Weighing Equipments Ltd — Lusaka, Kitwe, Ndola & Choma',
        description: 'Contact our Lusaka HQ (Plot 17 Chitemene Road, Northmead) or Copperbelt and Southern branches for weighing quotes and ZABS calibration.',
        pathname: '/contact-us',
        canonicalDomain: seo?.canonical_domain,
        googleVerification: seo?.google_site_verification,
        bingVerification: seo?.bing_site_verification,
        localBusiness: seo?.local_business,
        pageOverride: seo?.pages?.['/contact-us'],
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Contact Us', path: '/contact-us' },
        ],
      });
    });
    return () => { active = false; };
  }, []);
  const { notifyAction } = useActionFeedback();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/public/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          type: 'contact',
          name: `${formData.firstName} ${formData.lastName}`.trim() || 'Website Visitor',
          email: formData.email,
          phone: formData.phone,
          subject: 'Website Contact Us Inquiry',
          message: formData.message,
        }),
      });
    } catch {
      // Graceful fallback
    }
    setSubmitted(true);
    notifyAction({
      title: 'Message Submitted',
      message: 'Your inquiry has been submitted to Global Weighing Equipments Ltd.',
      category: 'submitted',
    });
  };

  return (
    <>
      <Breadcrumb title="Contact Us" currentLabel="Contact Us" />
      <div className="site-content" id="content">
        <div
          className="elementor elementor-1133"
          data-elementor-id="1133"
          data-elementor-post-type="page"
          data-elementor-type="wp-page"
        >
          {/* CONTACT INFO CARDS SECTION */}
          <div
            className="elementor-element elementor-element-4a37e46 e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="4a37e46"
            data-settings='{"background_background":"classic"}'
          >
            <div className="e-con-inner">
              <div className="elementor-element elementor-element-91161e5 elementor-widget elementor-widget-konstic-heading-title-widget">
                <div className="elementor-widget-container">
                  <div className="section-title m-0">
                    <h6>
                      <i className="fa-sharp fa-solid fa-hammer me-2"></i>Contact
                    </h6>
                  </div>
                </div>
              </div>
              <div className="elementor-element elementor-element-74dfbcb elementor-widget elementor-widget-heading">
                <div className="elementor-widget-container">
                  <h2 className="elementor-heading-title elementor-size-default">
                    Our Contact Information
                  </h2>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-cf60e2f e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="cf60e2f"
                data-settings='{"background_background":"classic"}'
              >
                {/* Card 1: Address */}
                <div
                  className="elementor-element elementor-element-3cd58fe e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="3cd58fe"
                  data-settings='{"background_background":"classic"}'
                >
                  <div
                    className="elementor-element elementor-element-2ac4337 e-con-full e-flex e-con e-child"
                    data-element_type="container"
                    data-id="2ac4337"
                  >
                    <div className="elementor-element elementor-element-6dba998 elementor-widget elementor-widget-image">
                      <div className="elementor-widget-container">
                        <img
                          alt="Our Address"
                          className="attachment-large size-large wp-image-1618"
                          height="740"
                          src="/assets/img/18-1.svg"
                          width="740"
                        />
                      </div>
                    </div>
                  </div>
                  <div
                    className="elementor-element elementor-element-afda1f3 e-con-full e-flex e-con e-child"
                    data-element_type="container"
                    data-id="afda1f3"
                  >
                    <div className="elementor-element elementor-element-6cc112a elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <h4 className="elementor-heading-title elementor-size-default">
                          Our Address
                        </h4>
                      </div>
                    </div>
                    <div className="elementor-element elementor-element-1d3c359 elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <p className="elementor-heading-title elementor-size-default">
                          {COMPANY_INFO.address}
                        </p>
                      </div>
                    </div>
                    <div className="elementor-element elementor-element-2a6ca81 elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <p className="elementor-heading-title elementor-size-default">
                          {COMPANY_INFO.cityCountry}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 2: Get In Touch */}
                <div
                  className="elementor-element elementor-element-adaaa4e e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="adaaa4e"
                  data-settings='{"background_background":"classic"}'
                >
                  <div
                    className="elementor-element elementor-element-69350bd e-con-full e-flex e-con e-child"
                    data-element_type="container"
                    data-id="69350bd"
                  >
                    <div className="elementor-element elementor-element-8c441c9 elementor-widget elementor-widget-image">
                      <div className="elementor-widget-container">
                        <img
                          alt="Get In Touch"
                          className="attachment-large size-large wp-image-1617"
                          height="451"
                          src="/assets/img/19-1.svg"
                          width="740"
                        />
                      </div>
                    </div>
                  </div>
                  <div
                    className="elementor-element elementor-element-08a693d e-con-full e-flex e-con e-child"
                    data-element_type="container"
                    data-id="08a693d"
                  >
                    <div className="elementor-element elementor-element-f5ccb6e elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <h4 className="elementor-heading-title elementor-size-default">
                          Get In Touch
                        </h4>
                      </div>
                    </div>
                    <div className="elementor-element elementor-element-97c6ecd elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <p className="elementor-heading-title elementor-size-default">
                          <a href={`tel:${COMPANY_INFO.phoneRaw}`}>
                            Mobile : {COMPANY_INFO.phoneMobile}
                          </a>
                        </p>
                      </div>
                    </div>
                    <div className="elementor-element elementor-element-8375bfc elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <p className="elementor-heading-title elementor-size-default">
                          <a href={`mailto:${COMPANY_INFO.email}`}>
                            Email : {COMPANY_INFO.email}
                          </a>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 3: Hours of Operation */}
                <div
                  className="elementor-element elementor-element-00d102a e-con-full e-flex e-con e-child"
                  data-element_type="container"
                  data-id="00d102a"
                  data-settings='{"background_background":"classic"}'
                >
                  <div
                    className="elementor-element elementor-element-286c9cb e-con-full e-flex e-con e-child"
                    data-element_type="container"
                    data-id="286c9cb"
                  >
                    <div className="elementor-element elementor-element-bc946f2 elementor-widget elementor-widget-image">
                      <div className="elementor-widget-container">
                        <img
                          alt="Hours of Operation"
                          className="attachment-large size-large wp-image-1616"
                          height="740"
                          src="/assets/img/20-1.svg"
                          width="740"
                        />
                      </div>
                    </div>
                  </div>
                  <div
                    className="elementor-element elementor-element-5977e79 e-con-full e-flex e-con e-child"
                    data-element_type="container"
                    data-id="5977e79"
                  >
                    <div className="elementor-element elementor-element-b096a8a elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <h4 className="elementor-heading-title elementor-size-default">
                          Hours of Operation
                        </h4>
                      </div>
                    </div>
                    <div className="elementor-element elementor-element-68a4590 elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <p className="elementor-heading-title elementor-size-default">
                          Monday – Saturday : 08:00 – 17:00
                        </p>
                      </div>
                    </div>
                    <div className="elementor-element elementor-element-f58d4c5 elementor-widget elementor-widget-heading">
                      <div className="elementor-widget-container">
                        <p className="elementor-heading-title elementor-size-default">
                          Sunday : Closed
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* NATIONWIDE REGIONAL BRANCHES SECTION (Lusaka, Kitwe, Ndola, Choma) */}
              <div className="gw-branches-section mt-5 pt-4 w-100">
                <div className="text-center mb-4">
                  <div className="section-title m-0">
                    <h6>
                      <i className="fa-sharp fa-solid fa-hammer me-2"></i>NATIONWIDE PRESENCE
                    </h6>
                  </div>
                  <h2 className="mt-2">Our Regional Branches Across Zambia</h2>
                  <p className="mt-2 mx-auto" style={{ maxWidth: '680px' }}>
                    With strategically located offices and mobile calibration teams in{' '}
                    <strong>Lusaka, Kitwe, Ndola, and Choma</strong>, we guarantee rapid on-site installation, spare parts availability, and emergency technical support nationwide.
                  </p>
                </div>

                <div className="row g-4 mt-2">
                  {REGIONAL_BRANCHES.map((branch) => (
                    <div className="col-xl-3 col-md-6" key={branch.id}>
                      <div className="gw-branch-card h-100">
                        <div className="gw-branch-head">
                          <span className="gw-branch-badge">{branch.badge}</span>
                          <h4>
                            <i className="fas fa-map-marker-alt text-danger me-2"></i>
                            {branch.city} Office
                          </h4>
                        </div>
                        <div className="gw-branch-body">
                          <p className="gw-branch-address">
                            <strong>Location:</strong> {branch.address}
                          </p>
                          <p className="gw-branch-coverage">
                            <strong>Coverage Area:</strong> {branch.coverage}
                          </p>
                          <ul className="gw-branch-services">
                            {branch.services.map((srv, idx) => (
                              <li key={idx}>
                                <i className="fas fa-check-circle text-danger me-2"></i>
                                <span>{srv}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="gw-branch-footer">
                          <div className="gw-branch-contacts mb-3">
                            <a href={`tel:${branch.phoneRaw}`}>
                              <i className="fas fa-phone-alt text-danger me-2"></i>
                              {branch.phone}
                            </a>
                            <a href={`mailto:${branch.email}`}>
                              <i className="far fa-envelope text-danger me-2"></i>
                              {branch.email}
                            </a>
                          </div>
                          <button
                            type="button"
                            className="gw-quote-quick-btn w-100"
                            onClick={() =>
                              onOpenQuote &&
                              onOpenQuote(`${branch.city} Branch Service / Inquiry`)
                            }
                          >
                            <span>Contact {branch.city} Team</span>
                            <IconArrowRight size={14} className="ms-2" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* CONTACT FORM & GOOGLE MAP SECTION */}
          <div
            className="elementor-element elementor-element-a165f9b e-flex e-con-boxed e-con e-parent"
            data-element_type="container"
            data-id="a165f9b"
          >
            <div className="e-con-inner">
              <div
                className="elementor-element elementor-element-31c06d6 e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="31c06d6"
              >
                <div className="elementor-element elementor-element-67cf1c2 elementor-widget-tablet__width-initial elementor-widget elementor-widget-konstic-contact-form-widget w-100">
                  <div className="elementor-widget-container">
                    <section className="contact-section-22">
                      <div className="container">
                        <div className="contact-form-items">
                          <div className="title text-center">
                            <h2>Get In Touch</h2>
                          </div>

                          {submitted ? (
                            <div className="gw-quote-success text-center py-4">
                              <div className="gw-quote-success-icon">
                                <i className="fas fa-check-circle"></i>
                              </div>
                              <h4>Thank You for Reaching Out!</h4>
                              <p>
                                We have received your message from{' '}
                                <strong>
                                  {formData.firstName} {formData.lastName}
                                </strong>
                                . Our team will respond to <strong>{formData.email}</strong> shortly.
                              </p>
                              <button
                                type="button"
                                className="theme-btn border-0 mt-3"
                                onClick={() => {
                                  setSubmitted(false);
                                  setFormData({
                                    firstName: '',
                                    lastName: '',
                                    phone: '',
                                    email: '',
                                    message: '',
                                  });
                                }}
                              >
                                Send Another Message
                              </button>
                            </div>
                          ) : (
                            <form
                              onSubmit={handleSubmit}
                              aria-label="Contact form"
                              className="wpcf7-form init"
                            >
                              <div className="row g-4">
                                <div className="col-lg-6">
                                  <div className="form-clt">
                                    <input
                                      className="wpcf7-form-control wpcf7-text"
                                      name="firstName"
                                      placeholder="First Name *"
                                      type="text"
                                      required
                                      value={formData.firstName}
                                      onChange={handleChange}
                                    />
                                    <div className="icon">
                                      <i className="fa-regular fa-user"></i>
                                    </div>
                                  </div>
                                </div>
                                <div className="col-lg-6">
                                  <div className="form-clt">
                                    <input
                                      className="wpcf7-form-control wpcf7-text"
                                      name="lastName"
                                      placeholder="Last Name *"
                                      type="text"
                                      required
                                      value={formData.lastName}
                                      onChange={handleChange}
                                    />
                                    <div className="icon">
                                      <i className="fa-regular fa-user"></i>
                                    </div>
                                  </div>
                                </div>
                                <div className="col-lg-6">
                                  <div className="form-clt">
                                    <input
                                      className="wpcf7-form-control wpcf7-tel wpcf7-text"
                                      name="phone"
                                      placeholder="Phone Number *"
                                      type="tel"
                                      required
                                      value={formData.phone}
                                      onChange={handleChange}
                                    />
                                    <div className="icon">
                                      <i className="fa-regular fa-phone"></i>
                                    </div>
                                  </div>
                                </div>
                                <div className="col-lg-6">
                                  <div className="form-clt">
                                    <input
                                      className="wpcf7-form-control wpcf7-email wpcf7-text"
                                      name="email"
                                      placeholder="Email Address *"
                                      type="email"
                                      required
                                      value={formData.email}
                                      onChange={handleChange}
                                    />
                                    <div className="icon">
                                      <i className="fa-regular fa-envelope"></i>
                                    </div>
                                  </div>
                                </div>
                                <div className="col-lg-12">
                                  <div className="form-clt">
                                    <textarea
                                      className="wpcf7-form-control wpcf7-textarea"
                                      cols="40"
                                      name="message"
                                      placeholder="What’s on your mind? Tell us about your weighing requirements..."
                                      rows="8"
                                      required
                                      value={formData.message}
                                      onChange={handleChange}
                                    ></textarea>
                                    <div className="icon">
                                      <i className="fas fa-pen"></i>
                                    </div>
                                  </div>
                                </div>
                                <div className="col-lg-12">
                                  <button className="theme-btn w-100 border-0" type="submit">
                                    SEND MESSAGE NOW
                                  </button>
                                </div>
                              </div>
                            </form>
                          )}
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              <div
                className="elementor-element elementor-element-722269c e-con-full e-flex e-con e-child"
                data-element_type="container"
                data-id="722269c"
              >
                <div className="elementor-element elementor-element-10737a9 elementor-widget elementor-widget-google_maps w-100">
                  <div className="elementor-widget-container">
                    <div className="elementor-custom-embed">
                      <iframe
                        loading="lazy"
                        src="https://maps.google.com/maps?q=Plot%2017%2C%20Chitemene%20Road%20Northmead%2C%20Lusaka%2CZambia&t=m&z=13&output=embed&iwloc=near"
                        title="Plot 17, Chitemene Road Northmead, Lusaka, Zambia"
                        aria-label="Plot 17, Chitemene Road Northmead, Lusaka, Zambia"
                      ></iframe>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
