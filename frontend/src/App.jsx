import { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Upload, Play, ShieldAlert, Network, CheckCircle2, AlertTriangle, Search, Layers } from 'lucide-react';
import { MOCK_DETECTION, MOCK_UPLOAD_RESULT } from './mockData';

const API_BASE = 'http://localhost:5000/api/v1';

export default function App() {
  const [uploadInfo, setUploadInfo] = useState(null);
  const [detection, setDetection] = useState(MOCK_DETECTION);
  const [selectedAlert, setSelectedAlert] = useState(MOCK_DETECTION.alerts[0] || null);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [selectedNetwork, setSelectedNetwork] = useState(null);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [patternFilter, setPatternFilter] = useState('all');
  const [accountQuery, setAccountQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState('Showing mock data. Upload a CSV or run detection.');
  const [loading, setLoading] = useState(false);

  const cyContainerRef = useRef(null);
  const cyRef = useRef(null);

  const allAlerts = detection.alerts || [];
  const networks = detection.networks || [];

  const patternOptions = useMemo(() => {
    return ['all', ...new Set(allAlerts.map((a) => a.pattern_type).filter(Boolean))];
  }, [allAlerts]);

  const filteredAlerts = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    return allAlerts.filter((alert) => {
      const accounts = alert.involved_account_ids || [];
      const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
      const matchesPattern = patternFilter === 'all' || alert.pattern_type === patternFilter;
      const matchesQuery = !q || accounts.some((acc) => acc.toLowerCase().includes(q));
      const matchesNetwork =
        !selectedNetwork ||
        (selectedNetwork.accounts || []).some((acc) => accounts.includes(acc));
      return matchesSeverity && matchesPattern && matchesQuery && matchesNetwork;
    });
  }, [allAlerts, severityFilter, patternFilter, accountQuery, selectedNetwork]);

  const accountSummary = useMemo(() => {
    if (!selectedAccount) return null;
    const related = allAlerts.filter((a) => (a.involved_account_ids || []).includes(selectedAccount));
    const txIds = [...new Set(related.flatMap((a) => a.supporting_transaction_ids || []))];
    return { account: selectedAccount, alertCount: related.length, txIds };
  }, [selectedAccount, allAlerts]);

  const chartData = useMemo(() => {
    return Object.values(
      filteredAlerts.reduce((acc, item) => {
        const key = item.pattern_type || 'unknown';
        acc[key] = acc[key] || { pattern: key, count: 0 };
        acc[key].count += 1;
        return acc;
      }, {})
    );
  }, [filteredAlerts]);

  useEffect(() => {
    if (filteredAlerts.length === 0) {
      setSelectedAlert(null);
    } else if (!filteredAlerts.includes(selectedAlert)) {
      setSelectedAlert(filteredAlerts[0]);
    }
  }, [filteredAlerts, selectedAlert]);

  useEffect(() => {
    if (!cyContainerRef.current) return;

    const nodeIds = new Set();
    const edges = [];

    filteredAlerts.forEach((alert, idx) => {
      const accounts = alert.involved_account_ids || [];
      accounts.forEach((acc) => nodeIds.add(acc));
      for (let i = 0; i < accounts.length - 1; i++) {
        edges.push({
          data: {
            id: `e_${idx}_${i}`,
            source: accounts[i],
            target: accounts[i + 1],
            label: alert.pattern_type,
            alertIndex: idx
          }
        });
      }
    });

    const elements = [
      ...Array.from(nodeIds).map((id) => ({ data: { id, label: id } })),
      ...edges
    ];

    if (cyRef.current) cyRef.current.destroy();

    const cy = cytoscape({
      container: cyContainerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': '#0f172a',
            label: 'data(label)',
            color: '#fff',
            'text-valign': 'center',
            'text-halign': 'center',
            'font-size': '10px',
            width: 56,
            height: 56
          }
        },
        {
          selector: 'node.highlighted',
          style: {
            'background-color': '#dc2626',
            'border-width': 3,
            'border-color': '#fecaca'
          }
        },
        {
          selector: 'edge',
          style: {
            width: 2.5,
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': '9px',
            color: '#334155'
          }
        },
        {
          selector: 'edge.highlighted',
          style: {
            width: 4,
            'line-color': '#dc2626',
            'target-arrow-color': '#dc2626'
          }
        }
      ],
      layout: { name: 'circle', padding: 30 }
    });

    cy.on('tap', 'node', (evt) => {
      const accountId = evt.target.id();
      setSelectedAccount(accountId);
      const match = filteredAlerts.find((a) => (a.involved_account_ids || []).includes(accountId));
      if (match) setSelectedAlert(match);
    });

    cyRef.current = cy;
    cy.resize();

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [filteredAlerts]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const activeAccounts = new Set(selectedAlert?.involved_account_ids || []);
    const activeIndex = filteredAlerts.indexOf(selectedAlert);

    cy.elements().removeClass('highlighted');
    cy.nodes().forEach((node) => {
      if (activeAccounts.has(node.id())) node.addClass('highlighted');
    });
    cy.edges().forEach((edge) => {
      if (edge.data('alertIndex') === activeIndex) edge.addClass('highlighted');
    });
  }, [selectedAlert, filteredAlerts]);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE}/transactions/upload`, {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      setUploadInfo({ ...data, fileName: file.name });
      setStatusMsg(`Uploaded ${file.name}: ${data.accepted_count} accepted, ${data.rejected_count} rejected.`);
    } catch {
      setUploadInfo({ ...MOCK_UPLOAD_RESULT, fileName: file.name });
      setStatusMsg('Backend offline — loaded mock upload validation summary.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRunDetection() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/detection/run`, { method: 'POST' });
      if (!res.ok) throw new Error('Detection failed');
      const data = await res.json();
      setDetection(data);
      setSeverityFilter('all');
      setPatternFilter('all');
      setAccountQuery('');
      setSelectedNetwork(null);
      setSelectedAlert(data.alerts?.[0] || null);
      setSelectedAccount(null);
      setStatusMsg(`Live detection complete: ${data.alerts?.length || 0} alerts.`);
    } catch {
      setDetection(MOCK_DETECTION);
      setSelectedAlert(MOCK_DETECTION.alerts[0] || null);
      setStatusMsg('Backend offline — showing mock detection results.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-6">
      <header className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Network className="w-6 h-6 text-red-600" />
            FraudNet AI — Investigation Dashboard
          </h1>
          <p className="text-sm text-slate-600">{statusMsg}</p>
        </div>

        <div className="flex items-center gap-3">
          <label className="cursor-pointer inline-flex items-center gap-2 bg-white border border-slate-300 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-50">
            <Upload className="w-4 h-4" />
            Upload CSV
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
          </label>
          <button
            onClick={handleRunDetection}
            disabled={loading}
            className="inline-flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            {loading ? 'Running...' : 'Run Detection'}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto space-y-6">
        {uploadInfo && (
          <section className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Validation Report — {uploadInfo.fileName}
              </div>
              <div className="flex gap-2 text-xs">
                <span className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                  Accepted: {uploadInfo.accepted_count}
                </span>
                <span className="bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full">
                  Rejected: {uploadInfo.rejected_count}
                </span>
              </div>
            </div>

            {uploadInfo.rejected_rows?.length > 0 ? (
              <div className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                <div className="font-semibold flex items-center gap-1 text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Rejected Rows
                </div>
                {uploadInfo.rejected_rows.slice(0, 5).map((r, idx) => (
                  <div key={idx}>
                    Row {r.row} ({r.transaction_id || 'no ID'}): {(r.errors || []).join('; ')}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-600">All rows passed canonical schema validation.</p>
            )}
          </section>
        )}

        <section className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={accountQuery}
              onChange={(e) => setAccountQuery(e.target.value)}
              placeholder="Search account ID (e.g. ACC_300)..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={patternFilter}
            onChange={(e) => setPatternFilter(e.target.value)}
            className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
          >
            {patternOptions.map((pat) => (
              <option key={pat} value={pat}>
                {pat === 'all' ? 'All patterns' : pat}
              </option>
            ))}
          </select>

          {selectedNetwork && (
            <button
              onClick={() => setSelectedNetwork(null)}
              className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg"
            >
              Clear {selectedNetwork.network_id}
            </button>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Transaction Network Graph</h2>
              {selectedAccount && (
                <span className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                  Selected node: {selectedAccount}
                </span>
              )}
            </div>
            <div
              ref={cyContainerRef}
              className="h-[420px] min-h-[420px] w-full rounded-lg border border-slate-200 bg-slate-50"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <h3 className="text-sm font-semibold mb-2">Alerts by Pattern Type</h3>
                {chartData.length === 0 ? (
                  <p className="text-xs text-slate-500">No pattern counts match the current filters.</p>
                ) : (
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <XAxis dataKey="pattern" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#dc2626" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-slate-600" />
                  Suspicious Networks ({networks.length})
                </h3>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {networks.map((net) => (
                    <button
                      key={net.network_id}
                      onClick={() => setSelectedNetwork(net)}
                      className={`w-full text-left p-2.5 rounded-lg border text-xs ${
                        selectedNetwork?.network_id === net.network_id
                          ? 'border-slate-900 bg-slate-100'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-semibold flex justify-between">
                        <span>{net.network_id}</span>
                        <span>{net.alert_count} alerts</span>
                      </div>
                      <p className="text-slate-600 truncate mt-0.5">{(net.accounts || []).join(', ')}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-4">
            <h2 className="font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Alerts ({filteredAlerts.length})
            </h2>

            {filteredAlerts.length === 0 ? (
              <p className="text-sm text-slate-500">No alerts match these filters or dataset.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredAlerts.map((alert, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedAlert(alert)}
                    className={`w-full text-left p-3 rounded-lg border text-sm transition ${
                      selectedAlert === alert
                        ? 'border-red-500 bg-red-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between font-medium">
                      <span>{alert.pattern_type}</span>
                      <span className="uppercase text-xs text-red-700">{alert.severity}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{alert.short_explanation}</p>
                  </button>
                ))}
              </div>
            )}

            {accountSummary && (
              <div className="border-t pt-3 text-xs space-y-1 bg-slate-50 p-3 rounded-lg">
                <div className="font-semibold text-slate-800">Account Drill-Down: {accountSummary.account}</div>
                <p>Linked alerts: {accountSummary.alertCount}</p>
                <p>Transactions: {accountSummary.txIds.join(', ') || 'None'}</p>
              </div>
            )}

            {selectedAlert && (
              <div className="border-t pt-3 text-sm space-y-1.5">
                <h3 className="font-semibold">Evidence Details</h3>
                <p><span className="text-slate-500">Accounts:</span> {selectedAlert.involved_account_ids?.join(', ')}</p>
                <p><span className="text-slate-500">Transactions:</span> {selectedAlert.supporting_transaction_ids?.join(', ')}</p>
                <p><span className="text-slate-500">Explanation:</span> {selectedAlert.short_explanation}</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
