const express = require('express');
const cors = require('cors');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const upload = multer({ dest: uploadDir });

let storedTransactions = [];

app.get('/api/v1/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'FraudNet AI Backend',
    transactionsLoaded: storedTransactions.length,
    timestamp: new Date().toISOString()
  });
});

app.post('/api/v1/transactions/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file uploaded. Use form-data key "file".' });
  }

  const requiredFields = [
    'transaction_id',
    'timestamp',
    'source_account',
    'destination_account',
    'amount',
    'currency'
  ];

  const accepted = [];
  const rejected = [];
  const seenIds = new Set();
  let rowNumber = 1;

  fs.createReadStream(req.file.path)
    .pipe(csv({ mapHeaders: ({ header }) => header.replace(/^\uFEFF/, '').trim() }))
    .on('data', (row) => {
      rowNumber += 1;
      const errors = [];

      for (const field of requiredFields) {
        if (!row[field] || String(row[field]).trim() === '') {
          errors.push(`Missing ${field}`);
        }
      }

      const txId = row.transaction_id ? row.transaction_id.trim() : '';
      if (txId && seenIds.has(txId)) {
        errors.push(`Duplicate transaction_id: ${txId}`);
      }

      const amount = Number(row.amount);
      if (Number.isNaN(amount) || amount <= 0) {
        errors.push(`Invalid amount: ${row.amount}`);
      }

      const parsedDate = new Date(row.timestamp);
      if (isNaN(parsedDate.getTime())) {
        errors.push(`Invalid timestamp: ${row.timestamp}`);
      }

      if (errors.length > 0) {
        rejected.push({ row: rowNumber, transaction_id: txId || null, errors });
      } else {
        seenIds.add(txId);
        accepted.push({
          transaction_id: txId,
          timestamp: parsedDate.toISOString(),
          source_account: row.source_account.trim(),
          destination_account: row.destination_account.trim(),
          amount,
          currency: row.currency.trim().toUpperCase(),
          dataset_source: row.dataset_source ? row.dataset_source.trim() : 'uploaded_csv'
        });
      }
    })
    .on('end', () => {
      fs.unlink(req.file.path, () => {});
      storedTransactions = accepted;

      res.json({
        message: 'CSV processed',
        accepted_count: accepted.length,
        rejected_count: rejected.length,
        rejected_rows: rejected,
        sample_transactions: accepted.slice(0, 5)
      });
    })
    .on('error', (err) => {
      fs.unlink(req.file.path, () => {});
      res.status(500).json({ error: 'Failed to parse CSV', details: err.message });
    });
});

app.get('/api/v1/transactions', (req, res) => {
  res.json({
    count: storedTransactions.length,
    transactions: storedTransactions
  });
});

app.post('/api/v1/detection/run', (req, res) => {
  res.json({
    summary: {
      total_transactions: storedTransactions.length,
      networks_found: 0,
      alerts_count: 0
    },
    networks: [],
    alerts: []
  });
});

app.listen(PORT, () => {
  console.log(`FraudNet AI backend running at http://localhost:${PORT}`);
});

