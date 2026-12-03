import { AssessmentQuestion, ApprovedSkillId } from '../types';
import { APPROVED_SKILLS, ASSESSMENT_RULES } from '../constants/skills';
import { validateAssessmentComposition } from '../utils/validators';

/**
 * Assessment Business Logic Service
 * Enforces standardized domain partitioning and scoring calculations.
 */
export class AssessmentService {
  /**
   * Evaluates candidate question sets against architectural constraints.
   */
  static verifyAssessmentSuitability(questions: AssessmentQuestion[]) {
    return validateAssessmentComposition(questions);
  }

  /**
   * Generates summary distribution metrics for administrator reporting.
   */
  static getRequiredSkillQuotas() {
    return APPROVED_SKILLS.map((skill) => ({
      id: skill.id,
      name: skill.name,
      domain: skill.domain,
      minRequired: skill.minQuestions,
      maxAllowed: skill.maxQuestions,
    }));
  }

  /**
   * Calculates diagnostic domain completion percentages.
   */
  static calculateDomainProgress(
    answeredQuestionIds: string[],
    questions: AssessmentQuestion[]
  ) {
    const answeredSet = new Set(answeredQuestionIds);
    const domainCounts: Record<ApprovedSkillId, { answered: number; total: number }> = {
      python: { answered: 0, total: 0 },
      oops: { answered: 0, total: 0 },
      dsa: { answered: 0, total: 0 },
      algorithms: { answered: 0, total: 0 },
      sql: { answered: 0, total: 0 },
      webdev: { answered: 0, total: 0 },
    };

    for (const q of questions) {
      if (domainCounts[q.skillId]) {
        domainCounts[q.skillId].total += 1;
        if (answeredSet.has(q.id)) {
          domainCounts[q.skillId].answered += 1;
        }
      }
    }

    return domainCounts;
  }
}
