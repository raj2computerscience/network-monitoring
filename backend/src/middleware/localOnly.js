// Allow only localhost and RFC1918 private networks

const PRIVATE_RANGES = [
  /^127\./, // loopback
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./
];

export function localOnlyMiddleware (req, res, next) {
  // Express's req.ip may be in formats like "::ffff:192.168.1.10"
  let ip = req.ip || '';

  if (ip.startsWith('::ffff:')) {
    ip = ip.replace('::ffff:', '');
  }

  if (ip === '::1') {
    return next();
  }

  const allowed = PRIVATE_RANGES.some((re) => re.test(ip));
  if (!allowed) {
    return res.status(403).json({ message: 'Access restricted to local network' });
  }

  next();
}

