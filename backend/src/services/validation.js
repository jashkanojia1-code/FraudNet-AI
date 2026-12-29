const REQUIRED_COLUMNS = [
  'transaction_id',
  'timestamp',
  'source_account',
  'destination_account',
  'amount',
  'currency'
];

function clean(value) {
  return value === undefined || value === null ? '' : String(value).trim();
}

function stripBom(header) {
  return String(header).replace(/^\uFEFF/, '').trim();
}

function getMissingColumns(headers = []) {
  const present = new Set(headers.map(stripBom));
  return REQUIRED_COLUMNS.filter((col) => !present.has(col));
}

function validateRow(row, rowNumber, seenIds) {
  const errors = [];

  for (const field of REQUIRED_COLUMNS) {
    if (!clean(row[field])) {
      errors.push(`Missing ${field}`);
    }
  }

  const txId = clean(row.transaction_id);
  if (txId && seenIds.has(txId)) {
    errors.push(`Duplicate transaction_id: ${txId}`);
  }

  const rawAmount = clean(row.amount);
  const amount = Number(rawAmount);
  if (rawAmount && (!Number.isFinite(amount) || amount <= 0)) {
    errors.push(`Invalid amount: ${row.amount}`);
  }

  const rawTimestamp = clean(row.timestamp);
  const parsedDate = new Date(rawTimestamp);
  if (rawTimestamp && Number.isNaN(parsedDate.getTime())) {
    errors.push(`Invalid timestamp: ${row.timestamp}`);
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errorRecord: { row: rowNumber, transaction_id: txId || null, errors }
    };
  }

  seenIds.add(txId);

  const normalized = {
    transaction_id: txId,
    timestamp: parsedDate.toISOString(),
    source_account: clean(row.source_account),
    destination_account: clean(row.destination_account),
    amount,
    currency: clean(row.currency).toUpperCase(),
    dataset_source: clean(row.dataset_source) || 'uploaded_csv'
  };

  // Optional evaluation label; keep out of ML/graph features
  const label = clean(row.label);
  if (label) {
    normalized.label = label.toLowerCase();
  }

  return { valid: true, normalized };
}

module.exports = {
  REQUIRED_COLUMNS,
  stripBom,
  getMissingColumns,
  validateRow
};
