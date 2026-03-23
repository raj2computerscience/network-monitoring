import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { Logo } from '../components/Logo.jsx';
import { LoginForm } from '../components/LoginForm.jsx';
import { DeviceTable } from '../components/DeviceTable.jsx';
import { BandwidthChart } from '../components/BandwidthChart.jsx';

const API_BASE = import.meta.env.VITE_API_BASE || `http://${window.location.hostname}:4000/api`;
const WS_BASE = import.meta.env.VITE_WS_BASE || `http://${window.location.hostname}:4000`;

export function App () {
  const [token, setToken] = useState(() => localStorage.getItem('axim_token'));
  const [devices, setDevices] = useState([]);
  const [networkInfo, setNetworkInfo] = useState(null);
  const [lastScanAt, setLastScanAt] = useState(null);
  const [totalBandwidthKbps, setTotalBandwidthKbps] = useState(0);
  const [history, setHistory] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!token) return;

    const socket = io(WS_BASE, {
      auth: { token }
    });

    socket.on('devices:update', (snapshot) => {
      setDevices(snapshot.devices || []);
      setNetworkInfo(snapshot.network || null);
      setLastScanAt(snapshot.lastScanAt || null);
      setTotalBandwidthKbps(snapshot.totalBandwidthKbps || 0);
      setHistory(prev => {
        const next = [...prev, {
          ts: snapshot.lastScanAt || Date.now(),
          totalBandwidthKbps: snapshot.totalBandwidthKbps || 0
        }];
        // keep last 60 points (~10 minutes if every 10s)
        return next.slice(-60);
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [token]);

  const handleLogout = () => {
    localStorage.removeItem('axim_token');
    setToken(null);
  };

  const handleRescan = async () => {
    if (!token) return;
    setScanning(true);
    try {
      const res = await axios.post(
        `${API_BASE}/devices/rescan`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const snapshot = res.data;
      setDevices(snapshot.devices || []);
      setNetworkInfo(snapshot.network || null);
      setLastScanAt(snapshot.lastScanAt || null);
      setTotalBandwidthKbps(snapshot.totalBandwidthKbps || 0);
    } finally {
      setScanning(false);
    }
  };

  const summary = useMemo(() => {
    const totalDevices = devices.length;
    const online = devices.filter(d => d.status === 'online').length;
    const offline = totalDevices - online;
    return { totalDevices, online, offline };
  }, [devices]);

  if (!token) {
    return (
      <div className="app app-auth">
        <header className="app-header">
          <div style={{ flex: 1 }}></div>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
            <Logo />
          </div>
          <div style={{ flex: 1 }}></div>
        </header>
        <main className="app-main center">
          <LoginForm onAuthenticated={setToken} />
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
          <input
            type="text"
            className="form-control"
            placeholder="Search devices..."
            style={{ maxWidth: '260px', padding: '0.5rem 0.8rem', fontSize: '0.9rem' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <Logo />
        </div>
        <div className="header-right" style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
          <div className="badge">
            {networkInfo?.cidr || 'No active network detected'}
          </div>
          <button className="btn btn-ghost" onClick={handleLogout}>Logout</button>
        </div>
      </header>
      <main className="app-main">
        <section className="grid grid-2">
          <div className="card stat-card">
            <span className="stat-label">Total Devices</span>
            <span className="stat-value">{summary.totalDevices}</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">Active Online</span>
            <span className="stat-value text-green">{summary.online}</span>
          </div>
        </section>
        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1.5rem' }}>
          <DeviceTable
            devices={[...devices]
              .filter(d => {
                if (!searchTerm) return true;
                const lower = searchTerm.toLowerCase();
                return (d.hostname && d.hostname.toLowerCase().includes(lower)) ||
                       (d.ip && d.ip.includes(lower)) ||
                       (d.mac && d.mac.toLowerCase().includes(lower));
              })
              .sort((a, b) => (b.bandwidthKbps || 0) - (a.bandwidthKbps || 0))}
            lastScanAt={lastScanAt}
            scanning={scanning}
            onRescan={handleRescan}
          />
        </section>
      </main>
    </div>
  );
}

