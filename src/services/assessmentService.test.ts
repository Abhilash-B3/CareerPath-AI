import { validateAssessmentComposition } from '../utils/validators';
import { APPROVED_SKILLS, ASSESSMENT_RULES } from '../constants/skills';

/**
 * Architectural Verification Tests
 * Validates the core business rules specified for CareerPath AI Phase 1.
 */

export function runArchitecturalValidationChecks(): { passed: boolean; log: string[] } {
  const log: string[] = [];

  // Check 1: Exactly 6 approved skills
  if (APPROVED_SKILLS.length === 6) {
    log.push('PASS: Exactly 6 skills approved in constants catalog.');
  } else {
    log.push(`FAIL: Expected 6 skills, found ${APPROVED_SKILLS.length}.`);
  }

  // Check 2: Total assessment limits are 48 and 60
  if (ASSESSMENT_RULES.minTotalAssessmentQuestions === 48 && ASSESSMENT_RULES.maxTotalAssessmentQuestions === 60) {
    log.push('PASS: Min questions = 48, Max questions = 60 enforced.');
  } else {
    log.push('FAIL: Assessment question boundary mismatch.');
  }

  // Check 3: Valid 48-question assessment composition (8 questions each of the 6 skills)
  const valid48Set: Array<{ skillId: string }> = [];
  for (const s of APPROVED_SKILLS) {
    for (let i = 0; i < 8; i++) {
      valid48Set.push({ skillId: s.id });
    }
  }

  const validResult = validateAssessmentComposition(valid48Set);
  if (validResult.isValid && validResult.totalQuestions === 48) {
    log.push('PASS: 48-question balanced assessment passed validation.');
  } else {
    log.push(`FAIL: 48-question assessment validation error: ${validResult.errors.join(', ')}`);
  }

  // Check 4: Rejection of unapproved skill (e.g. 'c_plus_plus' or 'aptitude')
  const invalidSetWithJava = [...valid48Set.slice(0, 47), { skillId: 'java' }];
  const invalidResult = validateAssessmentComposition(invalidSetWithJava);
  if (!invalidResult.isValid && invalidResult.errors.some((e) => e.includes('Disallowed skill'))) {
    log.push('PASS: Disallowed skill correctly rejected by validator.');
  } else {
    log.push('FAIL: Validator failed to catch disallowed skill.');
  }

  const allPassed = log.every((line) => line.startsWith('PASS'));
  return { passed: allPassed, log };
}
