import { CareerGapAnalysisPayload, CareerProfileItem, StudentSkillAnalysisPayload } from '../types/analytics';
import { DatabaseError } from '../utils/databaseErrors';
import {
  generateGeminiContentWithRetry,
  getConfiguredGeminiApiKey,
  getConfiguredGeminiModel,
} from '../utils/geminiClient';

export interface RankedPredictionInput {
  rank: number;
  career_code: string;
  probability: number;
  probability_percentage: number;
}

export interface MappedRankedPrediction extends RankedPredictionInput {
  career_title: string | null;
  career_profile_id: string | null;
  mapping_status: 'mapped' | 'unmapped';
}

export interface CareerLabelMappingResult {
  matchedCareerProfile: CareerProfileItem | null;
  predictedCareerTitle: string | null;
  careerMappingStatus: 'mapped' | 'partially_supported' | 'unmapped';
  unmappedCareerCodes: string[];
  rankedPredictions: MappedRankedPrediction[];
}

export interface PersonalizedSkillRecommendation {
  skill_code: string;
  skill_name: string;
  current_proficiency: number | null;
  target_proficiency: number | null;
  gap: number | null;
  gap_status: string;
  recommended_route: string;
  recommended_action_label: string;
  learning_topics: Array<{
    topic_id: string;
    title: string;
    slug: string;
    category_code: string;
    difficulty: string;
    progress_status: string;
    route: string;
  }>;
}

export interface GroundedPlainLanguageResult {
  plain_language_summary: string | null;
  plain_language_source: 'none' | 'gemini_grounded';
  note: string;
}

export class XaiGuidanceService {
  static assertExplanationOwnership(recordStudentId: string, requestingStudentId: string): void {
    if (!recordStudentId || !requestingStudentId || recordStudentId !== requestingStudentId) {
      throw new DatabaseError(
        'Access denied: You may only view your own career prediction explanations.',
        403,
        'FORBIDDEN'
      );
    }
  }

  static mapModelLabelsToCareerProfiles(
    predictedCareerCode: string | null | undefined,
    rankedPredictions: RankedPredictionInput[],
    careerProfiles: CareerProfileItem[]
  ): CareerLabelMappingResult {
    const byCode = new Map<string, CareerProfileItem>();
    for (const cp of careerProfiles) {
      if (cp.career_code) {
        byCode.set(cp.career_code, cp);
      }
    }

    const mappedRanked: MappedRankedPrediction[] = (rankedPredictions || []).map((item) => {
      const matched = byCode.get(item.career_code) || null;
      return {
        ...item,
        career_title: matched ? matched.career_title : null,
        career_profile_id: matched ? matched.id : null,
        mapping_status: matched ? 'mapped' : 'unmapped',
      };
    });

    const unmappedCodes = Array.from(
      new Set(mappedRanked.filter((r) => r.mapping_status === 'unmapped').map((r) => r.career_code))
    );

    const primaryMatch = predictedCareerCode ? byCode.get(predictedCareerCode) || null : null;

    let careerMappingStatus: 'mapped' | 'partially_supported' | 'unmapped' = 'mapped';
    if (!primaryMatch) {
      careerMappingStatus = 'unmapped';
    } else if (unmappedCodes.length > 0) {
      careerMappingStatus = 'partially_supported';
    }

    return {
      matchedCareerProfile: primaryMatch,
      predictedCareerTitle: primaryMatch ? primaryMatch.career_title : null,
      careerMappingStatus,
      unmappedCareerCodes: unmappedCodes,
      rankedPredictions: mappedRanked,
    };
  }

  static buildPersonalizedGuidance(params: {
    gapReport: CareerGapAnalysisPayload | null;
    studentAnalysis: StudentSkillAnalysisPayload;
    publishedTopics: Array<{
      id: string;
      slug: string;
      title: string;
      difficulty: string;
      category_code: string;
      skill_code: string;
      progress?: { status?: string };
    }>;
  }): {
    recommendations: PersonalizedSkillRecommendation[];
    guidance_note: string;
  } {
    const dsTopics = (params.publishedTopics || []).filter(
      (t) => t.skill_code === 'SKILL_03' || t.category_code === 'DATA_STRUCTURES'
    );
    const algoTopics = (params.publishedTopics || []).filter(
      (t) => t.skill_code === 'SKILL_04' || t.category_code === 'ALGORITHMS'
    );

    const prioritizeTopics = (topics: typeof dsTopics) =>
      [...topics]
        .sort((a, b) => {
          const rankStatus = (s?: string) => (s === 'in_progress' ? 0 : s === 'not_started' ? 1 : 2);
          return rankStatus(a.progress?.status) - rankStatus(b.progress?.status);
        })
        .slice(0, 3)
        .map((t) => ({
          topic_id: t.id,
          title: t.title,
          slug: t.slug,
          category_code: t.category_code,
          difficulty: t.difficulty,
          progress_status: t.progress?.status || 'not_started',
          route: `/student/algorithm-learning?category=${t.category_code}`,
        }));

    if (params.gapReport && Array.isArray(params.gapReport.skills)) {
      const sortedGaps = [...params.gapReport.skills].sort(
        (a, b) => (b.gap ?? -1) * (b.importance_weight || 1) - (a.gap ?? -1) * (a.importance_weight || 1)
      );

      const recommendations: PersonalizedSkillRecommendation[] = sortedGaps
        .filter((s) => (s.gap !== null && s.gap > 0) || s.skill_code === 'SKILL_03' || s.skill_code === 'SKILL_04')
        .slice(0, 6)
        .map((s) => {
          const isDs = s.skill_code === 'SKILL_03';
          const isAlgo = s.skill_code === 'SKILL_04';
          const topics = isDs ? prioritizeTopics(dsTopics) : isAlgo ? prioritizeTopics(algoTopics) : [];

          return {
            skill_code: s.skill_code,
            skill_name: s.skill_name,
            current_proficiency: s.current_proficiency,
            target_proficiency: s.target_proficiency,
            gap: s.gap,
            gap_status: s.gap_status,
            recommended_route:
              isDs || isAlgo
                ? `/student/algorithm-learning?category=${isDs ? 'DATA_STRUCTURES' : 'ALGORITHMS'}`
                : '/student/learning-roadmap',
            recommended_action_label:
              isDs || isAlgo
                ? `Practice ${s.skill_name} in Algorithm Learning Module`
                : `Review ${s.skill_name} in Learning Roadmap`,
            learning_topics: topics,
          };
        });

      return {
        recommendations,
        guidance_note:
          'Recommendations pair your Phase 6 proficiency gaps against configured reference requirements with available learning modules. Closing skill gaps strengthens readiness indicators and is not a deterministic guarantee of model label reassignment.',
      };
    }

    const orderedSkills = [...(params.studentAnalysis.skills || [])].sort(
      (a, b) => (a.current_proficiency ?? 0) - (b.current_proficiency ?? 0)
    );

    const recommendations: PersonalizedSkillRecommendation[] = orderedSkills.slice(0, 4).map((s) => {
      const isDs = s.skill_code === 'SKILL_03';
      const isAlgo = s.skill_code === 'SKILL_04';
      const topics = isDs ? prioritizeTopics(dsTopics) : isAlgo ? prioritizeTopics(algoTopics) : [];
      return {
        skill_code: s.skill_code,
        skill_name: s.skill_name,
        current_proficiency: s.current_proficiency,
        target_proficiency: null,
        gap: null,
        gap_status: s.status === 'evaluated' ? 'no_mapped_career_target' : 'insufficient_evidence',
        recommended_route:
          isDs || isAlgo
            ? `/student/algorithm-learning?category=${isDs ? 'DATA_STRUCTURES' : 'ALGORITHMS'}`
            : '/student/skill-analysis',
        recommended_action_label:
          isDs || isAlgo ? `Open ${s.skill_name} Learning Topics` : `Inspect ${s.skill_name} Analysis`,
        learning_topics: topics,
      };
    });

    return {
      recommendations,
      guidance_note:
        'Predicted ML class does not match an active curated career profile in the database; guidance falls back to your lowest-scoring approved assessment skills.',
    };
  }

  static buildGroundedGeminiPrompt(verifiedPayload: {
    predictedCareerCode: string;
    predictedCareerTitle: string | null;
    modelVersion: string;
    topProbabilityPct: number;
    decisionPath: Array<{ rule_summary: string }>;
    leafSummary: string;
    topGlobalFeatures: Array<{ skill_name: string; importance_percentage: number }>;
    priorityGapSkills: string[];
  }): string {
    const pathLines =
      verifiedPayload.decisionPath.length > 0
        ? verifiedPayload.decisionPath.map((s, i) => `  ${i + 1}. ${s.rule_summary}`).join('\n')
        : '  (Single-node root classification)';
    const globalLines = verifiedPayload.topGlobalFeatures
      .slice(0, 4)
      .map((f) => `  - ${f.skill_name}: ${f.importance_percentage}%`)
      .join('\n');
    const gapList =
      verifiedPayload.priorityGapSkills.length > 0
        ? verifiedPayload.priorityGapSkills.join(', ')
        : 'None identified against mapped target profile';

    return [
      'Summarize the following ALREADY COMPUTED Decision Tree career prediction explanation in 2-3 clear, encouraging sentences for a university CS student.',
      'STRICT RULES:',
      '- Use ONLY the numbers, skill names, thresholds, and career label provided below.',
      '- Do NOT invent new predictions, career labels, thresholds, or SHAP values.',
      '- Explicitly note that global tree feature importance describes the model overall rather than individual causation.',
      '- Never claim guaranteed employability, hiring, or that raising one score guarantees a different prediction.',
      '',
      `Predicted Career: ${verifiedPayload.predictedCareerTitle || verifiedPayload.predictedCareerCode} (${verifiedPayload.predictedCareerCode})`,
      `Model Output Probability Score: ${verifiedPayload.topProbabilityPct.toFixed(1)}% (Model ${verifiedPayload.modelVersion})`,
      'Student Decision Tree Path:',
      pathLines,
      `Leaf Node Outcome: ${verifiedPayload.leafSummary}`,
      'Model-Wide Top Global Feature Importances:',
      globalLines,
      `Separate Phase 6 Skill-Gap Focus Areas: ${gapList}`,
    ].join('\n');
  }

  static async generateGroundedPlainLanguageSummary(verifiedPayload: {
    predictedCareerCode: string;
    predictedCareerTitle: string | null;
    modelVersion: string;
    topProbabilityPct: number;
    decisionPath: Array<{ rule_summary: string }>;
    leafSummary: string;
    topGlobalFeatures: Array<{ skill_name: string; importance_percentage: number }>;
    priorityGapSkills: string[];
  }): Promise<GroundedPlainLanguageResult> {
    const apiKey = getConfiguredGeminiApiKey();
    if (!apiKey) {
      return {
        plain_language_summary: null,
        plain_language_source: 'none',
        note: 'Deterministic XAI path and feature importance are shown directly; optional Gemini plain-language summary is skipped because GEMINI_API_KEY is not configured.',
      };
    }

    try {
      const modelName = getConfiguredGeminiModel();
      const prompt = this.buildGroundedGeminiPrompt(verifiedPayload);
      const response = await generateGeminiContentWithRetry(
        {
          model: modelName,
          contents: prompt,
        },
        { apiKey, contextLabel: 'XAI explanation summary' }
      );
      const text = (response.text || '').trim();
      if (!text) {
        return {
          plain_language_summary: null,
          plain_language_source: 'none',
          note: 'Gemini returned an empty summary; deterministic XAI output remains active.',
        };
      }
      return {
        plain_language_summary: text,
        plain_language_source: 'gemini_grounded',
        note: 'Plain-language summary generated strictly from the verified Decision Tree explanation output.',
      };
    } catch {
      return {
        plain_language_summary: null,
        plain_language_source: 'none',
        note: 'Optional plain-language summary temporarily unavailable; deterministic Decision Tree explanation remains complete.',
      };
    }
  }
}
