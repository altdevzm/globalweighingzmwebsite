import React from 'react';
import { Link } from 'react-router-dom';

export default function Breadcrumb({ title, currentLabel }) {
  return (
    <div
      className="breadcrumb-wrapper bg-cover navbar-"
      style={{ backgroundImage: 'url(/assets/img/weighing-equipment-3-slider-1500w.jpg)' }}
    >
      <div className="container">
        <div className="breadcrumb-wrapper-items">
          <div className="page-heading">
            <div className="breadcrumb-sub-title">
              <h1 className="wow fadeInUp">{title}</h1>
            </div>
            <ul className="page-list">
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <span>{currentLabel || title}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
