import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

interface RawQuestion {
  difficulty_level: number;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  explanation: string;
}

const dataPath = path.resolve(__dirname, '..', 'server', 'data', 'question-bank-data.json');
const questions: RawQuestion[] = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

describe('Question Bank Integrity (30 Daily-Life Arithmetic Mean Questions)', () => {
  it('contains exactly 30 questions with 10 per difficulty level', () => {
    expect(questions.length).toBe(30);
    expect(questions.filter((q) => q.difficulty_level === 1)).toHaveLength(10);
    expect(questions.filter((q) => q.difficulty_level === 2)).toHaveLength(10);
    expect(questions.filter((q) => q.difficulty_level === 3)).toHaveLength(10);
  });

  it('has unique questions, 4 distinct options, valid correct option, and mathematical explanation', () => {
    const seen = new Set<string>();
    for (const q of questions) {
      const normalized = q.question_text.trim().toLowerCase();
      expect(seen.has(normalized)).toBe(false);
      seen.add(normalized);

      const opts = [q.option_a, q.option_b, q.option_c, q.option_d].map((o) => o.trim());
      expect(opts.every((o) => o.length > 0)).toBe(true);
      expect(new Set(opts).size).toBe(4);
      expect(['A', 'B', 'C', 'D']).toContain(q.correct_option);
      expect(q.explanation.trim().length).toBeGreaterThanOrEqual(15);
      expect(q.topic.trim().length).toBeGreaterThanOrEqual(3);
    }
  });
});
