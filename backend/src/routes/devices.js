import express from 'express';
import { createDeviceTracker } from '../services/deviceTracker.js';

const router = express.Router();
const deviceTracker = createDeviceTracker();

export const devicesRouter = router;

router.get('/', async (req, res) => {
  const snapshot = deviceTracker.getSnapshot();
  res.json(snapshot);
});

router.post('/rescan', async (req, res) => {
  try {
    const snapshot = await deviceTracker.rescanNow();
    res.json(snapshot);
  } catch (err) {
    res.status(500).json({ message: 'Rescan failed', error: err.message });
  }
});

