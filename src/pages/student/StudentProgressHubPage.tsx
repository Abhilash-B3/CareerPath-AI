import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Target, History } from 'lucide-react';
import { StudentPerformancePage } from './StudentPerformancePage';
import { StudentSkillAnalysisPage } from './StudentSkillAnalysisPage';
import { StudentAssessmentHistoryPage } from './StudentAssessmentHistoryPage';

export type ProgressHubTab = 'performance' | 'skills' | 'history';

export interface StudentProgressHubPageProps {
  defaultTab?: ProgressHubTab;
}

const TABS: Array<{ id: ProgressHubTab; label: string; icon: React.ReactNode }> = [
  { id: 'performance', label: 'Pre / Post Performance', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { id: 'skills', label: '6-Skill Gap Analysis', icon: <Target className="w-3.5 h-3.5" /> },
  { id: 'history', label: 'Assessment History', icon: <History className="w-3.5 h-3.5" /> },
];

export const StudentProgressHubPage: React.FC<StudentProgressHubPageProps> = ({
  defaultTab = 'performance',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab') as ProgressHubTab | null;
  const [activeTab, setActiveTab] = useState<ProgressHubTab>(
    queryTab && TABS.some((t) => t.id === queryTab) ? queryTab : defaultTab
  );

  useEffect(() => {
    if (queryTab && TABS.some((t) => t.id === queryTab)) {
      setActiveTab(queryTab);
    } else {
      setActiveTab(defaultTab);
    }
  }, [queryTab, defaultTab]);

  const handleSelectTab = (tab: ProgressHubTab) => {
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

      {activeTab === 'performance' && <StudentPerformancePage />}
      {activeTab === 'skills' && <StudentSkillAnalysisPage />}
      {activeTab === 'history' && <StudentAssessmentHistoryPage />}
    </div>
  );
};
