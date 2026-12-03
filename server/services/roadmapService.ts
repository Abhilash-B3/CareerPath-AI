import {
  generateUuid,
  getDb,
  intToBool,
  nowIso,
  parseJsonSafe,
  toJsonString,
} from '../database/connection';
import {
  CareerGapAnalysisPayload,
  CareerProfileItem,
  StudentSkillAnalysisPayload,
} from '../types/analytics';
import { DatabaseError } from '../utils/databaseErrors';
import {
  generateGeminiContentWithRetry,
  getConfiguredGeminiApiKey,
  getConfiguredGeminiModel,
} from '../utils/geminiClient';
import { QuestionSelectionService } from './questionSelectionService';
import { SkillGapService } from './skillGapService';
import { PerformanceComparisonService } from './performanceComparisonService';
import { AlgorithmLearningService } from './algorithmLearningService';
import { MlServiceClient } from './mlServiceClient';

export type RoadmapEvidenceStatus = 'insufficient_evidence' | 'partial_evidence' | 'ready';
export type RoadmapPriorityTier = 'critical' | 'high' | 'moderate' | 'maintenance' | 'diagnostic_needed';
export type MilestoneStatus = 'completed' | 'in_progress' | 'pending';

export interface RoadmapTopicLink {
  topic_id: string;
  slug: string;
  title: string;
  difficulty: string;
  estimated_minutes: number;
  status: string;
  route: string;
}

export interface RoadmapMilestone {
  milestone_id: string;
  order: number;
  skill_code: string;
  skill_name: string;
  title: string;
  description: string;
  status: MilestoneStatus;
  milestone_kind: 'algorithm_learning_topic' | 'diagnostic_benchmark' | 'practice_review';
  target_route: string;
  action_label: string;
  evidence_basis: string;
  prerequisite_milestone_ids: string[];
  topic_id?: string | null;
  category_code?: string | null;
  estimated_minutes?: number | null;
}

export interface RoadmapSkillTrack {
  priority_rank: number;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  priority_tier: RoadmapPriorityTier;
  priority_score: number;
  current_proficiency: number | null;
  target_proficiency: number | null;
  skill_gap: number | null;
  pre_post_delta_pp: number | null;
  evidence_status: 'evaluated' | 'insufficient_evidence';
  recommended_focus_topics: string[];
  recommended_focus_source: 'assessment_weak_topics' | 'curriculum_reference';
  why_recommended: string;
  prerequisites: string[];
  linked_learning_topics: RoadmapTopicLink[];
  milestones: RoadmapMilestone[];
  completed_milestones: number;
  total_milestones: number;
  track_progress_percentage: number;
}

export interface ComputedRoadmapPayload {
  student_id: string;
  generated_at: string;
  evidence_status: RoadmapEvidenceStatus;
  readiness_message: string;
  target_career: {
    career_profile_id: string | null;
    career_code: string | null;
    career_title: string | null;
    data_source: string | null;
    selection_basis:
      | 'explicit_student_selection'
      | 'latest_ml_prediction'
      | 'highest_priority_gap_profile'
      | 'default_first_profile'
      | 'none';
  };
  evidence_snapshot: {
    completed_attempts_count: number;
    evaluated_skills_count: number;
    comparable_pre_post_pairs_count: number;
    published_algorithm_topics_count: number;
    completed_algorithm_topics_count: number;
    in_progress_algorithm_topics_count: number;
    latest_ml_career_code: string | null;
    latest_ml_model_version: string | null;
  };
  overall_progress_percentage: number;
  completed_milestones_count: number;
  total_milestones_count: number;
  next_recommended_milestone: RoadmapMilestone | null;
  skill_tracks: RoadmapSkillTrack[];
  milestones: RoadmapMilestone[];
  plain_language_summary: string | null;
  plain_language_source: 'none' | 'gemini_grounded';
  plain_language_note: string;
  available_career_targets: Array<{
    id: string;
    career_code: string;
    career_title: string;
  }>;
  disclaimer: string;
}

const DEFAULT_TARGET_BENCHMARK = 75;

const SKILL_CURRICULUM_TOPICS: Record<string, string[]> = {
  SKILL_01: [
    'Data Types, Iteration & Functions',
    'Lists, Tuples, Sets & Dictionaries',
    'Comprehensions, Generators & Error Handling',
    'Standard Library & File/Memory Semantics',
  ],
  SKILL_02: [
    'Encapsulation, Classes & Constructors',
    'Inheritance, Method Resolution & Composition',
    'Polymorphism & Abstract Interfaces',
    'SOLID Principles & Core Design Patterns',
  ],
  SKILL_03: [
    'Arrays, Prefix Sums & Linked Lists',
    'Stacks, Queues & Hash Tables',
    'Trees, Binary Search Trees & Heaps',
    'Graph Representations & Traversals',
  ],
  SKILL_04: [
    'Asymptotic Complexity & Recursion',
    'Binary Search, Two Pointers & Sliding Window',
    'Sorting, Divide-and-Conquer & Greedy',
    'Graph Traversal & Dynamic Programming',
  ],
  SKILL_05: [
    'Relational Keys, Normalization & Constraints',
    'INNER, LEFT & Self Joins',
    'GROUP BY, HAVING & Subqueries',
    'Window Functions, CTEs & Indexing Basics',
  ],
  SKILL_06: [
    'Semantic HTML, Responsive CSS & DOM Events',
    'HTTP Methods, Status Codes & REST Contracts',
    'Async Fetch, State Lifecycle & Validation',
    'Authentication, XSS/CSRF Hygiene & API Security',
  ],
};

const SKILL_PREREQUISITE_MAP: Record<string, string[]> = {
  SKILL_01: [],
  SKILL_02: ['Python'],
  SKILL_03: ['Python', 'OOPs'],
  SKILL_04: ['Python', 'Data Structures'],
  SKILL_05: ['Python'],
  SKILL_06: ['Python', 'SQL'],
};

const ROADMAP_DISCLAIMER =
  'Personalized roadmaps are ordered deterministically from your recorded assessment scores, explicit Pre/Post comparisons, configured career skill targets, and Algorithm Learning progress. No external course outcomes or job placements are guaranteed.';

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export class RoadmapService {
  static computePersonalizedRoadmap(params: {
    studentId: string;
    approvedSkills: Array<{ skill_id: string; skill_code: string; skill_name: string; display_order: number }>;
    skillAnalysis: StudentSkillAnalysisPayload;
    comparisons: Array<{
      comparability?: { is_comparable?: boolean };
      skill_comparisons?: Array<{ skill_code: string; skill_name: string; improvement_pp: number | null }>;
    }>;
    careerProfiles: CareerProfileItem[];
    selectedCareerProfileId?: string | null;
    latestMlPrediction?: {
      predicted_career_code?: string | null;
      predicted_career_title?: string | null;
      model_version?: string | null;
    } | null;
    publishedTopics: Array<{
      id: string;
      slug: string;
      title: string;
      difficulty: string;
      estimated_minutes: number;
      category_code: string;
      skill_code: string;
      progress?: { status?: string };
    }>;
    weakTopicsBySkillCode?: Record<string, string[]>;
  }): ComputedRoadmapPayload {
    const approvedSkills = [...params.approvedSkills].sort(
      (a, b) => a.display_order - b.display_order
    );

    const evaluatedSkillsCount = params.skillAnalysis.skills.filter(
      (s) => s.status === 'evaluated' && s.current_proficiency !== null
    ).length;

    const completedTopicsCount = params.publishedTopics.filter(
      (t) => t.progress?.status === 'completed'
    ).length;
    const inProgressTopicsCount = params.publishedTopics.filter(
      (t) => t.progress?.status === 'in_progress'
    ).length;

    const hasAssessmentEvidence = params.skillAnalysis.completed_attempts_count > 0;
    const hasLearningEvidence = completedTopicsCount > 0 || inProgressTopicsCount > 0;

    let evidenceStatus: RoadmapEvidenceStatus = 'insufficient_evidence';
    if (hasAssessmentEvidence && evaluatedSkillsCount === approvedSkills.length) {
      evidenceStatus = 'ready';
    } else if (hasAssessmentEvidence || hasLearningEvidence) {
      evidenceStatus = 'partial_evidence';
    }

    let targetProfile: CareerProfileItem | null = null;
    let selectionBasis: ComputedRoadmapPayload['target_career']['selection_basis'] = 'none';

    if (params.careerProfiles.length > 0) {
      if (params.selectedCareerProfileId) {
        const explicit = params.careerProfiles.find((c) => c.id === params.selectedCareerProfileId);
        if (explicit) {
          targetProfile = explicit;
          selectionBasis = 'explicit_student_selection';
        }
      }

      if (!targetProfile && params.latestMlPrediction?.predicted_career_code) {
        const mlMatch = params.careerProfiles.find(
          (c) => c.career_code === params.latestMlPrediction?.predicted_career_code
        );
        if (mlMatch) {
          targetProfile = mlMatch;
          selectionBasis = 'latest_ml_prediction';
        }
      }

      if (!targetProfile && hasAssessmentEvidence) {
        let bestProfile: CareerProfileItem | null = null;
        let lowestGap = Number.POSITIVE_INFINITY;
        for (const cp of params.careerProfiles) {
          const gapRes = SkillGapService.computeCareerGapFromData(
            cp,
            params.skillAnalysis,
            approvedSkills
          );
          if (gapRes.overall_weighted_gap !== null && gapRes.overall_weighted_gap < lowestGap) {
            lowestGap = gapRes.overall_weighted_gap;
            bestProfile = cp;
          }
        }
        if (bestProfile) {
          targetProfile = bestProfile;
          selectionBasis = 'highest_priority_gap_profile';
        }
      }

      if (!targetProfile) {
        targetProfile = params.careerProfiles[0];
        selectionBasis = 'default_first_profile';
      }
    }

    const gapReport: CareerGapAnalysisPayload | null = targetProfile
      ? SkillGapService.computeCareerGapFromData(targetProfile, params.skillAnalysis, approvedSkills)
      : null;

    const comparablePairs = (params.comparisons || []).filter(
      (c) => c.comparability?.is_comparable
    );
    const latestPair = comparablePairs[0] || null;
    const deltaBySkillCode = new Map<string, number>();
    if (latestPair?.skill_comparisons) {
      for (const sc of latestPair.skill_comparisons) {
        if (sc.improvement_pp !== null && sc.improvement_pp !== undefined) {
          deltaBySkillCode.set(sc.skill_code, Number(sc.improvement_pp));
        }
      }
    }

    const skillMap = new Map(params.skillAnalysis.skills.map((s) => [s.skill_code, s]));
    const gapItemMap = new Map((gapReport?.skills || []).map((g) => [g.skill_code, g]));

    const rawTracks: Array<
      Omit<
        RoadmapSkillTrack,
        'priority_rank' | 'milestones' | 'completed_milestones' | 'total_milestones' | 'track_progress_percentage'
      > & { display_order: number }
    > = [];

    for (const skill of approvedSkills) {
      const prof = skillMap.get(skill.skill_code);
      const gapItem = gapItemMap.get(skill.skill_code);
      const prePostDelta = deltaBySkillCode.has(skill.skill_code)
        ? deltaBySkillCode.get(skill.skill_code)!
        : null;

      const currentProficiency =
        prof && prof.status === 'evaluated' && prof.current_proficiency !== null
          ? Number(prof.current_proficiency)
          : null;

      const targetProficiency =
        gapItem?.target_proficiency !== null && gapItem?.target_proficiency !== undefined
          ? Number(gapItem.target_proficiency)
          : DEFAULT_TARGET_BENCHMARK;

      const skillGap =
        currentProficiency !== null
          ? round2(Math.max(0, targetProficiency - currentProficiency))
          : null;

      let priorityScore = 0;
      let priorityTier: RoadmapPriorityTier = 'maintenance';

      if (currentProficiency === null) {
        priorityScore = 50 - skill.display_order * 0.1;
        priorityTier = 'diagnostic_needed';
      } else {
        const importanceWeight = Number(gapItem?.importance_weight || 1.0);
        const baselineDeficit = Math.max(0, 75 - currentProficiency);
        const gapComponent = (skillGap ?? baselineDeficit) * importanceWeight;
        const declinePenalty = prePostDelta !== null && prePostDelta < 0 ? Math.abs(prePostDelta) * 0.5 : 0;
        const foundationalBonus = currentProficiency < 50 ? 15 : currentProficiency < 60 ? 8 : 0;

        priorityScore = round2(gapComponent + declinePenalty + foundationalBonus);

        if ((skillGap !== null && skillGap > 25) || currentProficiency < 50) {
          priorityTier = 'critical';
        } else if ((skillGap !== null && skillGap > 10) || currentProficiency < 65) {
          priorityTier = 'high';
        } else if ((skillGap !== null && skillGap > 0) || currentProficiency < targetProficiency) {
          priorityTier = 'moderate';
        } else {
          priorityTier = 'maintenance';
        }
      }

      const weakAssessmentTopics = params.weakTopicsBySkillCode?.[skill.skill_code] || [];
      const focusTopics =
        weakAssessmentTopics.length > 0
          ? weakAssessmentTopics
          : SKILL_CURRICULUM_TOPICS[skill.skill_code] || [];

      const relevantTopics = (params.publishedTopics || [])
        .filter((t) => t.skill_code === skill.skill_code)
        .sort((a, b) => {
          const rank = (s?: string) => (s === 'in_progress' ? 0 : s === 'not_started' ? 1 : 2);
          return rank(a.progress?.status) - rank(b.progress?.status);
        })
        .map<RoadmapTopicLink>((t) => ({
          topic_id: t.id,
          slug: t.slug,
          title: t.title,
          difficulty: t.difficulty,
          estimated_minutes: t.estimated_minutes,
          status: t.progress?.status || 'not_started',
          route: `/student/algorithm-learning?category=${t.category_code}&topicId=${t.id}`,
        }));

      let whyRecommended = '';
      if (currentProficiency === null) {
        whyRecommended = `No finalized assessment evidence recorded for ${skill.skill_name} yet. Complete a standardized 6-skill assessment to benchmark this domain.`;
      } else if (skillGap !== null && skillGap > 0) {
        const targetLabel = targetProfile
          ? `${targetProfile.career_title} target (${targetProficiency}%)`
          : `benchmark (${targetProficiency}%)`;
        const deltaNote =
          prePostDelta !== null
            ? ` Latest Pre/Post delta: ${prePostDelta > 0 ? '+' : ''}${prePostDelta.toFixed(1)} pp.`
            : '';
        whyRecommended = `Current weighted proficiency is ${currentProficiency.toFixed(1)}%, leaving a ${skillGap.toFixed(1)} pt gap below the ${targetLabel}.${deltaNote}`;
      } else {
        whyRecommended = `Current proficiency (${currentProficiency.toFixed(1)}%) meets or exceeds the ${targetProficiency}% reference target. Maintain readiness through periodic review.`;
      }

      rawTracks.push({
        display_order: skill.display_order,
        skill_id: skill.skill_id,
        skill_code: skill.skill_code,
        skill_name: skill.skill_name,
        priority_tier: priorityTier,
        priority_score: priorityScore,
        current_proficiency: currentProficiency,
        target_proficiency: targetProficiency,
        skill_gap: skillGap,
        pre_post_delta_pp: prePostDelta,
        evidence_status: currentProficiency !== null ? 'evaluated' : 'insufficient_evidence',
        recommended_focus_topics: focusTopics,
        recommended_focus_source:
          weakAssessmentTopics.length > 0 ? 'assessment_weak_topics' : 'curriculum_reference',
        why_recommended: whyRecommended,
        prerequisites: SKILL_PREREQUISITE_MAP[skill.skill_code] || [],
        linked_learning_topics: relevantTopics,
      });
    }

    rawTracks.sort((a, b) => {
      if (b.priority_score !== a.priority_score) {
        return b.priority_score - a.priority_score;
      }
      return a.display_order - b.display_order;
    });

    const allMilestones: RoadmapMilestone[] = [];
    let milestoneCounter = 0;

    const diagnosticIdBySkillName = new Map<string, string>();
    for (const track of rawTracks) {
      diagnosticIdBySkillName.set(track.skill_name, `ms-${track.skill_code.toLowerCase()}-benchmark`);
    }

    const skillTracks: RoadmapSkillTrack[] = rawTracks.map((track, idx) => {
      const trackMilestones: RoadmapMilestone[] = [];
      const prereqIds = track.prerequisites
        .map((pName) => diagnosticIdBySkillName.get(pName))
        .filter((id): id is string => Boolean(id));

      const benchmarkStatus: MilestoneStatus =
        track.current_proficiency === null
          ? 'pending'
          : track.current_proficiency >= (track.target_proficiency ?? DEFAULT_TARGET_BENCHMARK)
          ? 'completed'
          : 'in_progress';

      milestoneCounter += 1;
      const benchId = `ms-${track.skill_code.toLowerCase()}-benchmark`;
      trackMilestones.push({
        milestone_id: benchId,
        order: milestoneCounter,
        skill_code: track.skill_code,
        skill_name: track.skill_name,
        title:
          track.current_proficiency === null
            ? `Establish ${track.skill_name} Diagnostic Baseline`
            : benchmarkStatus === 'completed'
            ? `${track.skill_name} Benchmark Achieved (${track.current_proficiency.toFixed(1)}% ≥ ${track.target_proficiency}%)`
            : `Close ${track.skill_name} Skill Gap (${track.current_proficiency.toFixed(1)}% → ${track.target_proficiency}%)`,
        description:
          track.current_proficiency === null
            ? `Complete a standardized 6-skill assessment to establish verified ${track.skill_name} proficiency (8–10 questions).`
            : `Focus on: ${track.recommended_focus_topics.slice(0, 3).join(', ')}.`,
        status: benchmarkStatus,
        milestone_kind: 'diagnostic_benchmark',
        target_route:
          benchmarkStatus === 'completed' ? '/student/skill-analysis' : '/student/assessments',
        action_label:
          benchmarkStatus === 'completed'
            ? 'Inspect Skill Breakdown'
            : track.current_proficiency === null
            ? 'Take Diagnostic Assessment'
            : 'Retake Post/Practice Assessment',
        evidence_basis: track.why_recommended,
        prerequisite_milestone_ids: prereqIds,
      });

      if (track.skill_code === 'SKILL_03' || track.skill_code === 'SKILL_04') {
        const selectedTopics = track.linked_learning_topics.slice(0, 4);
        selectedTopics.forEach((topic) => {
          milestoneCounter += 1;
          const mStatus: MilestoneStatus =
            topic.status === 'completed'
              ? 'completed'
              : topic.status === 'in_progress'
              ? 'in_progress'
              : 'pending';
          trackMilestones.push({
            milestone_id: `ms-topic-${topic.slug}`,
            order: milestoneCounter,
            skill_code: track.skill_code,
            skill_name: track.skill_name,
            title: `Study & Practice: ${topic.title}`,
            description: `Complete the 13-part structured ${track.skill_name} lesson and verified practice exercises (${topic.difficulty}, ~${topic.estimated_minutes} min).`,
            status: mStatus,
            milestone_kind: 'algorithm_learning_topic',
            target_route: topic.route,
            action_label:
              mStatus === 'completed'
                ? 'Review Completed Lesson'
                : mStatus === 'in_progress'
                ? 'Continue Lesson'
                : 'Start Lesson',
            evidence_basis: `Live Phase 7 Algorithm Learning status: ${topic.status}.`,
            prerequisite_milestone_ids: [benchId],
            topic_id: topic.topic_id,
            category_code:
              track.skill_code === 'SKILL_03' ? 'DATA_STRUCTURES' : 'ALGORITHMS',
            estimated_minutes: topic.estimated_minutes,
          });
        });
      } else {
        milestoneCounter += 1;
        const reviewStatus: MilestoneStatus =
          track.current_proficiency !== null && track.current_proficiency >= 60
            ? 'completed'
            : track.current_proficiency !== null
            ? 'in_progress'
            : 'pending';
        trackMilestones.push({
          milestone_id: `ms-${track.skill_code.toLowerCase()}-core-review`,
          order: milestoneCounter,
          skill_code: track.skill_code,
          skill_name: track.skill_name,
          title: `Core ${track.skill_name} Concept Mastery (>= 60% Threshold)`,
          description: `Consolidate ${track.recommended_focus_topics.join(' · ')} and verify progress in subsequent standardized assessments.`,
          status: reviewStatus,
          milestone_kind: 'practice_review',
          target_route: '/student/skill-analysis',
          action_label: 'Review Skill & Subtopics',
          evidence_basis:
            track.current_proficiency !== null
              ? `Measured weighted proficiency: ${track.current_proficiency.toFixed(1)}% (passing threshold: 60%).`
              : 'Requires at least one finalized assessment attempt.',
          prerequisite_milestone_ids: [benchId],
        });
      }

      const completedInTrack = trackMilestones.filter((m) => m.status === 'completed').length;
      const totalInTrack = trackMilestones.length;
      const trackProgress =
        totalInTrack > 0 ? round2((completedInTrack / totalInTrack) * 100) : 0;

      allMilestones.push(...trackMilestones);

      return {
        priority_rank: idx + 1,
        skill_id: track.skill_id,
        skill_code: track.skill_code,
        skill_name: track.skill_name,
        priority_tier: track.priority_tier,
        priority_score: track.priority_score,
        current_proficiency: track.current_proficiency,
        target_proficiency: track.target_proficiency,
        skill_gap: track.skill_gap,
        pre_post_delta_pp: track.pre_post_delta_pp,
        evidence_status: track.evidence_status,
        recommended_focus_topics: track.recommended_focus_topics,
        recommended_focus_source: track.recommended_focus_source,
        why_recommended: track.why_recommended,
        prerequisites: track.prerequisites,
        linked_learning_topics: track.linked_learning_topics,
        milestones: trackMilestones,
        completed_milestones: completedInTrack,
        total_milestones: totalInTrack,
        track_progress_percentage: trackProgress,
      };
    });

    const completedMilestonesCount = allMilestones.filter((m) => m.status === 'completed').length;
    const totalMilestonesCount = allMilestones.length;
    const overallProgressPercentage =
      totalMilestonesCount > 0
        ? round2((completedMilestonesCount / totalMilestonesCount) * 100)
        : 0;

    const nextRecommendedMilestone =
      allMilestones.find((m) => m.status === 'in_progress') ||
      allMilestones.find((m) => m.status === 'pending') ||
      null;

    const readinessMessage =
      evidenceStatus === 'insufficient_evidence'
        ? 'No finalized 6-skill assessments or Algorithm Learning progress recorded yet. Milestones below are ordered in foundational prerequisite sequence—complete a diagnostic assessment to unlock score-driven prioritization.'
        : evidenceStatus === 'partial_evidence'
        ? 'Roadmap reflects your currently available evidence. Complete a full 6-skill assessment to calibrate every domain against your target career profile.'
        : `Roadmap calibrated across all 6 approved skills using ${params.skillAnalysis.completed_attempts_count} finalized assessment(s) and live Algorithm Learning progress.`;

    return {
      student_id: params.studentId,
      generated_at: new Date().toISOString(),
      evidence_status: evidenceStatus,
      readiness_message: readinessMessage,
      target_career: {
        career_profile_id: targetProfile?.id || null,
        career_code: targetProfile?.career_code || null,
        career_title: targetProfile?.career_title || null,
        data_source: targetProfile?.data_source || null,
        selection_basis: selectionBasis,
      },
      evidence_snapshot: {
        completed_attempts_count: params.skillAnalysis.completed_attempts_count,
        evaluated_skills_count: evaluatedSkillsCount,
        comparable_pre_post_pairs_count: comparablePairs.length,
        published_algorithm_topics_count: params.publishedTopics.length,
        completed_algorithm_topics_count: completedTopicsCount,
        in_progress_algorithm_topics_count: inProgressTopicsCount,
        latest_ml_career_code: params.latestMlPrediction?.predicted_career_code || null,
        latest_ml_model_version: params.latestMlPrediction?.model_version || null,
      },
      overall_progress_percentage: overallProgressPercentage,
      completed_milestones_count: completedMilestonesCount,
      total_milestones_count: totalMilestonesCount,
      next_recommended_milestone: nextRecommendedMilestone,
      skill_tracks: skillTracks,
      milestones: allMilestones,
      plain_language_summary: null,
      plain_language_source: 'none',
      plain_language_note:
        'Plain-language summary is optional and only generated when requested over verified deterministic roadmap data.',
      available_career_targets: params.careerProfiles.map((cp) => ({
        id: cp.id,
        career_code: cp.career_code,
        career_title: cp.career_title,
      })),
      disclaimer: ROADMAP_DISCLAIMER,
    };
  }

  static async generateGroundedSummary(
    roadmap: ComputedRoadmapPayload
  ): Promise<{ summary: string | null; source: 'none' | 'gemini_grounded'; note: string }> {
    if (roadmap.evidence_status === 'insufficient_evidence') {
      return {
        summary: null,
        source: 'none',
        note: 'Insufficient assessment/learning evidence for personalized AI narrative; deterministic prerequisite track shown.',
      };
    }

    const apiKey = getConfiguredGeminiApiKey();
    if (!apiKey) {
      return {
        summary: null,
        source: 'none',
        note: 'Deterministic roadmap tracks and milestones are active; optional Gemini summary skipped (GEMINI_API_KEY not configured).',
      };
    }

    try {
      const topTracks = roadmap.skill_tracks
        .slice(0, 3)
        .map(
          (t) =>
            `- ${t.skill_name} (Priority: ${t.priority_tier}, Current: ${
              t.current_proficiency !== null ? `${t.current_proficiency}%` : 'not evaluated'
            }, Target: ${t.target_proficiency ?? 75}%, Gap: ${
              t.skill_gap !== null ? `${t.skill_gap} pts` : 'N/A'
            })`
        )
        .join('\n');

      const prompt = [
        'Write a concise 2-3 sentence study plan summary for an engineering student based STRICTLY on these computed CareerPath AI roadmap numbers.',
        'Do NOT invent scores, external websites, external course names, or guaranteed career outcomes.',
        `Target Career Profile: ${roadmap.target_career.career_title || 'General 6-Skill Readiness'}`,
        `Overall Milestone Completion: ${roadmap.completed_milestones_count}/${roadmap.total_milestones_count} (${roadmap.overall_progress_percentage}%)`,
        'Top Priority Skills:',
        topTracks,
        `Next Recommended Milestone: ${roadmap.next_recommended_milestone?.title || 'Maintain proficiency'}`,
      ].join('\n');

      const modelName = getConfiguredGeminiModel();
      const response = await generateGeminiContentWithRetry(
        {
          model: modelName,
          contents: prompt,
        },
        { apiKey, contextLabel: 'Roadmap summary generation' }
      );
      const text = (response.text || '').trim();
      if (!text) {
        return {
          summary: null,
          source: 'none',
          note: 'Optional Gemini summary returned empty text; deterministic roadmap remains complete.',
        };
      }
      return {
        summary: text,
        source: 'gemini_grounded',
        note: 'Plain-language study summary generated strictly from computed roadmap metrics.',
      };
    } catch {
      return {
        summary: null,
        source: 'none',
        note: 'Optional plain-language summary temporarily unavailable; deterministic roadmap remains complete.',
      };
    }
  }

  /**
   * Collects optional weak subtopic names from the student's actual incorrect answers
   * in finalized assessments using the exact SQLite schema columns (`assessment_attempt_id`, `topic_name`).
   */
  private static loadWeakAssessmentTopics(studentId: string): Record<string, string[]> {
    try {
      const db = getDb();
      const attempts = db
        .prepare(
          `SELECT id FROM assessment_attempts
           WHERE student_id = ? AND status IN ('submitted', 'expired') AND finalized_at IS NOT NULL
           ORDER BY finalized_at DESC
           LIMIT 3`
        )
        .all(studentId) as Array<{ id: string }>;

      if (attempts.length === 0) return {};
      const placeholders = attempts.map(() => '?').join(',');

      const rows = db
        .prepare(
          `SELECT s.skill_code, COALESCE(st.topic_name, aq.topic_name) AS topic_name
           FROM student_answers sa
           INNER JOIN assessment_questions aq ON aq.id = sa.assessment_question_id
           INNER JOIN skills s ON s.id = aq.skill_id
           LEFT JOIN skill_topics st ON st.id = aq.topic_id
           WHERE sa.assessment_attempt_id IN (${placeholders})
             AND sa.is_correct = 0`
        )
        .all(...attempts.map((a) => a.id)) as Array<{ skill_code: string; topic_name: string | null }>;

      const topicCounts = new Map<string, Map<string, number>>();
      for (const row of rows) {
        if (!row.skill_code || !row.topic_name) continue;
        const byTopic = topicCounts.get(row.skill_code) || new Map<string, number>();
        byTopic.set(row.topic_name, (byTopic.get(row.topic_name) || 0) + 1);
        topicCounts.set(row.skill_code, byTopic);
      }

      const result: Record<string, string[]> = {};
      for (const [skillCode, byTopic] of topicCounts.entries()) {
        result[skillCode] = [...byTopic.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([name]) => name);
      }
      return result;
    } catch {
      return {};
    }
  }

  static async getStudentRoadmap(
    studentId: string,
    options: { careerProfileId?: string | null; includeAiSummary?: boolean } = {}
  ): Promise<{
    roadmap: ComputedRoadmapPayload;
    history_count: number;
    persistence_status: 'persisted' | 'live_computed';
  }> {
    const [
      approvedSkills,
      skillAnalysis,
      comparisons,
      careerProfiles,
      publishedTopics,
      recentPredictions,
    ] = await Promise.all([
      QuestionSelectionService.getApprovedSkillRules(),
      SkillGapService.getStudentSkillAnalysis(studentId),
      PerformanceComparisonService.listStudentComparisons(studentId).catch(() => []),
      SkillGapService.listCareerProfiles(false).catch(() => []),
      AlgorithmLearningService.listPublishedTopics(studentId, {}).catch(() => []),
      MlServiceClient.listStudentPredictions(studentId, 1).catch(() => []),
    ]);

    const weakTopicsBySkillCode = this.loadWeakAssessmentTopics(studentId);

    const roadmap = this.computePersonalizedRoadmap({
      studentId,
      approvedSkills,
      skillAnalysis,
      comparisons,
      careerProfiles,
      selectedCareerProfileId: options.careerProfileId || null,
      latestMlPrediction: recentPredictions[0] || null,
      publishedTopics,
      weakTopicsBySkillCode,
    });

    if (options.includeAiSummary) {
      const aiRes = await this.generateGroundedSummary(roadmap);
      roadmap.plain_language_summary = aiRes.summary;
      roadmap.plain_language_source = aiRes.source;
      roadmap.plain_language_note = aiRes.note;
    }

    const db = getDb();
    const cntRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM student_learning_roadmaps WHERE student_id = ?`)
      .get(studentId) as { cnt: number };
    const historyCount = Number(cntRow.cnt || 0);

    return {
      roadmap,
      history_count: historyCount,
      persistence_status: historyCount > 0 ? 'persisted' : 'live_computed',
    };
  }

  static async generateAndPersistRoadmapSnapshot(
    studentId: string,
    options: {
      careerProfileId?: string | null;
      triggerReason?:
        | 'manual_refresh'
        | 'assessment_completed'
        | 'career_target_selected'
        | 'learning_progress_updated';
      includeAiSummary?: boolean;
    } = {}
  ) {
    const computed = await this.getStudentRoadmap(studentId, {
      careerProfileId: options.careerProfileId || null,
      includeAiSummary: options.includeAiSummary !== false,
    });

    const db = getDb();
    const roadmap = computed.roadmap;
    const snapshotId = generateUuid();
    const now = nowIso();

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE student_learning_roadmaps SET is_current = 0 WHERE student_id = ? AND is_current = 1`
        ).run(studentId);

        db.prepare(
          `INSERT INTO student_learning_roadmaps (
             id, student_id, trigger_reason, evidence_status,
             target_career_profile_id, target_career_code, target_career_title, target_career_source,
             overall_progress_percentage, completed_milestones_count, total_milestones_count,
             evidence_snapshot, skill_tracks, milestones,
             plain_language_summary, plain_language_source, is_current, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        ).run(
          snapshotId,
          studentId,
          options.triggerReason || 'manual_refresh',
          roadmap.evidence_status,
          roadmap.target_career.career_profile_id,
          roadmap.target_career.career_code,
          roadmap.target_career.career_title,
          roadmap.target_career.data_source,
          roadmap.overall_progress_percentage,
          roadmap.completed_milestones_count,
          roadmap.total_milestones_count,
          toJsonString(roadmap.evidence_snapshot, '{}'),
          toJsonString(roadmap.skill_tracks, '[]'),
          toJsonString(roadmap.milestones, '[]'),
          roadmap.plain_language_summary,
          roadmap.plain_language_source,
          now
        );
      });
      tx();

      return {
        roadmap,
        snapshot_id: snapshotId,
        created_at: now,
        history_count: computed.history_count + 1,
        persistence_status: 'persisted' as const,
      };
    } catch (err: any) {
      throw new DatabaseError(`Failed to save roadmap snapshot: ${err?.message || err}`, 500);
    }
  }

  static async listStudentRoadmapHistory(studentId: string, limit = 15) {
    const db = getDb();
    const clamped = Math.min(50, Math.max(1, limit));

    const rows = db
      .prepare(
        `SELECT id, trigger_reason, evidence_status, target_career_code, target_career_title,
                overall_progress_percentage, completed_milestones_count, total_milestones_count,
                evidence_snapshot, plain_language_summary, plain_language_source, is_current, created_at
         FROM student_learning_roadmaps
         WHERE student_id = ?
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(studentId, clamped) as any[];

    return {
      snapshots: rows.map((r) => ({
        ...r,
        overall_progress_percentage: Number(r.overall_progress_percentage || 0),
        completed_milestones_count: Number(r.completed_milestones_count || 0),
        total_milestones_count: Number(r.total_milestones_count || 0),
        evidence_snapshot: parseJsonSafe<Record<string, any>>(r.evidence_snapshot, {}),
        is_current: intToBool(r.is_current),
      })),
      persistence_status: 'persisted' as const,
    };
  }
}
