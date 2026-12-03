import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cpu, Code2, BarChart3, Shield } from 'lucide-react';
import { AdminMLManagementPage } from './AdminMLManagementPage';
import { AdminAlgorithmLearningPage } from './AdminAlgorithmLearningPage';
import { AdminAnalyticsPage } from './AdminAnalyticsPage';
import { AdminSettingsPage } from './AdminSettingsPage';

export type AdminLearningAiHubTab = 'ml' | 'cms' | 'analytics' | 'system';

export interface AdminLearningAiHubPageProps {
  defaultTab?: AdminLearningAiHubTab;
}

const TABS: Array<{ id: AdminLearningAiHubTab; label: string; icon: React.ReactNode }> = [
  { id: 'ml', label: 'ML & XAI', icon: <Cpu className="w-3.5 h-3.5" /> },
  { id: 'cms', label: 'Algorithm Learning CMS', icon: <Code2 className="w-3.5 h-3.5" /> },
  { id: 'analytics', label: 'Career Profiles & Analytics', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { id: 'system', label: 'System Health & Backups', icon: <Shield className="w-3.5 h-3.5" /> },
];

export const AdminLearningAiHubPage: React.FC<AdminLearningAiHubPageProps> = ({
  defaultTab = 'ml',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab') as AdminLearningAiHubTab | null;
  const [activeTab, setActiveTab] = useState<AdminLearningAiHubTab>(
    queryTab && TABS.some((t) => t.id === queryTab) ? queryTab : defaultTab
  );

  useEffect(() => {
    if (queryTab && TABS.some((t) => t.id === queryTab)) {
      setActiveTab(queryTab);
    } else {
      setActiveTab(defaultTab);
    }
  }, [queryTab, defaultTab]);

  const handleSelectTab = (tab: AdminLearningAiHubTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 inline-flex flex-wrap gap-1 shadow-xs">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'ml' && <AdminMLManagementPage />}
      {activeTab === 'cms' && <AdminAlgorithmLearningPage />}
      {activeTab === 'analytics' && <AdminAnalyticsPage />}
      {activeTab === 'system' && <AdminSettingsPage />}
    </div>
  );
};
