import React from 'react';

export function DeviceTable ({ devices, lastScanAt, onRescan, scanning }) {
  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2>Connected Devices</h2>
          <p className="muted">Live view of network clients and bandwidth.</p>
        </div>
        <div className="card-actions">
          <span className="last-scan">
            Updated: {lastScanAt ? new Date(lastScanAt).toLocaleTimeString() : 'N/A'}
          </span>
          <button className="btn btn-primary" onClick={onRescan} disabled={scanning}>
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" height="16" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>
            {scanning ? 'Scanning...' : 'Rescan'}
          </button>
        </div>
      </div>
      <div className="table-wrapper">
        <table className="table">
          <thead>
            <tr>
              <th>Device Name</th>
              <th>IP Address</th>
              <th>MAC Address</th>
              <th>Status</th>
              <th>Bandwidth</th>
              <th>4H Usage</th>
            </tr>
          </thead>
          <tbody>
            {devices.length === 0 && (
              <tr>
                <td colSpan="6" className="muted center" style={{padding: '3rem 1rem'}}>
                  No devices detected. Ensure you are on a local network.
                </td>
              </tr>
            )}
            {devices.map((d) => (
              <tr key={d.ip}>
                <td style={{fontWeight: 500, color: 'var(--text-primary)'}}>{d.hostname || 'Unknown Device'}</td>
                <td style={{fontFamily: 'monospace', color: 'var(--accent-blue)'}}>{d.ip}</td>
                <td className="muted" style={{fontFamily: 'monospace'}}>{d.mac || 'N/A'}</td>
                <td>
                  <span className={`status-pill ${d.status === 'online' ? 'online' : 'offline'}`}>
                    {d.status}
                  </span>
                </td>
                <td style={{fontWeight: 600}}>
                  {Math.round(d.bandwidthKbps || 0)} <span className="muted" style={{fontSize: '0.8rem', fontWeight: 400}}>kbps</span>
                </td>
                <td style={{fontWeight: 600, color: 'var(--accent-green)'}}>
                  {formatBytes(d.totalBytes || 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

