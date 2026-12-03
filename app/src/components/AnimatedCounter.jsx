import React, { useState, useEffect, useRef } from 'react';

export default function AnimatedCounter({ to = 10, from = 0, duration = 1800, suffix = '+' }) {
  const [value, setValue] = useState(from);
  const ref = useRef(null);
  const animatedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const runAnimation = () => {
      if (animatedRef.current) return;
      animatedRef.current = true;
      let start = null;

      const step = (now) => {
        if (!start) start = now;
        const progress = Math.min((now - start) / duration, 1);
        const current = Math.round(from + (to - from) * progress);
        setValue(current);
        if (progress < 1) {
          requestAnimationFrame(step);
        }
      };

      requestAnimationFrame(step);
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              runAnimation();
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.35 }
      );
      observer.observe(el);
      return () => observer.disconnect();
    } else {
      runAnimation();
    }
  }, [to, from, duration]);

  return (
    <div className="elementor-counter" ref={ref}>
      <div className="elementor-counter-title">Years experiences</div>
      <div className="elementor-counter-number-wrapper">
        <span className="elementor-counter-number-prefix"></span>
        <span className="elementor-counter-number">{value}</span>
        <span className="elementor-counter-number-suffix">{suffix}</span>
      </div>
    </div>
  );
}
