const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { ingestCsvFile } = require('../services/ingestion');
const store = require('../store/memoryStore');

const router = express.Router();

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 20 * 1024 * 1024 }
});

router.post('/upload', upload.single('file'), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file uploaded. Use form-data key "file".' });
  }

  try {
    const result = await ingestCsvFile(req.file.path);
    const state = store.setDataset({
      filename: req.file.originalname,
      transactions: result.accepted
    });

    const isEmpty = result.accepted_count === 0 && result.rejected_count === 0;
    res.json({
      message: isEmpty ? 'CSV processed (empty dataset)' : 'CSV processed',
      dataset_id: state.datasetId,
      accepted_count: result.accepted_count,
      rejected_count: result.rejected_count,
      rejected_rows: result.rejected_rows,
      sample_transactions: result.sample_transactions
    });
  } catch (err) {
    if (err.missing_columns) {
      return res.status(400).json({
        error: err.message,
        missing_columns: err.missing_columns
      });
    }
    next(err);
  }
});

router.get('/', (req, res) => {
  const state = store.getState();
  res.json({
    dataset_id: state.datasetId,
    count: state.transactions.length,
    transactions: state.transactions
  });
});

module.exports = router;
