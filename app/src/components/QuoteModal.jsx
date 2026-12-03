import React, { useState, useEffect } from 'react';
import { COMPANY_INFO, PRODUCT_CATEGORIES } from '../data/siteData';
import { IconArrowRight, IconClose } from './Icons';
import { apiRequest } from '../services/api';
import { useActionFeedback } from '../context/ActionFeedbackContext';

export default function QuoteModal({ isOpen, onClose, initialSubject = '' }) {
  const { notifyAction } = useActionFeedback();
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    category: initialSubject || 'Weighbridges',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (initialSubject) {
      setFormData((prev) => ({ ...prev, category: initialSubject }));
    }
  }, [initialSubject]);

  useEffect(() => {
    if (!isOpen) {
      setSubmitted(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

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
          type: 'quote',
          name: formData.name,
          company: formData.company,
          email: formData.email,
          phone: formData.phone,
          subject: formData.category,
          message: formData.message,
        }),
      });
    } catch {
      // Fall back gracefully so user can still reach WhatsApp
    }
    setSubmitted(true);
    notifyAction({
      title: 'Quote Inquiry Submitted',
      message: `Your quote request for ${formData.category} has been submitted to our engineering team.`,
      category: 'submitted',
    });
  };

  return (
    <div
      className="gw-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-modal-title"
    >
      <div className="gw-modal-card">
        <button
          type="button"
          className="gw-modal-close"
          onClick={onClose}
          aria-label="Close quote modal"
        >
          <IconClose size={18} />
        </button>

        <div className="gw-modal-header">
          <span className="gw-modal-badge">
            <i className="fa-sharp fa-solid fa-hammer me-2"></i>
            Fast Response Guarantee
          </span>
          <h3 id="quote-modal-title">Request a Custom Weighing Quote</h3>
          <p>
            Tell us about your project or equipment requirements and our engineering team in Lusaka will respond with tailored specifications and pricing.
          </p>
        </div>

        {submitted ? (
          <div className="gw-quote-success">
            <div className="gw-quote-success-icon">
              <i className="fas fa-check-circle"></i>
            </div>
            <h4>Quote Request Received!</h4>
            <p>
              Thank you, <strong>{formData.name}</strong>. Our technical sales specialists have received your inquiry regarding{' '}
              <strong>{formData.category}</strong> and will contact you shortly at{' '}
              <strong>{formData.phone || formData.email}</strong>.
            </p>
            <div className="gw-quote-success-actions">
              <a
                href={`https://wa.me/${COMPANY_INFO.whatsappNumber}?text=${encodeURIComponent(
                  `Hello Global Weighing Equipments Ltd, I just requested a quote for ${formData.category}. Name: ${formData.name}, Company: ${formData.company || 'N/A'}.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="theme-btn"
              >
                <span>Chat via WhatsApp Now</span> <i className="fab fa-whatsapp ms-1"></i>
              </a>
              <button type="button" className="gw-btn-outline" onClick={onClose}>
                Close Window
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="gw-modal-form">
            <div className="row g-3">
              <div className="col-md-6">
                <label className="gw-label" htmlFor="quote-name">
                  Full Name *
                </label>
                <input
                  id="quote-name"
                  type="text"
                  name="name"
                  required
                  placeholder="e.g. Chanda Mwale"
                  value={formData.name}
                  onChange={handleChange}
                  className="gw-input"
                />
              </div>
              <div className="col-md-6">
                <label className="gw-label" htmlFor="quote-company">
                  Company / Organization
                </label>
                <input
                  id="quote-company"
                  type="text"
                  name="company"
                  placeholder="e.g. Copperbelt Logistics Ltd"
                  value={formData.company}
                  onChange={handleChange}
                  className="gw-input"
                />
              </div>
              <div className="col-md-6">
                <label className="gw-label" htmlFor="quote-email">
                  Email Address *
                </label>
                <input
                  id="quote-email"
                  type="email"
                  name="email"
                  required
                  placeholder="name@company.co.zm"
                  value={formData.email}
                  onChange={handleChange}
                  className="gw-input"
                />
              </div>
              <div className="col-md-6">
                <label className="gw-label" htmlFor="quote-phone">
                  Phone / WhatsApp Number *
                </label>
                <input
                  id="quote-phone"
                  type="tel"
                  name="phone"
                  required
                  placeholder="+260 97..."
                  value={formData.phone}
                  onChange={handleChange}
                  className="gw-input"
                />
              </div>
              <div className="col-12">
                <label className="gw-label" htmlFor="quote-category">
                  Solution / Equipment Needed *
                </label>
                <select
                  id="quote-category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="gw-input"
                >
                  {PRODUCT_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                    <option key={cat.id} value={cat.label}>
                      {cat.label}
                    </option>
                  ))}
                  <option value="20-Ton Certified Calibration Service">
                    20-Ton Certified Calibration Service
                  </option>
                  <option value="Turnkey Weighbridge & Civil Works">
                    Turnkey Weighbridge & Civil Works
                  </option>
                  <option value="Repairs, Spare Parts & Maintenance">
                    Repairs, Spare Parts & Maintenance
                  </option>
                </select>
              </div>
              <div className="col-12">
                <label className="gw-label" htmlFor="quote-message">
                  Project Details / Required Capacity
                </label>
                <textarea
                  id="quote-message"
                  name="message"
                  rows="3"
                  placeholder="Specify capacity (e.g., 80-ton weighbridge, 30kg retail scale), location, or service required..."
                  value={formData.message}
                  onChange={handleChange}
                  className="gw-input"
                ></textarea>
              </div>
              <div className="col-12 mt-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div className="gw-modal-direct-call">
                  <span>Need urgent assistance?</span>
                  <a href={`tel:${COMPANY_INFO.phoneRaw}`}>
                    <i className="fas fa-phone-alt me-1"></i> {COMPANY_INFO.phoneMobile}
                  </a>
                </div>
                <button type="submit" className="theme-btn border-0">
                  <span>Submit Quote Request</span>
                  <IconArrowRight size={16} />
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
