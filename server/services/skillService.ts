import { getDb, intToBool } from '../database/connection';
import { DatabaseUnavailableError, DatabaseError } from '../utils/databaseErrors';

export interface DatabaseSkillRecord {
  id: string;
  skill_code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
  topics?: Array<{
    id: string;
    topic_name: string;
    description: string | null;
    display_order: number;
  }>;
}

export const PERMITTED_SKILL_NAMES = [
  'Python',
  'OOPs',
  'Data Structures',
  'Algorithms',
  'SQL',
  'Web Development',
] as const;

export class SkillService {
  /**
   * Retrieves all verified skills and their associated topics from SQLite.
   * Enforces business rule: Exactly 6 permitted technical skills.
   */
  static async getSkills(): Promise<DatabaseSkillRecord[]> {
    const db = getDb();

    const skills = db
      .prepare(
        `SELECT id, skill_code, name, description, is_active, display_order
         FROM skills
         WHERE is_active = 1
         ORDER BY display_order ASC`
      )
      .all() as Array<{
      id: string;
      skill_code: string;
      name: string;
      description: string | null;
      is_active: number;
      display_order: number;
    }>;

    if (!skills || skills.length === 0) {
      throw new DatabaseUnavailableError(
        'No skills found in SQLite database. Run "npm run db:init" to seed master data.'
      );
    }

    if (skills.length !== 6) {
      throw new DatabaseError(
        `Architectural violation: Expected exactly 6 skills, but database returned ${skills.length}.`,
        500
      );
    }

    for (const skill of skills) {
      if (!PERMITTED_SKILL_NAMES.includes(skill.name as any)) {
        throw new DatabaseError(
          `Disallowed skill detected in database: "${skill.name}". Only the 6 approved skills are permitted.`,
          500
        );
      }
    }

    const topics = db
      .prepare(
        `SELECT id, skill_id, topic_name, description, display_order
         FROM skill_topics
         WHERE is_active = 1
         ORDER BY display_order ASC`
      )
      .all() as Array<{
      id: string;
      skill_id: string;
      topic_name: string;
      description: string | null;
      display_order: number;
    }>;

    const topicsBySkill = new Map<string, DatabaseSkillRecord['topics']>();
    for (const t of topics) {
      const list = topicsBySkill.get(t.skill_id) || [];
      list.push({
        id: t.id,
        topic_name: t.topic_name,
        description: t.description,
        display_order: t.display_order,
      });
      topicsBySkill.set(t.skill_id, list);
    }

    return skills.map((item) => ({
      id: item.id,
      skill_code: item.skill_code,
      name: item.name,
      description: item.description,
      is_active: intToBool(item.is_active),
      display_order: item.display_order,
      topics: topicsBySkill.get(item.id) || [],
    }));
  }
}
