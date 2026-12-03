import React, { useEffect } from 'react';
import { IconClose, IconArrowLeft, IconArrowRight } from './Icons';

export default function LightboxModal({
  isOpen,
  items = [],
  currentIndex = 0,
  onClose,
  onPrev,
  onNext,
  onSelectIndex,
  onOpenQuote,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, onPrev, onNext]);

  if (!isOpen || !items.length) return null;

  const current = items[currentIndex] || items[0];

  return (
    <div
      className="gw-modal-backdrop gw-lightbox-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={current.title || 'Project & Equipment Gallery'}
    >
      <div className="gw-lightbox-container">
        <button
          type="button"
          className="gw-lightbox-close"
          onClick={onClose}
          aria-label="Close gallery"
        >
          <IconClose size={20} />
        </button>

        <div className="gw-lightbox-main">
          {items.length > 1 && (
            <button
              type="button"
              className="gw-lightbox-nav gw-lightbox-prev"
              onClick={onPrev}
              aria-label="Previous image"
            >
              <IconArrowLeft size={20} />
            </button>
          )}

          <div className="gw-lightbox-stage">
            <div className="gw-lightbox-image-wrap">
              <img src={current.image} alt={current.title} />
            </div>

            <div className="gw-lightbox-info">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <span className="gw-modal-badge">
                  <i className="fa-sharp fa-solid fa-hammer me-2"></i>
                  {current.category || 'Project Showcase'}
                </span>
                <span className="gw-lightbox-counter">
                  {currentIndex + 1} / {items.length}
                </span>
              </div>
              <h4>{current.title}</h4>
              {current.location && (
                <p className="gw-lightbox-meta">
                  <i className="fas fa-map-marker-alt text-danger me-2"></i>
                  <strong>Location:</strong> {current.location}
                  {current.capacityInstalled && (
                    <span className="ms-3">
                      <i className="fas fa-weight-hanging text-danger me-1"></i>
                      <strong>Capacity:</strong> {current.capacityInstalled}
                    </span>
                  )}
                </p>
              )}
              {(current.summary || current.caption) && (
                <p className="gw-lightbox-desc">{current.summary || current.caption}</p>
              )}

              {onOpenQuote && (
                <div className="mt-3">
                  <button
                    type="button"
                    className="theme-btn border-0"
                    onClick={() => {
                      const title = current.title;
                      onClose();
                      onOpenQuote(title);
                    }}
                  >
                    <span>Inquire About Similar Project</span>
                    <IconArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {items.length > 1 && (
            <button
              type="button"
              className="gw-lightbox-nav gw-lightbox-next"
              onClick={onNext}
              aria-label="Next image"
            >
              <IconArrowRight size={20} />
            </button>
          )}
        </div>

        {items.length > 1 && onSelectIndex && (
          <div className="gw-lightbox-thumbs">
            {items.map((item, idx) => (
              <button
                key={item.id || idx}
                type="button"
                className={`gw-lightbox-thumb ${idx === currentIndex ? 'is-active' : ''}`}
                onClick={() => onSelectIndex(idx)}
                aria-label={`View ${item.title}`}
              >
                <img src={item.image} alt={item.title} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
