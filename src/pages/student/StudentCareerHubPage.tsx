import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Map } from 'lucide-react';
import { StudentCareerRecommendationsPage } from './StudentCareerRecommendationsPage';
import { StudentLearningRoadmapPage } from './StudentLearningRoadmapPage';

export type CareerHubTab = 'recommendations' | 'roadmap';

export interface StudentCareerHubPageProps {
  defaultTab?: CareerHubTab;
}

const TABS: Array<{ id: CareerHubTab; label: string; icon: React.ReactNode }> = [
  { id: 'recommendations', label: 'Career & XAI Insights', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'roadmap', label: 'Personalized Roadmap', icon: <Map className="w-3.5 h-3.5" /> },
];

export const StudentCareerHubPage: React.FC<StudentCareerHubPageProps> = ({
  defaultTab = 'recommendations',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab') as CareerHubTab | null;
  const [activeTab, setActiveTab] = useState<CareerHubTab>(
    queryTab && TABS.some((t) => t.id === queryTab) ? queryTab : defaultTab
  );

  useEffect(() => {
    if (queryTab && TABS.some((t) => t.id === queryTab)) {
      setActiveTab(queryTab);
    } else {
      setActiveTab(defaultTab);
    }
  }, [queryTab, defaultTab]);

  const handleSelectTab = (tab: CareerHubTab) => {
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

      {activeTab === 'recommendations' && <StudentCareerRecommendationsPage />}
      {activeTab === 'roadmap' && <StudentLearningRoadmapPage />}
    </div>
  );
};
