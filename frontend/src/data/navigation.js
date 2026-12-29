import {
  Activity,
  BarChart3,
  FileSearch,
  LayoutDashboard,
  Network,
  ShieldAlert,
} from 'lucide-react';

export const WORKSPACE_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'network', label: 'Network Explorer', icon: Network },
  { id: 'patterns', label: 'Fraud Patterns', icon: Activity },
  { id: 'risk', label: 'Risk Analysis', icon: ShieldAlert },
  { id: 'investigations', label: 'Investigations', icon: FileSearch },
  { id: 'analytics', label: 'Advanced Analytics', icon: BarChart3 },
];
