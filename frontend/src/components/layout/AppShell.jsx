import { useState } from 'react';
import { WORKSPACE_SECTIONS } from '../../data/navigation';
import PageErrorBoundary from '../ui/PageErrorBoundary';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';

export default function AppShell({
  activeSection,
  onSelectSection,
  onOpenUpload,
  onRunDetection,
  loading,
  rowCount,
  dataMode,
  investigator,
  onSignOut,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentSection = WORKSPACE_SECTIONS.find((s) => s.id === activeSection) || WORKSPACE_SECTIONS[0];

  return (
    <div className="min-h-screen h-screen bg-[#09090B] text-[#FAFAFA] flex overflow-hidden">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        onOpenUpload={onOpenUpload}
        investigator={investigator}
        onSignOut={onSignOut}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopHeader
          title={currentSection.label}
          rowCount={rowCount}
          dataMode={dataMode}
          onOpenUpload={onOpenUpload}
          onRunDetection={onRunDetection}
          loading={loading}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 overflow-y-auto bg-[#09090B]">
          <PageErrorBoundary key={activeSection} sectionName={currentSection.label}>
            {children}
          </PageErrorBoundary>
        </main>
      </div>
    </div>
  );
}
