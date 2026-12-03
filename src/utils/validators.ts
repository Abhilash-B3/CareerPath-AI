import { APPROVED_SKILLS, ASSESSMENT_RULES } from '../constants/skills';
import { ApprovedSkillId } from '../types';

/**
 * Validation Schemas & Business Rule Enforcers
 */

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidStudentId(studentId: string): boolean {
  return studentId.trim().length >= 4;
}

export interface AssessmentCompositionValidation {
  isValid: boolean;
  totalQuestions: number;
  skillCounts: Record<ApprovedSkillId, number>;
  errors: string[];
}

/**
 * Validates whether a candidate assessment question set complies with mandatory business rules:
 * - Exactly the 6 approved skills
 * - 8 to 10 questions for each skill
 * - Total questions between 48 and 60
 */
export function validateAssessmentComposition(
  questions: Array<{ skillId: string }>
): AssessmentCompositionValidation {
  const errors: string[] = [];
  const skillCounts: Record<ApprovedSkillId, number> = {
    python: 0,
    oops: 0,
    dsa: 0,
    algorithms: 0,
    sql: 0,
    webdev: 0,
  };

  const validSkillIds = new Set(APPROVED_SKILLS.map((s) => s.id));

  for (const q of questions) {
    if (!validSkillIds.has(q.skillId as ApprovedSkillId)) {
      errors.push(`Disallowed skill detected: "${q.skillId}". Only the 6 approved skills are permitted.`);
    } else {
      skillCounts[q.skillId as ApprovedSkillId] = (skillCounts[q.skillId as ApprovedSkillId] || 0) + 1;
    }
  }

  // Check per-skill quotas
  for (const skill of APPROVED_SKILLS) {
    const count = skillCounts[skill.id] || 0;
    if (count < ASSESSMENT_RULES.minQuestionsPerSkill) {
      errors.push(
        `${skill.name} has ${count} questions; minimum required is ${ASSESSMENT_RULES.minQuestionsPerSkill}.`
      );
    }
    if (count > ASSESSMENT_RULES.maxQuestionsPerSkill) {
      errors.push(
        `${skill.name} has ${count} questions; maximum allowed is ${ASSESSMENT_RULES.maxQuestionsPerSkill}.`
      );
    }
  }

  const totalQuestions = questions.length;
  if (totalQuestions < ASSESSMENT_RULES.minTotalAssessmentQuestions) {
    errors.push(
      `Assessment contains ${totalQuestions} questions; minimum required is ${ASSESSMENT_RULES.minTotalAssessmentQuestions}.`
    );
  }
  if (totalQuestions > ASSESSMENT_RULES.maxTotalAssessmentQuestions) {
    errors.push(
      `Assessment contains ${totalQuestions} questions; maximum allowed is ${ASSESSMENT_RULES.maxTotalAssessmentQuestions}.`
    );
  }

  return {
    isValid: errors.length === 0,
    totalQuestions,
    skillCounts,
    errors,
  };
}
