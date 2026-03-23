import { exec } from 'child_process';
import os from 'os';
import util from 'util';

const execAsync = util.promisify(exec);

function parseLinuxDefaultRoute (stdout) {
  // Use `ip route` output to find default route and CIDR
  // Example: default via 192.168.1.1 dev wlp3s0 proto dhcp metric 600
  //          192.168.1.0/24 dev wlp3s0 proto kernel scope link src 192.168.1.100 metric 600
  const lines = stdout.split('\n').map(l => l.trim()).filter(Boolean);
  let iface = null;
  for (const line of lines) {
    if (line.startsWith('default ')) {
      const m = line.match(/dev\s+(\S+)/);
      if (m) iface = m[1];
    }
  }
  if (!iface) return null;

  let cidr = null;
  for (const line of lines) {
    if (line.includes(` dev ${iface} `) && line.includes('/')) {
      const tok = line.split(' ')[0];
      if (tok.includes('/')) {
        cidr = tok;
        break;
      }
    }
  }
  return { iface, cidr };
}

async function detectActiveNetwork () {
  const platform = os.platform();

  if (platform === 'linux') {
    try {
      const { stdout } = await execAsync('ip route');
      const info = parseLinuxDefaultRoute(stdout);
      if (info) return { platform, ...info };
    } catch {
      // ignore
    }
  }

  // Fallback: pick first non-internal IPv4 interface and guess /24
  const interfaces = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        const octets = addr.address.split('.');
        if (octets.length === 4) {
          const cidr = `${octets[0]}.${octets[1]}.${octets[2]}.0/24`;
          return { platform, iface: name, cidr };
        }
      }
    }
  }

  return null;
}

function parseNmapPingScan (stdout) {
  const devices = [];
  const lines = stdout.split('\n');
  let current = null;

  for (const line of lines) {
    if (line.startsWith('Nmap scan report for')) {
      if (current) devices.push(current);
      const m = line.match(/Nmap scan report for (.+) \((\d+\.\d+\.\d+\.\d+)\)/) ||
        line.match(/Nmap scan report for (\d+\.\d+\.\d+\.\d+)/);
      if (m) {
        if (m.length === 3) {
          current = { hostname: m[1], ip: m[2], mac: null, vendor: null };
        } else {
          current = { hostname: null, ip: m[1], mac: null, vendor: null };
        }
      }
    } else if (line.includes('MAC Address:')) {
      const m = line.match(/MAC Address:\s+([0-9A-F:]+)\s+\((.+)\)/i) ||
        line.match(/MAC Address:\s+([0-9A-F:]+)/i);
      if (m && current) {
        current.mac = m[1];
        current.vendor = m[2] || null;
      }
    }
  }

  if (current) devices.push(current);
  return devices;
}

async function getArpCacheDevices() {
  const devices = [];
  try {
    const { stdout } = await execAsync('ip neigh show');
    const lines = stdout.split('\n');
    for (const line of lines) {
      if (!line) continue;
      const parts = line.split(' ');
      const ip = parts[0];
      const lladdrIndex = parts.indexOf('lladdr');
      let mac = null;
      if (lladdrIndex !== -1 && parts.length > lladdrIndex + 1) {
        mac = parts[lladdrIndex + 1];
      }
      if (ip && ip.match(/^\d+\.\d+\.\d+\.\d+$/)) {
        devices.push({ hostname: null, ip, mac, vendor: null });
      }
    }
  } catch (err) {
    try {
      const { stdout: arpOut } = await execAsync('arp -a -n');
      const lines = arpOut.split('\n');
      for (const line of lines) {
        const m = line.match(/\((\d+\.\d+\.\d+\.\d+)\)\s+at\s+([0-9a-f:]+)/i);
        if (m) {
          devices.push({ hostname: null, ip: m[1], mac: m[2], vendor: null });
        }
      }
    } catch (e) {
      // ignore
    }
  }
  return devices;
}

async function scanNetworkDevices (cidr) {
  try {
    // 1. Run nmap to force ARP population for the subnet
    const { stdout } = await execAsync(`nmap -sn ${cidr}`);
    const nmapDevices = parseNmapPingScan(stdout);

    // 2. Read ARP cache
    const arpDevices = await getArpCacheDevices();

    // 3. Merge Nmap and ARP results
    const merged = new Map();
    for (const d of nmapDevices) {
      merged.set(d.ip, d);
    }
    for (const d of arpDevices) {
      if (merged.has(d.ip)) {
        const existing = merged.get(d.ip);
        if (!existing.mac && d.mac) existing.mac = d.mac;
      } else {
        merged.set(d.ip, d);
      }
    }

    return Array.from(merged.values());
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('nmap or arp scan failed:', err.message);
    return [];
  }
}

async function measureBandwidthSnapshot (iface) {
  // Optional: use iftop if available to estimate bandwidth per host.
  // If iftop is not installed or command fails, return empty list.
  try {
    const { stdout } = await execAsync(`iftop -i ${iface} -t -s 2 -n -N`, { maxBuffer: 1024 * 1024 });
    // Very rough parser: look for lines with "=> IP" and kb/s or Mb/s
    const lines = stdout.split('\n');
    const usage = {};
    for (const line of lines) {
      const m = line.match(/(\d+\.\d+\.\d+\.\d+)\s+<=\s+(\d+\.\d+\.\d+\.\d+)\s+([\d\.]+)\s+([kM]?b)\/s/);
      if (m) {
        const src = m[1];
        const dst = m[2];
        const value = parseFloat(m[3]) || 0;
        const unit = m[4];
        const factor = unit === 'Mb' ? 1024 : 1; // treat kb as base unit
        const kbps = value * factor;
        usage[src] = (usage[src] || 0) + kbps;
        usage[dst] = (usage[dst] || 0) + kbps;
      }
    }
    return usage; // map ip -> kbps
  } catch {
    return {};
  }
}

export const networkScanner = {
  detectActiveNetwork,
  scanNetworkDevices,
  measureBandwidthSnapshot
};

