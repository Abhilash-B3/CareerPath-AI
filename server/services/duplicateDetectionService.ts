import { getDb } from '../database/connection';

export class DuplicateDetectionService {
  static normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[`~!@#$%^&*()_|+\-=?;:'",.<>\{\}\[\]\\\/]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  static calculateSimilarity(strA: string, strB: string): number {
    const normA = this.normalizeText(strA);
    const normB = this.normalizeText(strB);

    if (normA === normB) return 1.0;
    if (normA.length === 0 || normB.length === 0) return 0.0;

    const wordsA = new Set(normA.split(' '));
    const wordsB = new Set(normB.split(' '));

    let intersectionCount = 0;
    for (const word of wordsA) {
      if (wordsB.has(word)) intersectionCount++;
    }

    const unionCount = new Set([...wordsA, ...wordsB]).size;
    const wordSimilarity = unionCount === 0 ? 0 : intersectionCount / unionCount;

    const trigramsA = new Set<string>();
    for (let i = 0; i < normA.length - 2; i++) {
      trigramsA.add(normA.substring(i, i + 3));
    }

    const trigramsB = new Set<string>();
    for (let i = 0; i < normB.length - 2; i++) {
      trigramsB.add(normB.substring(i, i + 3));
    }

    let trigramIntersection = 0;
    for (const tri of trigramsA) {
      if (trigramsB.has(tri)) trigramIntersection++;
    }

    const trigramUnion = new Set([...trigramsA, ...trigramsB]).size;
    const trigramSimilarity = trigramUnion === 0 ? 0 : trigramIntersection / trigramUnion;

    return Number((wordSimilarity * 0.6 + trigramSimilarity * 0.4).toFixed(3));
  }

  static computeSimilarity(strA: string, strB: string): number {
    return this.calculateSimilarity(strA, strB);
  }

  static async checkForDuplicates(
    questionText: string,
    _skillOrTopicId?: string,
    excludeQuestionId?: string
  ): Promise<{
    hasDuplicate: boolean;
    isExactMatch: boolean;
    hasPotentialDuplicate: boolean;
    matches: Array<{
      id: string;
      question_text: string;
      similarityScore: number;
      similarity_score?: number;
      existing_question_text?: string;
      verification_status: string;
    }>;
  }> {
    try {
      const db = getDb();
      const cleanCandidate = this.normalizeText(questionText);

      const rows = (excludeQuestionId
        ? db
            .prepare(
              'SELECT id, question_text, verification_status, skill_id, topic_id FROM questions WHERE is_active = 1 AND id != ?'
            )
            .all(excludeQuestionId)
        : db
            .prepare(
              'SELECT id, question_text, verification_status, skill_id, topic_id FROM questions WHERE is_active = 1'
            )
            .all()) as Array<{
        id: string;
        question_text: string;
        verification_status: string;
        skill_id: string;
        topic_id: string;
      }>;

      let isExactMatch = false;
      const matches: Array<{
        id: string;
        question_text: string;
        similarityScore: number;
        similarity_score?: number;
        existing_question_text?: string;
        verification_status: string;
      }> = [];

      for (const row of rows) {
        const existingClean = this.normalizeText(row.question_text);
        if (existingClean === cleanCandidate) {
          isExactMatch = true;
          matches.push({
            id: row.id,
            question_text: row.question_text,
            existing_question_text: row.question_text,
            similarityScore: 1.0,
            similarity_score: 100,
            verification_status: row.verification_status,
          });
          continue;
        }

        const score = this.calculateSimilarity(questionText, row.question_text);
        if (score >= 0.7) {
          matches.push({
            id: row.id,
            question_text: row.question_text,
            existing_question_text: row.question_text,
            similarityScore: score,
            similarity_score: Math.round(score * 100),
            verification_status: row.verification_status,
          });
        }
      }

      matches.sort((a, b) => b.similarityScore - a.similarityScore);

      return {
        hasDuplicate: matches.length > 0 || isExactMatch,
        isExactMatch,
        hasPotentialDuplicate: matches.length > 0,
        matches: matches.slice(0, 5),
      };
    } catch {
      return { hasDuplicate: false, isExactMatch: false, hasPotentialDuplicate: false, matches: [] };
    }
  }
}
