import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { IconClose, IconArrowRight } from './Icons';
import { COMPANY_INFO } from '../data/siteData';

const TOUR_HIGHLIGHTS = [
  {
    id: 'tour-1',
    step: '01 / Turnkey Weighbridges',
    title: 'Heavy-Duty Pit & Surface Weighbridge Engineering',
    image: '/assets/img/project1.jpg',
    description:
      'From civil excavation and reinforced concrete foundations to 30T–120T modular steel deck erection, digital load cell wiring, and automated dispatch software across Zambia.',
    stats: '30T – 120T Capacity | 9m – 24m Decks',
  },
  {
    id: 'tour-2',
    step: '02 / 20-Ton Certified Calibration',
    title: 'ZABS Legal-for-Trade Verification & Mass Calibration',
    image: '/assets/img/project5.jpg',
    description:
      'We operate our own fleet of 20-ton OIML certified cast-iron test weights, delivering traceable on-site calibration and statutory compliance certificates nationwide.',
    stats: '20,000 kg Certified Test Weights | ISO & ZABS Compliant',
  },
  {
    id: 'tour-3',
    step: '03 / Industrial, Retail & Agric Systems',
    title: 'Complete Weighing Ecosystem for Every Sector',
    image: '/assets/img/group-images-1.png',
    description:
      'Supplying and servicing stainless floor scales, supermarket POS scanner-scales, livestock cattle crushes, and mining slurry flow meters from our Lusaka, Kitwe, Ndola, and Choma offices.',
    stats: '4 Nationwide Branches | 10+ Years Experience',
  },
];

export default function VideoModal({ isOpen, onClose, onOpenQuote }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      setActiveSlide(0);
      return;
    }
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % TOUR_HIGHLIGHTS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isOpen, isPlaying]);

  if (!isOpen) return null;

  const slide = TOUR_HIGHLIGHTS[activeSlide];

  return (
    <div
      className="gw-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
    >
      <div className="gw-modal-card gw-video-modal-card">
        <button
          type="button"
          className="gw-modal-close"
          onClick={onClose}
          aria-label="Close company overview"
        >
          <IconClose size={18} />
        </button>

        <div className="gw-video-header mb-3">
          <span className="gw-modal-badge">
            <i className="fas fa-play-circle me-2"></i>
            Interactive Company &amp; Operations Showcase
          </span>
          <h3 id="video-modal-title" className="mt-2">
            {COMPANY_INFO.name} — Inside Our Operations
          </h3>
        </div>

        {/* Interactive Visual Player Stage */}
        <div className="gw-video-stage">
          <img src={slide.image} alt={slide.title} className="gw-video-stage-img" />
          <div className="gw-video-stage-overlay">
            <div className="gw-video-stage-top">
              <span className="gw-video-step-pill">{slide.step}</span>
              <button
                type="button"
                className="gw-video-playpause"
                onClick={() => setIsPlaying((p) => !p)}
              >
                <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'} me-1`}></i>
                {isPlaying ? 'Auto-Playing' : 'Paused'}
              </button>
            </div>
            <div className="gw-video-stage-bottom">
              <span className="gw-video-stats-tag">{slide.stats}</span>
              <h4>{slide.title}</h4>
              <p>{slide.description}</p>
            </div>
          </div>
        </div>

        {/* Chapter Selector Tabs */}
        <div className="gw-video-chapters mt-3">
          {TOUR_HIGHLIGHTS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`gw-video-chapter-btn ${idx === activeSlide ? 'is-active' : ''}`}
              onClick={() => {
                setActiveSlide(idx);
                setIsPlaying(false);
              }}
            >
              <span className="gw-chapter-num">0{idx + 1}</span>
              <span className="gw-chapter-title">{item.title}</span>
            </button>
          ))}
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-4 pt-3 border-top">
          <div className="gw-modal-direct-call">
            <span>Want an on-site demonstration or consultation?</span>
            <strong>Lusaka • Kitwe • Ndola • Choma</strong>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link to="/products" className="gw-btn-outline" onClick={onClose}>
              Browse All Equipment
            </Link>
            <button
              type="button"
              className="theme-btn border-0"
              onClick={() => {
                onClose();
                if (onOpenQuote) onOpenQuote('Site Consultation & Equipment Demo');
              }}
            >
              <span>Schedule Consultation</span>
              <IconArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
