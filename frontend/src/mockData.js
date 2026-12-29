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
      currency: 'INR',
      dataset_source: 'illustrative_mock'
    }
  ]
};

export const MOCK_DETECTION = {
  summary: {
    total_transactions: 13,
    networks_found: 3,
    alerts_count: 5
  },
  networks: [
    { network_id: 'NET_1', accounts: ['ACC_101', 'ACC_102', 'ACC_103'], alert_count: 1 },
    { network_id: 'NET_2', accounts: ['ACC_201', 'ACC_202', 'ACC_203', 'ACC_204'], alert_count: 1 },
    { network_id: 'NET_3', accounts: ['ACC_300', 'ACC_301', 'ACC_302', 'ACC_303', 'ACC_304', 'ACC_305'], alert_count: 3 }
  ],
  alerts: [
    {
      pattern_type: 'circular_transaction',
      severity: 'critical',
      involved_account_ids: ['ACC_101', 'ACC_102', 'ACC_103'],
      time_window: '2026-12-20T10:00:00Z – 10:20:00Z (20 min)',
      supporting_transaction_ids: ['TXN001', 'TXN002', 'TXN003'],
      short_explanation: 'Cycle detected: ACC_101 -> ACC_102 -> ACC_103 -> ACC_101 within 20 minutes.'
    },
    {
      pattern_type: 'layering',
      severity: 'medium',
      involved_account_ids: ['ACC_201', 'ACC_202', 'ACC_203', 'ACC_204'],
      time_window: '2026-12-20T11:00:00Z – 11:09:00Z (9 min)',
      supporting_transaction_ids: ['TXN004', 'TXN005', 'TXN006'],
      short_explanation: '3-hop layering chain: ACC_201 -> ACC_202 -> ACC_203 -> ACC_204 with 96% value retention.'
    },
    {
      pattern_type: 'fan_in',
      severity: 'high',
      involved_account_ids: ['ACC_300', 'ACC_301', 'ACC_302', 'ACC_303'],
      time_window: '2026-12-20T12:00:00Z – 12:04:00Z (4 min)',
      supporting_transaction_ids: ['TXN007', 'TXN008', 'TXN009'],
      short_explanation: 'ACC_300 received funds from 3 distinct accounts within 4 minutes.'
    },
    {
      pattern_type: 'fan_out',
      severity: 'medium',
      involved_account_ids: ['ACC_300', 'ACC_304', 'ACC_305'],
      time_window: '2026-12-20T12:10:00Z – 12:12:00Z (2 min)',
      supporting_transaction_ids: ['TXN010', 'TXN011'],
      short_explanation: 'ACC_300 distributed funds to 2 distinct accounts within 2 minutes.'
    },
    {
      pattern_type: 'rapid_movement',
      severity: 'high',
      involved_account_ids: ['ACC_300', 'ACC_304', 'ACC_305'],
      time_window: '2026-12-20T12:04:00Z – 12:12:00Z (8 min)',
      supporting_transaction_ids: ['TXN009', 'TXN010', 'TXN011'],
      short_explanation: 'ACC_300 forwarded 98% of incoming ₹50,000 within 6-8 minutes of receipt.'
    }
  ]
};
