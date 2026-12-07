import React, { useState } from 'react';
import { formatZMW } from '../services/api';

const PALETTE = [
  { fill: '#f30f0f', soft: 'rgba(243, 15, 15, 0.14)' },
  { fill: '#2563eb', soft: 'rgba(37, 99, 235, 0.14)' },
  { fill: '#10b981', soft: 'rgba(16, 185, 129, 0.14)' },
  { fill: '#f59e0b', soft: 'rgba(245, 158, 11, 0.14)' },
  { fill: '#8b5cf6', soft: 'rgba(139, 92, 246, 0.14)' },
  { fill: '#06b6d4', soft: 'rgba(6, 182, 212, 0.14)' },
];

export default function CategoryPie3D({ data = [], totalOrders = 0 }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const items = Array.isArray(data) ? data.filter((d) => Number(d.value || 0) > 0) : [];

  if (items.length === 0) {
    return (
      <div className="gwe-donut-wrap text-center py-4">
        <div className="text-muted small">
          <i className="fas fa-chart-pie fa-2x mb-2 d-block opacity-50"></i>
          <strong>No paid category sales in selected period</strong>
          <div className="mt-1">Try expanding the date range filter above.</div>
        </div>
      </div>
    );
  }

  const total = items.reduce((sum, d) => sum + Number(d.value || 0), 0) || 1;
  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 72;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const slices = items.map((item, idx) => {
    const val = Number(item.value || 0);
    const share = val / total;
    const gap = items.length > 1 ? 4 : 0;
    const dashLen = Math.max(4, share * circumference - gap);
    const dashOffset = -(cumulative * circumference);
    cumulative += share;
    const color = PALETTE[idx % PALETTE.length];
    return {
      ...item,
      idx,
      value: val,
      share,
      pct: (share * 100).toFixed(1),
      dashLen,
      dashOffset,
      color,
    };
  });

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div className="gwe-donut-wrap">
      <div className="position-relative d-flex align-items-center justify-content-center" style={{ width: 200, height: 200 }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label="Revenue Share by Weighing Category"
          style={{ transform: 'rotate(-90deg)' }}
        >
          {/* Subtle background ring track */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth={strokeWidth}
          />
          {slices.map((sl) => {
            const isHov = hoveredIdx === sl.idx;
            return (
              <circle
                key={sl.idx}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={sl.color.fill}
                strokeWidth={isHov ? strokeWidth + 5 : strokeWidth}
                strokeDasharray={`${sl.dashLen} ${circumference}`}
                strokeDashoffset={sl.dashOffset}
                strokeLinecap={items.length === 1 ? 'butt' : 'round'}
                style={{
                  cursor: 'pointer',
                  transition: 'stroke-width 0.18s ease, opacity 0.18s ease',
                  opacity: hoveredIdx !== null && !isHov ? 0.5 : 1,
                }}
                onMouseEnter={() => setHoveredIdx(sl.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Crisp centered KPI readout */}
        <div
          className="position-absolute text-center"
          style={{ pointerEvents: 'none', maxWidth: 112 }}
        >
          {activeSlice ? (
            <>
              <div className="fw-bold" style={{ fontSize: 18, lineHeight: 1.1, color: activeSlice.color.fill }}>
                {activeSlice.pct}%
              </div>
              <div className="fw-semibold text-truncate mt-1" style={{ fontSize: 11.5 }}>
                {activeSlice.label}
              </div>
              <div className="text-muted" style={{ fontSize: 10.5 }}>
                {formatZMW(activeSlice.value)}
              </div>
            </>
          ) : (
            <>
              <div className="fw-bold" style={{ fontSize: 19, lineHeight: 1.15 }}>
                {totalOrders} {totalOrders === 1 ? 'Order' : 'Orders'}
              </div>
              <div className="fw-semibold text-danger mt-1" style={{ fontSize: 11 }}>
                Product Sales
              </div>
              <div className="text-muted mt-1" style={{ fontSize: 10.5 }}>
                {formatZMW(total)}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Sleek Category Legend Breakdown */}
      <div className="gwe-donut-legend mt-1">
        {slices.map((sl) => {
          const isHov = hoveredIdx === sl.idx;
          return (
            <div
              key={sl.idx}
              className="gwe-channel-row flex-column align-items-stretch gap-1"
              style={{
                cursor: 'pointer',
                border: isHov ? `1px solid ${sl.color.fill}` : '1px solid transparent',
                transition: 'border-color 0.18s ease, transform 0.15s ease',
                transform: isHov ? 'translateY(-1px)' : 'none',
              }}
              onMouseEnter={() => setHoveredIdx(sl.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div className="d-flex align-items-center justify-content-between">
                <div className="d-flex align-items-center gap-2">
                  <span
                    className="gwe-legend-swatch"
                    style={{ backgroundColor: sl.color.fill, marginRight: 0 }}
                  ></span>
                  <strong style={{ fontSize: 12.5 }}>{sl.label}</strong>
                </div>
                <div className="text-end">
                  <strong style={{ fontSize: 12.5 }}>{formatZMW(sl.value)}</strong>
                  <span className="text-muted ms-2" style={{ fontSize: 11 }}>
                    ({sl.pct}%)
                  </span>
                </div>
              </div>
              <div
                style={{
                  height: 4,
                  borderRadius: 999,
                  background: 'rgba(148, 163, 184, 0.18)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.max(3, Number(sl.pct))}%`,
                    height: '100%',
                    backgroundColor: sl.color.fill,
                    borderRadius: 999,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
