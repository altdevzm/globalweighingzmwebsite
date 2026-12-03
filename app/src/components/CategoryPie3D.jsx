import React, { useState } from 'react';
import { formatZMW } from '../services/api';

const PALETTE = [
  { top: '#f30f0f', side: '#a30808', inner: '#7f0606' }, // Signature Brand Red
  { top: '#1e2430', side: '#0d1017', inner: '#080a0f' }, // Brand Charcoal
  { top: '#16a34a', side: '#0f6e32', inner: '#0a4f23' }, // Emerald
  { top: '#d97706', side: '#9a5204', inner: '#733d03' }, // Amber
  { top: '#2563eb', side: '#1a45a8', inner: '#12327a' }, // Cobalt
  { top: '#7c3aed', side: '#5424a8', inner: '#3d197d' }, // Violet
];

function pt(cx, cy, rx, ry, angle) {
  return {
    x: cx + rx * Math.cos(angle),
    y: cy + ry * Math.sin(angle),
  };
}

function buildTopSlicePath(cx, cy, rx, ry, irx, iry, startA, endA) {
  const o1 = pt(cx, cy, rx, ry, startA);
  const o2 = pt(cx, cy, rx, ry, endA);
  const i1 = pt(cx, cy, irx, iry, startA);
  const i2 = pt(cx, cy, irx, iry, endA);
  const large = endA - startA > Math.PI ? 1 : 0;
  return [
    `M ${o1.x.toFixed(2)} ${o1.y.toFixed(2)}`,
    `A ${rx} ${ry} 0 ${large} 1 ${o2.x.toFixed(2)} ${o2.y.toFixed(2)}`,
    `L ${i2.x.toFixed(2)} ${i2.y.toFixed(2)}`,
    `A ${irx} ${iry} 0 ${large} 0 ${i1.x.toFixed(2)} ${i1.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function buildOuterWallPath(cx, cy, rx, ry, depth, startA, endA) {
  // Only the front-facing arc (0..PI) is visible on the outer cylinder wall
  const s = Math.max(0, startA);
  const e = Math.min(Math.PI, endA);
  if (e <= s + 0.001) return null;
  const p1 = pt(cx, cy, rx, ry, s);
  const p2 = pt(cx, cy, rx, ry, e);
  const large = e - s > Math.PI ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rx} ${ry} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p2.x.toFixed(2)} ${(p2.y + depth).toFixed(2)}`,
    `A ${rx} ${ry} 0 ${large} 0 ${p1.x.toFixed(2)} ${(p1.y + depth).toFixed(2)}`,
    'Z',
  ].join(' ');
}

function buildInnerWallPath(cx, cy, irx, iry, depth, startA, endA) {
  // Only the back-facing arc (PI..2PI) is visible inside the donut hole
  const s = Math.max(Math.PI, startA);
  const e = Math.min(Math.PI * 2, endA);
  if (e <= s + 0.001) return null;
  const p1 = pt(cx, cy, irx, iry, s);
  const p2 = pt(cx, cy, irx, iry, e);
  const large = e - s > Math.PI ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${irx} ${iry} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p2.x.toFixed(2)} ${(p2.y + depth).toFixed(2)}`,
    `A ${irx} ${iry} 0 ${large} 0 ${p1.x.toFixed(2)} ${(p1.y + depth).toFixed(2)}`,
    'Z',
  ].join(' ');
}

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
  const cx = 145;
  const cy = 90;
  const rx = 112;
  const ry = 60;
  const irx = 56;
  const iry = 30;
  const depth = 22;

  // Compute slice angles starting at -15deg so the dominant slice wraps across the front 3D lip nicely
  let cursor = -0.25;
  const slices = items.map((item, idx) => {
    const val = Number(item.value || 0);
    const share = val / total;
    const sweep = Math.max(0.08, share * Math.PI * 2);
    const startA = cursor;
    const endA = cursor + sweep;
    cursor = endA;
    const midA = (startA + endA) / 2;
    const color = PALETTE[idx % PALETTE.length];
    return {
      ...item,
      idx,
      share,
      pct: (share * 100).toFixed(1),
      startA,
      endA,
      midA,
      color,
    };
  });

  // Helper to clip a slice against [0, 2PI] for 3D wall rendering
  const normalizeSegments = (startA, endA) => {
    const segs = [];
    const norm = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const s = norm(startA);
    const len = Math.min(Math.PI * 2 - 0.001, endA - startA);
    if (s + len <= Math.PI * 2) {
      segs.push([s, s + len]);
    } else {
      segs.push([s, Math.PI * 2]);
      segs.push([0, s + len - Math.PI * 2]);
    }
    return segs;
  };

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div className="gwe-donut-wrap">
      <svg
        viewBox="0 0 290 192"
        className="w-100"
        style={{ maxWidth: '300px', height: 'auto', overflow: 'visible' }}
        role="img"
        aria-label="3D Sales by Weighing Category Chart"
      >
        <defs>
          <radialGradient id="gwePieFloorShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0f172a" stopOpacity="0.22" />
            <stop offset="70%" stopColor="#0f172a" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gweTopSpecular" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        {/* Soft ambient ground contact ellipse beneath the 3D chart */}
        <ellipse cx={cx} cy={cy + depth + 14} rx={rx + 8} ry={ry * 0.72} fill="url(#gwePieFloorShadow)" />

        {/* Layer 1: Inner Back Donut Hole 3D Walls */}
        {slices.map((sl) => {
          const isHov = hoveredIdx === sl.idx;
          const dx = isHov ? Math.cos(sl.midA) * 6 : 0;
          const dy = isHov ? Math.sin(sl.midA) * 4 - 4 : 0;
          return (
            <g
              key={`inner-${sl.idx}`}
              transform={`translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`}
              style={{ transition: 'transform 0.18s ease' }}
            >
              {normalizeSegments(sl.startA, sl.endA).map(([s, e], segI) => {
                const d = buildInnerWallPath(cx, cy, irx, iry, depth, s, e);
                return d ? <path key={segI} d={d} fill={sl.color.inner} /> : null;
              })}
            </g>
          );
        })}

        {/* Layer 2: Outer Front 3D Extruded Cylinder Walls */}
        {slices.map((sl) => {
          const isHov = hoveredIdx === sl.idx;
          const dx = isHov ? Math.cos(sl.midA) * 6 : 0;
          const dy = isHov ? Math.sin(sl.midA) * 4 - 4 : 0;
          return (
            <g
              key={`outer-${sl.idx}`}
              transform={`translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`}
              style={{ transition: 'transform 0.18s ease', cursor: 'pointer' }}
              onMouseEnter={() => setHoveredIdx(sl.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {normalizeSegments(sl.startA, sl.endA).map(([s, e], segI) => {
                const d = buildOuterWallPath(cx, cy, rx, ry, depth, s, e);
                return d ? <path key={segI} d={d} fill={sl.color.side} /> : null;
              })}
            </g>
          );
        })}

        {/* Layer 3: Crisp Top Bevelled 3D Faces */}
        {slices.map((sl) => {
          const isHov = hoveredIdx === sl.idx;
          const dx = isHov ? Math.cos(sl.midA) * 6 : 0;
          const dy = isHov ? Math.sin(sl.midA) * 4 - 4 : 0;
          const topD = buildTopSlicePath(cx, cy, rx, ry, irx, iry, sl.startA, sl.endA);
          return (
            <g
              key={`top-${sl.idx}`}
              transform={`translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`}
              style={{ transition: 'transform 0.18s ease', cursor: 'pointer' }}
              onMouseEnter={() => setHoveredIdx(sl.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <path
                d={topD}
                fill={sl.color.top}
                stroke="var(--gwe-surface)"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d={topD} fill="url(#gweTopSpecular)" pointerEvents="none" />
            </g>
          );
        })}

        {/* Clean Center Metric Readout inside the open 3D Donut Hole */}
        <g pointerEvents="none">
          <text
            x={cx}
            y={cy + 1}
            textAnchor="middle"
            fill="var(--gwe-text)"
            fontSize="15"
            fontWeight="800"
          >
            {activeSlice ? `${activeSlice.pct}%` : `${totalOrders} Orders`}
          </text>
          <text
            x={cx}
            y={cy + 16}
            textAnchor="middle"
            fill={activeSlice ? activeSlice.color.top : '#f30f0f'}
            fontSize="10"
            fontWeight="700"
          >
            {activeSlice
              ? activeSlice.name.length > 16
                ? `${activeSlice.name.slice(0, 15)}…`
                : activeSlice.name
              : 'Product Sales'}
          </text>
        </g>
      </svg>

      {/* Interactive Synchronized Category Legend */}
      <div className="gwe-category-breakdown-list">
        {slices.map((sl) => {
          const isHov = hoveredIdx === sl.idx;
          return (
            <div
              key={sl.name}
              className="gwe-channel-row"
              style={{
                cursor: 'pointer',
                outline: isHov ? `1.5px solid ${sl.color.top}` : 'none',
              }}
              onMouseEnter={() => setHoveredIdx(sl.idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div>
                <strong>
                  <span
                    className="gwe-legend-dot"
                    style={{ backgroundColor: sl.color.top }}
                  ></span>
                  {sl.name}
                </strong>
                <small className="d-block text-muted ms-3">
                  {sl.pct}% of recognized category revenue
                </small>
              </div>
              <strong className="gwe-tabular">{formatZMW(sl.value)}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}
