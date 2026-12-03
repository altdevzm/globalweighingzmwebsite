import React, { useState } from 'react';
import { COMPANY_INFO } from '../data/siteData';
import { IconArrowRight } from './Icons';

export default function ContactBlock({
  containerId = 'e7e094d',
  formColId = 'bcbfa43',
  infoColId = '4d85047',
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div
      className={`elementor-element elementor-element-${containerId} e-flex e-con-boxed e-con e-parent e-lazyloaded`}
      data-element_type="container"
      data-id={containerId}
      data-settings='{"background_background":"classic"}'
    >
      <div className="e-con-inner">
        <div
          className={`elementor-element elementor-element-${formColId} e-con-full e-flex e-con e-child`}
          data-element_type="container"
          data-id={formColId}
        >
          <div className="elementor-element elementor-element-3745aa7 elementor-widget elementor-widget-konstic-contact-form-widget">
            <div className="elementor-widget-container">
              <div className="contact-wrapper">
                <div className="contact-items">
                  <h3>Get in touch!</h3>
                  {submitted ? (
                    <div className="gw-inline-form-success">
                      <div className="gw-inline-form-success-icon">
                        <i className="fas fa-check-circle"></i>
                      </div>
                      <h4>Message Sent Successfully</h4>
                      <p>
                        Thank you, <strong>{form.name}</strong>. Our Lusaka engineering &amp; sales team has received your inquiry and will reply to{' '}
                        <strong>{form.email}</strong> shortly.
                      </p>
                      <button
                        type="button"
                        className="theme-btn mt-2 border-0"
                        onClick={() => {
                          setSubmitted(false);
                          setForm({ name: '', email: '', phone: '', subject: '', message: '' });
                        }}
                      >
                        Send Another Message
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="wpcf7-form init" aria-label="Contact form">
                      <div className="mt-4 mt-md-0">
                        <div className="row g-4">
                          <div className="col-lg-6 col-md-6">
                            <div className="form-clt">
                              <input
                                className="wpcf7-form-control wpcf7-text"
                                name="name"
                                placeholder="Full Name *"
                                type="text"
                                required
                                value={form.name}
                                onChange={handleChange}
                              />
                            </div>
                          </div>
                          <div className="col-lg-6 col-md-6">
                            <div className="form-clt">
                              <input
                                className="wpcf7-form-control wpcf7-email wpcf7-text"
                                name="email"
                                placeholder="Email Address *"
                                type="email"
                                required
                                value={form.email}
                                onChange={handleChange}
                              />
                            </div>
                          </div>
                          <div className="col-lg-6 col-md-6">
                            <div className="form-clt">
                              <input
                                className="wpcf7-form-control wpcf7-tel wpcf7-text"
                                name="phone"
                                placeholder="Phone Number *"
                                type="tel"
                                required
                                value={form.phone}
                                onChange={handleChange}
                              />
                            </div>
                          </div>
                          <div className="col-lg-6 col-md-6">
                            <div className="form-clt">
                              <input
                                className="wpcf7-form-control wpcf7-text"
                                name="subject"
                                placeholder="Subject / Equipment"
                                type="text"
                                value={form.subject}
                                onChange={handleChange}
                              />
                            </div>
                          </div>
                          <div className="col-lg-12">
                            <div className="form-clt">
                              <textarea
                                className="wpcf7-form-control wpcf7-textarea"
                                cols="40"
                                name="message"
                                placeholder="Write your message or required weighing specs..."
                                rows="6"
                                required
                                value={form.message}
                                onChange={handleChange}
                              ></textarea>
                            </div>
                          </div>
                          <div className="col-lg-7">
                            <button className="theme-btn border-0" type="submit">
                              <span>Send message</span> <IconArrowRight size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          className={`elementor-element elementor-element-${infoColId} e-con-full e-flex e-con e-child`}
          data-element_type="container"
          data-id={infoColId}
        >
          <div className="elementor-element elementor-element-7fe28f1 elementor-widget elementor-widget-konstic-heading-title-widget">
            <div className="elementor-widget-container">
              <div className="section-title m-0">
                <h6>
                  <i className="fa-sharp fa-solid fa-hammer me-2"></i>talk to us
                </h6>
              </div>
            </div>
          </div>
          <div className="elementor-element elementor-element-5e1a7f5 elementor-widget elementor-widget-heading">
            <div className="elementor-widget-container">
              <h2 className="elementor-heading-title elementor-size-default">
                Weighing Solutions You Can Trust
              </h2>
            </div>
          </div>
          <div className="elementor-element elementor-element-8fcdf93 elementor-widget elementor-widget-text-editor">
            <div className="elementor-widget-container">
              <p>
                Get expert advice and the perfect weighing solution for your business. Contact us today—we’re here to help!
              </p>
            </div>
          </div>
          <div className="elementor-element elementor-element-e645166 elementor-view-stacked elementor-position-left elementor-vertical-align-middle elementor-mobile-position-left elementor-shape-circle elementor-widget elementor-widget-icon-box">
            <div className="elementor-widget-container">
              <div className="elementor-icon-box-wrapper">
                <div className="elementor-icon-box-icon">
                  <a
                    aria-label="Call Emergency"
                    className="elementor-icon"
                    href={`tel:${COMPANY_INFO.phoneRaw}`}
                  >
                    <svg
                      aria-hidden="true"
                      className="e-font-icon-svg e-fas-phone-alt"
                      viewBox="0 0 512 512"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M497.39 361.8l-112-48a24 24 0 0 0-28 6.9l-49.6 60.6A370.66 370.66 0 0 1 130.6 204.11l60.6-49.6a23.94 23.94 0 0 0 6.9-28l-48-112A24.16 24.16 0 0 0 122.6.61l-104 24A24 24 0 0 0 0 48c0 256.5 207.9 464 464 464a24 24 0 0 0 23.4-18.6l24-104a24.29 24.29 0 0 0-14.01-27.6z"></path>
                    </svg>
                  </a>
                </div>
                <div className="elementor-icon-box-content">
                  <h3 className="elementor-icon-box-title">
                    <a href={`tel:${COMPANY_INFO.phoneRaw}`}>call emergency</a>
                  </h3>
                  <p className="elementor-icon-box-description">{COMPANY_INFO.phoneMobile}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
