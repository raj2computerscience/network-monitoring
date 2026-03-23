import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const router = express.Router();

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS_HASH = process.env.ADMIN_PASS_HASH || null;
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123'; // used only if no hash is provided
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_in_production';
const TOKEN_EXPIRY = '8h';

function getPasswordHash () {
  if (ADMIN_PASS_HASH) return ADMIN_PASS_HASH;
  // Fallback: hash plaintext password at startup (not ideal for production)
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(ADMIN_PASS, salt);
}

const passwordHash = getPasswordHash();

export const authRouter = router;

router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  if (username !== ADMIN_USER) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const ok = await bcrypt.compare(password, passwordHash);
  if (!ok) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
  res.json({ token });
});

