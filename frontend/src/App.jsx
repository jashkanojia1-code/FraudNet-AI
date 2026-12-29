import { useState } from 'react';
import AppShell from './components/layout/AppShell';
import { getActiveSession, signOutUser } from './data/authStore';
import { MOCK_TRANSACTIONS } from './data/dashboardMetrics';
import { MOCK_DETECTION, MOCK_UPLOAD_RESULT } from './mockData';
import AdvancedAnalyticsPage from './pages/AdvancedAnalyticsPage';
import FraudPatternsPage from './pages/FraudPatternsPage';
import InvestigationsPage from './pages/InvestigationsPage';
import LoginPage from './pages/LoginPage';
import NetworkExplorerPage from './pages/NetworkExplorerPage';
import OverviewPage from './pages/OverviewPage';
import RiskAnalysisPage from './pages/RiskAnalysisPage';
import UploadPage from './pages/UploadPage';

const API_BASE = 'http://localhost:5000/api/v1';

export default function App() {
  const [investigator, setInvestigator] = useState(() => getActiveSession());
  const [stage, setStage] = useState(() => (getActiveSession() ? 'upload' : 'login')); // 'login' | 'upload' | 'workspace'
  const [activeSection, setActiveSection] = useState('overview');
  const [uploadInfo, setUploadInfo] = useState(null);
  const [transactions, setTransactions] = useState(MOCK_TRANSACTIONS);
  const [detection, setDetection] = useState(MOCK_DETECTION);
  const [dataMode, setDataMode] = useState('mock'); // 'live' | 'mock'
  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState('');

  function handleAuthenticate(user) {
    setInvestigator(user);
    setStage('upload');
  }

  function handleSignOut() {
    signOutUser();
    setInvestigator(null);
    setUploadInfo(null);
    setStage('login');
  }

  function handleLoadMock() {
    setUploadInfo({ ...MOCK_UPLOAD_RESULT, fileName: 'sample_transactions.mock.csv' });
    setTransactions(MOCK_TRANSACTIONS);
    setDetection(MOCK_DETECTION);
    setDataMode('mock');
    setStatusError('');
    setActiveSection('overview');
    setStage('workspace');
  }

  async function handleUploadSuccess(result) {
    setUploadInfo(result);
    setDataMode('live');
    setStatusError('');
    setActiveSection('overview');
    setStage('workspace');

    try {
      const txRes = await fetch(`${API_BASE}/transactions`);
      if (txRes.ok) {
        const txPayload = await txRes.json();
        setTransactions(txPayload.transactions || []);
      }
    } catch {
      setTransactions(result.sample_transactions || []);
    }

    await handleRunDetection('live');
  }

  async function handleRunDetection(modeOverride) {
    setLoading(true);
    setStatusError('');
    try {
      const res = await fetch(`${API_BASE}/detection/run`, { method: 'POST' });
      if (!res.ok) throw new Error(`Detection endpoint returned ${res.status}`);
      const data = await res.json();
      setDetection(data);
      setDataMode(modeOverride || 'live');
    } catch {
      setTransactions(MOCK_TRANSACTIONS);
      setDetection(MOCK_DETECTION);
      setDataMode('mock');
      setStatusError('Backend detection endpoint offline — displaying illustrative mock detection results.');
    } finally {
      setLoading(false);
    }
  }

  if (stage === 'login') {
    return <LoginPage onAuthenticate={handleAuthenticate} />;
  }

  if (stage === 'upload') {
    return (
      <UploadPage
        investigator={investigator}
        onUploadSuccess={handleUploadSuccess}
        onLoadMock={handleLoadMock}
        onSignOut={handleSignOut}
        canReturnToWorkspace={Boolean(uploadInfo)}
        onReturnToWorkspace={() => setStage('workspace')}
      />
    );
  }

  const rowCount = uploadInfo?.accepted_count ?? detection?.summary?.total_transactions ?? 0;

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onOpenUpload={() => setStage('upload')}
      onRunDetection={() => handleRunDetection()}
      loading={loading}
      rowCount={rowCount}
      dataMode={dataMode}
      investigator={investigator}
      onSignOut={handleSignOut}
    >
      {activeSection === 'overview' ? (
        <OverviewPage
          transactions={transactions}
          detection={detection}
          dataMode={dataMode}
          loading={loading}
          statusError={statusError}
          onDismissError={() => setStatusError('')}
          onNavigate={(target) => {
            if (target === 'upload') setStage('upload');
            else setActiveSection(target);
          }}
        />
      ) : activeSection === 'network' ? (
        <NetworkExplorerPage transactions={transactions} detection={detection} />
      ) : activeSection === 'patterns' ? (
        <FraudPatternsPage transactions={transactions} detection={detection} dataMode={dataMode} />
      ) : activeSection === 'risk' ? (
        <RiskAnalysisPage transactions={transactions} detection={detection} dataMode={dataMode} />
      ) : activeSection === 'analytics' ? (
        <AdvancedAnalyticsPage
          transactions={transactions}
          detection={detection}
          dataMode={dataMode}
          onNavigate={(target) => setActiveSection(target)}
        />
      ) : (
        <InvestigationsPage
          transactions={transactions}
          detection={detection}
          investigator={investigator}
          dataMode={dataMode}
          onNavigate={(target) => setActiveSection(target)}
        />
      )}
    </AppShell>
  );
}
