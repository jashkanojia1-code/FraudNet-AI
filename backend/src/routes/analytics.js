const express = require('express');
const store = require('../store/memoryStore');

const router = express.Router();

router.get('/summary', (req, res) => {
  const { datasetId, transactions, lastDetection } = store.getState();
  const accounts = new Set();
  const volumeByCurrency = {};

  for (const tx of transactions) {
    accounts.add(tx.source_account);
    accounts.add(tx.destination_account);
    volumeByCurrency[tx.currency] = (volumeByCurrency[tx.currency] || 0) + tx.amount;
  }

  res.json({
    dataset_id: datasetId,
    total_transactions: transactions.length,
    total_accounts: accounts.size,
    currencies: Object.keys(volumeByCurrency),
    volume_by_currency: volumeByCurrency,
    networks_found: lastDetection?.summary?.networks_found ?? 0,
    alerts_count: lastDetection?.summary?.alerts_count ?? 0
  });
});

module.exports = router;