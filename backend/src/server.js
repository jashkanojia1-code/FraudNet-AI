const detectionRouter = require('./routes/detection');
const analyticsRouter = require('./routes/analytics');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const store = require('./store/memoryStore');
const transactionsRouter = require('./routes/transactions');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

//Home route
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'fraudnet-ai-backend',
    timestamp: new Date().toISOString()
  });
});

app.get('/status', (req, res) => {
  res.json({
    status: 'ok',
    service: 'fraudnet-ai-backend',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/v1/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'FraudNet AI Backend',
    transactionsLoaded: store.getState().transactions.length,
    timestamp: new Date().toISOString()
  });
});

// API routes
app.use('/api/v1/transactions', transactionsRouter);

app.use('/api/v1/detection', detectionRouter);
app.use('/api/v1/analytics', analyticsRouter);

// 404 handler 
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

app.listen(PORT, (err) => {
  if (err) {
    console.error(`Failed to start server on port ${PORT}:`, err.message);
    process.exit(1);
  }
  console.log(`Listening at http://localhost:${PORT}`);
});
