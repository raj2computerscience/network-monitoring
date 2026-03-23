import React from 'react';

export function Logo () {
  return (
    <div className="logo">
      <div className="logo-mark">
        <span className="logo-a">A</span>
        <span className="logo-node logo-node-top" />
        <span className="logo-node logo-node-left" />
        <span className="logo-node logo-node-right" />
        <span className="logo-link logo-link-top" />
        <span className="logo-link logo-link-left" />
        <span className="logo-link logo-link-right" />
      </div>
      <div className="logo-text">
        <span className="logo-title">Axim Networks</span>
        <span className="logo-subtitle">Network Monitoring Dashboard</span>
      </div>
    </div>
  );
}

