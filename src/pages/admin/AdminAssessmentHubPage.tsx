import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Database, Bot, Sliders, Layers } from 'lucide-react';
import { AdminQuestionBankPage } from './AdminQuestionBankPage';
import { AdminQuestionGenerationPage } from './AdminQuestionGenerationPage';
import { AdminAssessmentManagementPage } from './AdminAssessmentManagementPage';
import { AdminSkillsPage } from './AdminSkillsPage';

export type AdminAssessmentHubTab = 'questions' | 'review' | 'assessments' | 'skills';

export interface AdminAssessmentHubPageProps {
  defaultTab?: AdminAssessmentHubTab;
}

const TABS: Array<{ id: AdminAssessmentHubTab; label: string; icon: React.ReactNode }> = [
  { id: 'questions', label: 'Questions & Bulk Import', icon: <Database className="w-3.5 h-3.5" /> },
  { id: 'review', label: 'Review Queue & AI Generator', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'assessments', label: 'Assessment Builder & Attempts', icon: <Sliders className="w-3.5 h-3.5" /> },
  { id: 'skills', label: '6-Skill Policy', icon: <Layers className="w-3.5 h-3.5" /> },
];

export const AdminAssessmentHubPage: React.FC<AdminAssessmentHubPageProps> = ({
  defaultTab = 'questions',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab') as AdminAssessmentHubTab | null;
  const [activeTab, setActiveTab] = useState<AdminAssessmentHubTab>(
    queryTab && TABS.some((t) => t.id === queryTab) ? queryTab : defaultTab
  );

  useEffect(() => {
    if (queryTab && TABS.some((t) => t.id === queryTab)) {
      setActiveTab(queryTab);
    } else {
      setActiveTab(defaultTab);
    }
  }, [queryTab, defaultTab]);

  const handleSelectTab = (tab: AdminAssessmentHubTab) => {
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

      {activeTab === 'questions' && <AdminQuestionBankPage />}
      {activeTab === 'review' && <AdminQuestionGenerationPage />}
      {activeTab === 'assessments' && <AdminAssessmentManagementPage />}
      {activeTab === 'skills' && <AdminSkillsPage />}
    </div>
  );
};
