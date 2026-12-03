import { getDb, intToBool } from '../database/connection';
import { DatabaseUnavailableError, DatabaseError } from '../utils/databaseErrors';

export interface DatabaseAssessmentSkillConfig {
  id: string;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  minimum_questions: number;
  maximum_questions: number;
  default_questions: number;
  is_required: boolean;
}

export interface AssessmentConfigSummary {
  totalSkills: number;
  minTotalQuestions: number;
  maxTotalQuestions: number;
  defaultTotalQuestions: number;
  passingScorePercentage: number;
  skillConfigs: DatabaseAssessmentSkillConfig[];
}

export class AssessmentConfigService {
  /**
   * Retrieves assessment question quota rules from SQLite assessment_skill_config.
   * Enforces business rule: 8-10 questions per skill, total 48-60 questions.
   */
  static async getAssessmentConfig(): Promise<AssessmentConfigSummary> {
    const db = getDb();

    const rows = db
      .prepare(
        `SELECT
           c.id,
           c.skill_id,
           c.minimum_questions,
           c.maximum_questions,
           c.default_questions,
           c.is_required,
           s.skill_code,
           s.name AS skill_name,
           s.display_order
         FROM assessment_skill_config c
         JOIN skills s ON s.id = c.skill_id
         ORDER BY s.display_order ASC`
      )
      .all() as Array<{
      id: string;
      skill_id: string;
      minimum_questions: number;
      maximum_questions: number;
      default_questions: number;
      is_required: number;
      skill_code: string;
      skill_name: string;
      display_order: number;
    }>;

    if (!rows || rows.length === 0) {
      throw new DatabaseUnavailableError(
        'No assessment configuration records found. Run "npm run db:init" to populate master data.'
      );
    }

    if (rows.length !== 6) {
      throw new DatabaseError(
        `Architectural violation: Expected 6 skill configurations, found ${rows.length}.`,
        500
      );
    }

    let minTotal = 0;
    let maxTotal = 0;
    let defaultTotal = 0;
    const formattedConfigs: DatabaseAssessmentSkillConfig[] = [];

    for (const row of rows) {
      if (row.minimum_questions < 8 || row.minimum_questions > 10) {
        throw new DatabaseError(
          `Invalid config: Minimum questions for ${row.skill_name} must be between 8 and 10. Found ${row.minimum_questions}.`,
          500
        );
      }

      if (row.maximum_questions < 8 || row.maximum_questions > 10) {
        throw new DatabaseError(
          `Invalid config: Maximum questions for ${row.skill_name} must be between 8 and 10. Found ${row.maximum_questions}.`,
          500
        );
      }

      minTotal += row.minimum_questions;
      maxTotal += row.maximum_questions;
      defaultTotal += row.default_questions;

      formattedConfigs.push({
        id: row.id,
        skill_id: row.skill_id,
        skill_code: row.skill_code,
        skill_name: row.skill_name,
        minimum_questions: row.minimum_questions,
        maximum_questions: row.maximum_questions,
        default_questions: row.default_questions,
        is_required: intToBool(row.is_required),
      });
    }

    if (minTotal !== 48 || maxTotal !== 60) {
      throw new DatabaseError(
        `Boundary violation: Assessment total range must be 48–60 questions. Calculated min=${minTotal}, max=${maxTotal}.`,
        500
      );
    }

    const passingRow = db
      .prepare("SELECT value FROM system_settings WHERE key = 'default_passing_percentage'")
      .get() as { value: string } | undefined;
    const passingPct = passingRow ? Math.min(100, Math.max(1, Number(passingRow.value) || 60)) : 60;

    formattedConfigs.sort((a, b) => a.skill_code.localeCompare(b.skill_code));

    return {
      totalSkills: formattedConfigs.length,
      minTotalQuestions: minTotal,
      maxTotalQuestions: maxTotal,
      defaultTotalQuestions: defaultTotal,
      passingScorePercentage: passingPct,
      skillConfigs: formattedConfigs,
    };
  }
}
