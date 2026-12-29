import { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { Upload, Play, ShieldAlert, Network } from 'lucide-react';
import { MOCK_DETECTION, MOCK_UPLOAD_RESULT } from './mockData';

const API_BASE = 'http://localhost:5000/api/v1';

export default function App() {
  const [uploadInfo, setUploadInfo] = useState(null);
  const [detection, setDetection] = useState(MOCK_DETECTION);
  const [selectedAlert, setSelectedAlert] = useState(MOCK_DETECTION.alerts[0]);
  const [statusMsg, setStatusMsg] = useState('Showing mock data. Upload a CSV or run detection.');
  const [loading, setLoading] = useState(false);

  const cyContainerRef = useRef(null);
  const cyRef = useRef(null);

  useEffect(() => {
    if (!cyContainerRef.current) return;

    const nodeIds = new Set();
    const edges = [];

    (detection.alerts || []).forEach((alert, idx) => {
      const accounts = alert.involved_account_ids || [];
      accounts.forEach((acc) => nodeIds.add(acc));
      for (let i = 0; i < accounts.length - 1; i++) {
        edges.push({
          data: {
            id: `e_${idx}_${i}`,
            source: accounts[i],
            target: accounts[i + 1],
            label: alert.pattern_type
          }
        });
      }
    });

    const elements = [
      ...Array.from(nodeIds).map((id) => ({
        data: { id, label: id }
      })),
      ...edges
    ];

    if (cyRef.current) cyRef.current.destroy();

    cyRef.current = cytoscape({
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
            width: 54,
            height: 54
          }
        },
        {
          selector: 'edge',
          style: {
            width: 2.5,
            'line-color': '#ef4444',
            'target-arrow-color': '#ef4444',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': '9px',
            color: '#334155'
          }
        }
      ],
      layout: { name: 'circle', padding: 30 }
    });

    return () => {
      if (cyRef.current) cyRef.current.destroy();
    };
  }, [detection]);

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
      setUploadInfo(data);
      setStatusMsg(`Uploaded ${file.name}: ${data.accepted_count} accepted, ${data.rejected_count} rejected.`);
    } catch {
      setUploadInfo(MOCK_UPLOAD_RESULT);
      setStatusMsg('Backend offline — loaded mock upload summary.');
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
      setSelectedAlert(data.alerts?.[0] || null);
      setStatusMsg(`Detection complete: ${data.alerts_count ?? data.alerts?.length ?? 0} alerts.`);
    } catch {
      setDetection(MOCK_DETECTION);
      setSelectedAlert(MOCK_DETECTION.alerts[0]);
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

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Transaction Network Graph</h2>
            {uploadInfo && (
              <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                Accepted: {uploadInfo.accepted_count} | Rejected: {uploadInfo.rejected_count}
              </span>
            )}
          </div>
          <div ref={cyContainerRef} className="h-[420px] w-full rounded-lg border border-slate-200 bg-slate-50" />
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-4">
          <h2 className="font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            Alerts ({detection.alerts?.length || 0})
          </h2>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {(detection.alerts || []).map((alert, i) => (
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

          {selectedAlert && (
            <div className="border-t pt-3 text-sm space-y-1.5">
              <h3 className="font-semibold">Evidence Details</h3>
              <p><span className="text-slate-500">Accounts:</span> {selectedAlert.involved_account_ids?.join(', ')}</p>
              <p><span className="text-slate-500">Transactions:</span> {selectedAlert.supporting_transaction_ids?.join(', ')}</p>
              <p><span className="text-slate-500">Explanation:</span> {selectedAlert.short_explanation}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
