## Axim Networks

Axim Networks is a lightweight internal network monitoring dashboard that discovers devices on the currently active network and visualises per-device bandwidth usage in real time.

### Project Structure

- **backend**: Node.js + Express API and WebSocket server
  - `src/server.js`: Express app, Socket.io, and bootstrapping.
  - `src/routes/auth.js`: Admin login endpoint with JWT issuance.
  - `src/routes/devices.js`: Device list and manual rescan.
  - `src/middleware/auth.js`: JWT verification middleware.
  - `src/middleware/localOnly.js`: Restricts access to local/private IPs.
  - `src/services/networkScanner.js`: Active network detection, nmap scans, optional iftop bandwidth estimation.
  - `src/services/deviceTracker.js`: Periodic device discovery and bandwidth aggregation.
- **frontend**: React (Vite) single-page admin dashboard
  - `src/pages/App.jsx`: Main layout, authentication, data binding.
  - `src/components/Logo.jsx`: Axim Networks brand logo.
  - `src/components/LoginForm.jsx`: Admin login form.
  - `src/components/DeviceTable.jsx`: Device list (table view).
  - `src/components/BandwidthChart.jsx`: SVG line chart of total bandwidth.
  - `src/styles.css`: Dark, responsive admin UI styling.

### Backend Setup

Requirements:

- Node.js 18+
- Linux host (recommended) with:
  - `nmap` installed (`sudo apt install nmap`)
  - (Optional, for bandwidth estimation) `iftop` installed (`sudo apt install iftop`)
  - Sufficient privileges to run network scans (you may need to run the backend with `sudo` or grant capabilities to `nmap/iftop`).

1. Install dependencies:

```bash
cd backend
npm install
cp .env.example .env
```

2. Configure environment:

- Edit `.env` as needed:
  - `PORT`: Backend port (default `4000`).
  - `FRONTEND_ORIGIN`: Frontend origin (default `http://localhost:5173`).
  - `ADMIN_USER`: Login username (default `admin`).
  - `ADMIN_PASS`: Login password (only used if `ADMIN_PASS_HASH` is not set).
  - `ADMIN_PASS_HASH`: Bcrypt hash of your password (recommended for production).
  - `JWT_SECRET`: Strong random secret string.

3. Run backend in development mode:

```bash
cd backend
npm run dev
```

Or in production:

```bash
npm run start
```

The backend will:

- Detect the currently active network (Linux: via `ip route`, otherwise via OS network interfaces).
- Periodically (every 10 seconds) run an `nmap -sn <CIDR>` ping scan for the active network only.
- Optionally use `iftop` (if available) to estimate per-host bandwidth in kbps on the active interface.
- Expose authenticated REST endpoints under `/api`.
- Broadcast real-time snapshots to WebSocket clients over Socket.io.

### Frontend Setup

Requirements:

- Node.js 18+

1. Install dependencies:

```bash
cd frontend
npm install
```

2. (Optional) Create a `.env` file in `frontend` to override defaults:

```bash
VITE_API_BASE=http://localhost:4000/api
VITE_WS_BASE=http://localhost:4000
```

3. Run the frontend:

```bash
cd frontend
npm run dev
```

Then open the URL printed by Vite (typically `http://localhost:5173`) in your browser.

### Authentication & Security

- **Admin login**: Single admin account defined by `ADMIN_USER` and `ADMIN_PASS` / `ADMIN_PASS_HASH`.
- **JWT-based auth**: The frontend stores a JWT token in `localStorage` and sends it as a `Bearer` token for API requests and WebSocket connections.
- **Route protection**:
  - All `/api/devices` endpoints are protected by JWT middleware.
  - WebSocket connections require a valid token.
- **Local-network only**:
  - Middleware checks `req.ip` and allows only loopback (`127.0.0.1`, `::1`) and RFC1918 private ranges (`10.x.x.x`, `192.168.x.x`, `172.16–31.x.x`).
- **Rate limiting**:
  - Global rate limiting is applied for all `/api` routes (60 requests/minute per IP by default).

### Core Features

- **Network detection**:
  - On Linux, the backend uses `ip route` to find the default route interface and associated CIDR.
  - On other platforms, it falls back to the first non-internal IPv4 interface and assumes a `/24` network.
  - When you switch networks and refresh the dashboard, the backend detects the new active interface and scans that network only.

- **Device discovery**:
  - Uses `nmap -sn <CIDR>` to identify hosts on the active network.
  - Extracts hostnames, IP addresses, MAC addresses, and vendor information (if available in `nmap` output).
  - Each detected host is represented with:
    - Device Name (hostname or IP)
    - IP Address
    - MAC Address (if available)
    - Vendor (if available)
    - Status (online)

- **Bandwidth monitoring**:
  - Optionally invokes `iftop -i <iface> -t -s 2 -n -N` to sample traffic on the active interface.
  - Parses the output to estimate per-host bandwidth (kbps).
  - Aggregates per-device bandwidth and total network bandwidth.
  - Updates every 10 seconds and pushes updates via WebSockets.

> Note: Accurate per-device bandwidth accounting depends on OS tools (`iftop`) and permissions. On systems without `iftop` or without sufficient privileges, the dashboard still shows discovered devices but bandwidth values will be `0`.

### API & WebSockets

- **REST endpoints** (all under `/api`):
  - `POST /auth/login`: `{ username, password }` → `{ token }`
  - `GET /devices`: Returns the current snapshot.
  - `POST /devices/rescan`: Forces an immediate rescan and returns the new snapshot.

- **WebSocket events**:
  - Namespace: root (`/`) using Socket.io.
  - Auth: client must connect with `{ auth: { token: <JWT> } }`.
  - Events:
    - `devices:update`: Emitted every 10 seconds with the latest snapshot:
      - `network`: `{ platform, iface, cidr }`
      - `devices`: array of devices
      - `totalBandwidthKbps`: number
      - `lastScanAt`: timestamp

### Frontend UX

- **Dark mode**: Modern, dark admin dashboard with glassmorphism accents.
- **Branding**:
  - Custom logo integrating the letter **A** with node-like dots and linking lines in blue/green tones.
  - Logo appears at the top-left of the header.
- **Layouts**:
  - Responsive grid layout that adapts to smaller viewports.
  - Statistic cards for:
    - Total devices
    - Online devices
    - Total bandwidth (kbps)
  - **Table view**:
    - Shows all detected devices and their attributes.
    - Includes a manual **“Rescan Network”** button and last-scan timestamp.
  - **Live chart**:
    - Lightweight SVG line/area chart showing total bandwidth over time (last ~10 minutes).

### Running Everything Together

In separate terminals:

```bash
# Terminal 1: backend
cd backend
npm run dev

# Terminal 2: frontend
cd frontend
npm run dev
```

Then visit the frontend URL, log in with your admin credentials, and you should start seeing devices detected on your active network. Switching to a different network and refreshing the dashboard will cause the backend to detect the new active interface and scan that network.

