import React from 'react';

// Simple SVG line chart without external deps
export function BandwidthChart ({ history }) {
  const max = history.length ? Math.max(...history.map(p => p.totalBandwidthKbps)) : 0;
  const safeMax = max || 1;

  const points = history.map((p, idx) => {
    const x = (idx / Math.max(history.length - 1, 1)) * 100;
    const y = 100 - (p.totalBandwidthKbps / safeMax) * 100;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>Bandwidth Usage</h2>
          <p className="muted">Total bandwidth of the active network.</p>
        </div>
      </div>
      <div className="chart-wrapper">
        {history.length === 0 ? (
          <div className="muted center">Waiting for data...</div>
        ) : (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="chart">
            <defs>
              <linearGradient id="bandwidthGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4ade80" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#22c55e" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <polyline
              fill="none"
              stroke="#4ade80"
              strokeWidth="0.8"
              points={points}
            />
            <polygon
              fill="url(#bandwidthGradient)"
              opacity="0.6"
              points={`0,100 ${points} 100,100`}
            />
          </svg>
        )}
      </div>
      <div className="chart-footer">
        <span className="muted">Max (window): {Math.round(max)} kbps</span>
      </div>
    </div>
  );
}

