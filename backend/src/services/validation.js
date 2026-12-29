const REQUIRED_COLUMNS = [
  'transaction_id',
  'timestamp',
  'source_account',
  'destination_account',
  'amount',
  'currency'
];

function getMissingColumns(headers = []) {
  const normalized = new Set(headers.map((h) => String(h).replace(/^\uFEFF/, '').trim()));
  return REQUIRED_COLUMNS.filter((col) => !normalized.has(col));
}

function validateRow(row, rowNumber, seenIds) {
  const errors = [];

  for (const field of REQUIRED_COLUMNS) {
    const val = row[field];
    if (val === undefined || val === null || String(val).trim() === '') {
      errors.push(`Missing ${field}`);
    }
  }

  const txId = row.transaction_id ? String(row.transaction_id).trim() : '';
  if (txId && seenIds.has(txId)) {
    errors.push(`Duplicate transaction_id: ${txId}`);
  }

  const rawAmount = row.amount !== undefined && row.amount !== null ? String(row.amount).trim() : '';
  const amount = Number(rawAmount);
  if (rawAmount !== '' && (Number.isNaN(amount) || !Number.isFinite(amount) || amount <= 0)) {
    errors.push(`Invalid amount: ${row.amount}`);
  }

  const rawTimestamp = row.timestamp !== undefined && row.timestamp !== null ? String(row.timestamp).trim() : '';
  const parsedDate = new Date(rawTimestamp);
  if (rawTimestamp !== '' && Number.isNaN(parsedDate.getTime())) {
    errors.push(`Invalid timestamp: ${row.timestamp}`);
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errorRecord: {
        row: rowNumber,
        transaction_id: txId || null,
        errors
      }
    };
  }

  seenIds.add(txId);

  const normalized = {
    transaction_id: txId,
    timestamp: parsedDate.toISOString(),
    source_account: String(row.source_account).trim(),
    destination_account: String(row.destination_account).trim(),
    amount,
    currency: String(row.currency).trim().toUpperCase(),
    dataset_source:
      row.dataset_source && String(row.dataset_source).trim() !== ''
        ? String(row.dataset_source).trim()
        : 'uploaded_csv'
  };

  // Optional
  if (row.label && String(row.label).trim() !== '') {
    normalized.label = String(row.label).trim().toLowerCase();
  }

  return { valid: true, normalized };
}

module.exports = {
  REQUIRED_COLUMNS,
  getMissingColumns,
  validateRow
};
