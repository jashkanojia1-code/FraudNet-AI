const express = require('express');
const store = require('../store/memoryStore');
const { runDetection } = require('../services/detectionClient');

const router = express.Router();

router.post('/run', async (req, res, next) => {
  try {
    const result = await runDetection(store.getState().transactions);
    store.setLastDetection(result);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/latest', (req, res) => {
  const { lastDetection } = store.getState();
  if (!lastDetection) {
    return res.status(404).json({ error: 'No detection run yet' });
  }
  res.json(lastDetection);
});

module.exports = router;