export const MOCK_UPLOAD_RESULT = {
  accepted_count: 11,
  rejected_count: 0,
  rejected_rows: [],
  sample_transactions: [
    {
      transaction_id: 'TXN001',
      timestamp: '2026-12-20T10:00:00.000Z',
      source_account: 'ACC_101',
      destination_account: 'ACC_102',
      amount: 50000,
      currency: 'INR'
    }
  ]
};

export const MOCK_DETECTION = {
  summary: {
    total_transactions: 11,
    networks_found: 2,
    alerts_count: 3
  },
  networks: [
    { network_id: 'NET_1', accounts: ['ACC_101', 'ACC_102', 'ACC_103'], alert_count: 1 },
    { network_id: 'NET_2', accounts: ['ACC_300', 'ACC_301', 'ACC_302', 'ACC_303', 'ACC_304', 'ACC_305'], alert_count: 2 }
  ],
  alerts: [
    {
      pattern_type: 'circular_transaction',
      severity: 'critical',
      involved_account_ids: ['ACC_101', 'ACC_102', 'ACC_103'],
      supporting_transaction_ids: ['TXN001', 'TXN002', 'TXN003'],
      short_explanation: 'Cycle detected: ACC_101 -> ACC_102 -> ACC_103 -> ACC_101.'
    },
    {
      pattern_type: 'fan_in',
      severity: 'high',
      involved_account_ids: ['ACC_300', 'ACC_301', 'ACC_302', 'ACC_303'],
      supporting_transaction_ids: ['TXN007', 'TXN008', 'TXN009'],
      short_explanation: 'ACC_300 received funds from 3 distinct accounts within a short window.'
    },
    {
      pattern_type: 'fan_out',
      severity: 'medium',
      involved_account_ids: ['ACC_300', 'ACC_304', 'ACC_305'],
      supporting_transaction_ids: ['TXN010', 'TXN011'],
      short_explanation: 'ACC_300 sent funds to 2 distinct accounts within a short window.'
    }
  ]
};
