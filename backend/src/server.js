import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

import { authRouter } from './routes/auth.js';
import { devicesRouter } from './routes/devices.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { localOnlyMiddleware } from './middleware/localOnly.js';
import { createDeviceTracker } from './services/deviceTracker.js';

const PORT = process.env.PORT || 4000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(helmet());
app.use(express.json());

app.use(cors({
  origin: true,
  credentials: true
}));

// Basic rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', apiLimiter);

// Restrict access to local/private networks
app.use(localOnlyMiddleware);

// Routes
app.use('/api/auth', authRouter);

const authMiddleware = createAuthMiddleware();
app.use('/api/devices', authMiddleware, devicesRouter);

/*
-----------------------------------------
Serve Frontend Build (for Docker)
-----------------------------------------
*/

const publicPath = path.join(__dirname, '../public');

app.use(express.static(publicPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

/*
-----------------------------------------
Create HTTP + Socket Server
-----------------------------------------
*/

const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const deviceTracker = createDeviceTracker();

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error('Authentication token required'));
  }

  try {
    const user = authMiddleware.verifyToken(token);
    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {

  const sendSnapshot = () => {
    const snapshot = deviceTracker.getSnapshot();
    socket.emit('devices:update', snapshot);
  };

  sendSnapshot();

  const interval = setInterval(sendSnapshot, 10000);

  socket.on('disconnect', () => {
    clearInterval(interval);
  });

});

// Start monitoring
deviceTracker.start();

server.listen(PORT, () => {
  console.log(`Axim Networks backend listening on port ${PORT}`);
});