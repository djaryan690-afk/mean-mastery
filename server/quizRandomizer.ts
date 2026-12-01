import crypto from 'node:crypto';

export interface BankQuestionRow {
  id: string;
  difficulty_level: 1 | 2 | 3;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface ShuffledOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface SnapshotQuestionPayload {
  question_id: string;
  question_order: number;
  difficulty_level: 1 | 2 | 3;
  topic: string;
  question_text_snapshot: string;
  options_snapshot: ShuffledOption[];
  correct_option_snapshot: 'A' | 'B' | 'C' | 'D';
  explanation_snapshot: string;
}

interface GeneratedVariant {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

interface VariantTemplate {
  baseText: string;
  generate: () => GeneratedVariant;
}

const OPTION_KEYS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

export function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randInt(min: number, maxInclusive: number): number {
  return crypto.randomInt(min, maxInclusive + 1);
}

function pick<T>(items: T[]): T {
  return items[crypto.randomInt(0, items.length)];
}

function buildOptions(
  correctVal: number,
  deltas: number[],
  format: (n: number) => string
): { a: string; b: string; c: string; d: string } {
  const correctStr = format(correctVal);
  const distractors: string[] = [];
  const used = new Set<string>([correctStr]);

  const candidates = [...deltas, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 10, -10, 15, 20, 25, 50];
  for (const delta of candidates) {
    if (distractors.length === 3) break;
    const candidate = correctVal + delta;
    if (candidate <= 0) continue;
    const formatted = format(candidate);
    if (!used.has(formatted)) {
      used.add(formatted);
      distractors.push(formatted);
    }
  }

  return {
    a: correctStr,
    b: distractors[0],
    c: distractors[1],
    d: distractors[2],
  };
}

function variantFromOptions(
  question_text: string,
  opts: { a: string; b: string; c: string; d: string },
  explanation: string
): GeneratedVariant {
  return {
    question_text,
    option_a: opts.a,
    option_b: opts.b,
    option_c: opts.c,
    option_d: opts.d,
    correct_option: 'A',
    explanation,
  };
}

const NAMES = ['Aarav', 'Riya', 'Aman', 'Neha', 'Karan', 'Priya', 'Arjun', 'Meera', 'Sonia', 'Rohan'];

const DAILY_LIFE_TEMPLATES: Record<string, VariantTemplate> = {
  // LEVEL 1
  '00000000-0000-4000-8000-000000001001': {
    baseText: 'A student spent ₹40, ₹50, and ₹60 on snacks over 3 days. What is the average daily snack expense?',
    generate: () => {
      const m = randInt(6, 18) * 5;
      const d = randInt(1, 3) * 5;
      const vals = fisherYatesShuffle([m - d, m, m + d]);
      const sum = vals.reduce((a, b) => a + b, 0);
      const name = pick(['A student', ...NAMES]);
      const opts = buildOptions(m, [-5, 5, 10], (n) => `₹${n}`);
      return variantFromOptions(
        `${name} spent ₹${vals[0]}, ₹${vals[1]}, and ₹${vals[2]} on snacks over 3 days. What is the average daily snack expense?`,
        opts,
        `Total spent = ${vals.join(' + ')} = ₹${sum}. Days = 3. Mean = ${sum} / 3 = ₹${m}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001002': {
    baseText: 'Four friends get ₹100, ₹120, ₹80, and ₹100 as weekly pocket money. What is their average weekly pocket money?',
    generate: () => {
      const m = randInt(8, 25) * 10;
      const a = randInt(1, 3) * 10;
      const b = randInt(1, 4) * 10;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-10, 10, 20], (n) => `₹${n}`);
      return variantFromOptions(
        `Four friends get ₹${vals[0]}, ₹${vals[1]}, ₹${vals[2]}, and ₹${vals[3]} as weekly pocket money. What is their average weekly pocket money?`,
        opts,
        `Total pocket money = ${vals.join(' + ')} = ₹${sum}. Friends = 4. Mean = ${sum} / 4 = ₹${m}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001003': {
    baseText: 'Riya drank 6, 8, 7, and 7 glasses of water over 4 days. What is her average daily water intake?',
    generate: () => {
      const m = randInt(5, 11);
      const d = randInt(1, 3);
      const vals = fisherYatesShuffle([m - d, m + d, m, m]);
      const sum = vals.reduce((a, b) => a + b, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-1, 1, 2], (n) => `${n} glasses`);
      return variantFromOptions(
        `${name} drank ${vals[0]}, ${vals[1]}, ${vals[2]}, and ${vals[3]} glasses of water over 4 days. What is the average daily water intake?`,
        opts,
        `Total glasses = ${vals.join(' + ')} = ${sum}. Days = 4. Mean = ${sum} / 4 = ${m} glasses.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001004': {
    baseText: 'Aman read a book for 20, 30, 25, and 45 minutes across 4 evenings. What is his mean daily reading time?',
    generate: () => {
      const m = randInt(4, 11) * 5;
      const a = 5;
      const b = 10;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-5, 5, 10], (n) => `${n} minutes`);
      return variantFromOptions(
        `${name} read a book for ${vals[0]}, ${vals[1]}, ${vals[2]}, and ${vals[3]} minutes across 4 evenings. What is the mean daily reading time?`,
        opts,
        `Total minutes = ${vals.join(' + ')} = ${sum}. Evenings = 4. Mean = ${sum} / 4 = ${m} minutes.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001005': {
    baseText: 'Neha spent ₹20, ₹30, ₹25, ₹35, and ₹40 on bus tickets from Monday to Friday. Find her average daily bus fare.',
    generate: () => {
      const m = randInt(5, 13) * 5;
      const vals = fisherYatesShuffle([m - 10, m - 5, m, m + 5, m + 10]);
      const sum = vals.reduce((a, b) => a + b, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-5, 5, 10], (n) => `₹${n}`);
      return variantFromOptions(
        `${name} spent ₹${vals[0]}, ₹${vals[1]}, ₹${vals[2]}, ₹${vals[3]}, and ₹${vals[4]} on bus tickets from Monday to Friday. Find the average daily bus fare.`,
        opts,
        `Total bus fare = ${vals.join(' + ')} = ₹${sum}. Days = 5. Mean = ${sum} / 5 = ₹${m}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001006': {
    baseText: 'Three baskets contain 12, 18, and 15 apples. If all apples are shared equally across 3 baskets, how many apples are in each basket?',
    generate: () => {
      const m = randInt(10, 28);
      const d = randInt(2, 7);
      const vals = fisherYatesShuffle([m - d, m, m + d]);
      const sum = vals.reduce((a, b) => a + b, 0);
      const fruit = pick(['apples', 'oranges', 'mangoes']);
      const opts = buildOptions(m, [-2, -1, 1], (n) => `${n}`);
      return variantFromOptions(
        `Three baskets contain ${vals[0]}, ${vals[1]}, and ${vals[2]} ${fruit}. If all ${fruit} are shared equally across 3 baskets, how many ${fruit} are in each basket?`,
        opts,
        `Total ${fruit} = ${vals.join(' + ')} = ${sum}. Baskets = 3. Mean = ${sum} / 3 = ${m} ${fruit}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001007': {
    baseText: 'Karan scored 14, 16, 18, and 12 marks in 4 short class quizzes. What is his average quiz score?',
    generate: () => {
      const m = randInt(12, 23);
      const a = randInt(1, 3);
      const b = randInt(4, 6);
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-1, 1, 2], (n) => `${n}`);
      return variantFromOptions(
        `${name} scored ${vals[0]}, ${vals[1]}, ${vals[2]}, and ${vals[3]} marks in 4 short class quizzes. What is the average quiz score?`,
        opts,
        `Total marks = ${vals.join(' + ')} = ${sum}. Quizzes = 4. Mean = ${sum} / 4 = ${m}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001008': {
    baseText: 'Priya slept 7, 8, 9, and 8 hours over 4 nights. What is her mean sleep duration per night?',
    generate: () => {
      const m = randInt(6, 9);
      const d = randInt(1, 2);
      const vals = fisherYatesShuffle([m - d, m + d, m, m]);
      const sum = vals.reduce((a, b) => a + b, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-1, 1, 2], (n) => `${n} hours`);
      return variantFromOptions(
        `${name} slept ${vals[0]}, ${vals[1]}, ${vals[2]}, and ${vals[3]} hours over 4 nights. What is the mean sleep duration per night?`,
        opts,
        `Total sleep = ${vals.join(' + ')} = ${sum} hours. Nights = 4. Mean = ${sum} / 4 = ${m} hours.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001009': {
    baseText: 'A student studied for 2, 3, 4, 2, and 4 hours over 5 days. What is the average study time per day?',
    generate: () => {
      const m = randInt(2, 6);
      const vals = fisherYatesShuffle([m - 1, m, m + 1, m - 1, m + 1]);
      const sum = vals.reduce((a, b) => a + b, 0);
      const name = pick(['A student', ...NAMES]);
      const opts = buildOptions(m, [-1, 1, 2], (n) => `${n} hours`);
      return variantFromOptions(
        `${name} studied for ${vals[0]}, ${vals[1]}, ${vals[2]}, ${vals[3]}, and ${vals[4]} hours over 5 days. What is the average study time per day?`,
        opts,
        `Total hours = ${vals.join(' + ')} = ${sum} hours. Days = 5. Mean = ${sum} / 5 = ${m} hours.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001010': {
    baseText: 'A small office ordered 8, 12, 10, and 10 cups of tea over 4 days. What is the average number of cups ordered per day?',
    generate: () => {
      const m = randInt(6, 18);
      const a = randInt(1, 3);
      const b = randInt(2, 4);
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const drink = pick(['tea', 'coffee']);
      const opts = buildOptions(m, [-1, 1, 2], (n) => `${n}`);
      return variantFromOptions(
        `A small office ordered ${vals[0]}, ${vals[1]}, ${vals[2]}, and ${vals[3]} cups of ${drink} over 4 days. What is the average number of cups ordered per day?`,
        opts,
        `Total cups = ${vals.join(' + ')} = ${sum}. Days = 4. Mean = ${sum} / 4 = ${m} cups.`
      );
    },
  },

  // LEVEL 2
  '00000000-0000-4000-8000-000000001011': {
    baseText: 'A college cricket player scored 30, 45, 25, 60, and 40 runs in 5 matches. What is his average runs per match?',
    generate: () => {
      const m = randInt(25, 65);
      const a = randInt(4, 10);
      const b = randInt(11, 18);
      const vals = fisherYatesShuffle([m - b, m - a, m, m + a, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-5, 5, 10], (n) => `${n}`);
      return variantFromOptions(
        `A college cricket player scored ${vals[0]}, ${vals[1]}, ${vals[2]}, ${vals[3]}, and ${vals[4]} runs in 5 matches. What is his average runs per match?`,
        opts,
        `Total runs = ${vals.join(' + ')} = ${sum}. Matches = 5. Mean = ${sum} / 5 = ${m} runs.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001012': {
    baseText: "A family's weekly grocery bills for 4 weeks were ₹800, ₹950, ₹750, and ₹1,100. What is their average weekly grocery bill?",
    generate: () => {
      const m = randInt(7, 16) * 100;
      const a = randInt(1, 3) * 50;
      const b = randInt(2, 5) * 50;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-50, 50, 100], (n) => `₹${n.toLocaleString('en-IN')}`);
      return variantFromOptions(
        `A family's weekly grocery bills for 4 weeks were ₹${vals[0].toLocaleString('en-IN')}, ₹${vals[1].toLocaleString('en-IN')}, ₹${vals[2].toLocaleString('en-IN')}, and ₹${vals[3].toLocaleString('en-IN')}. What is their average weekly grocery bill?`,
        opts,
        `Total grocery cost = ${vals.join(' + ')} = ₹${sum.toLocaleString('en-IN')}. Weeks = 4. Mean = ${sum} / 4 = ₹${m.toLocaleString('en-IN')}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001013': {
    baseText: 'A commuter cycled 10 km, 14 km, 12 km, 16 km, and 18 km over 5 weekdays. Find the average daily distance cycled.',
    generate: () => {
      const m = randInt(10, 26);
      const a = randInt(1, 3);
      const b = randInt(4, 6);
      const vals = fisherYatesShuffle([m - b, m - a, m, m + a, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-2, -1, 1], (n) => `${n} km`);
      return variantFromOptions(
        `A commuter cycled ${vals[0]} km, ${vals[1]} km, ${vals[2]} km, ${vals[3]} km, and ${vals[4]} km over 5 weekdays. Find the average daily distance cycled.`,
        opts,
        `Total distance = ${vals.join(' + ')} = ${sum} km. Days = 5. Mean = ${sum} / 5 = ${m} km.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001014': {
    baseText: 'Noon temperatures over 5 days were 26°C, 29°C, 28°C, 31°C, and 31°C. What is the mean noon temperature?',
    generate: () => {
      const m = randInt(22, 36);
      const a = randInt(1, 3);
      const b = randInt(2, 4);
      const vals = fisherYatesShuffle([m - b, m - a, m, m + a, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-1, 1, 2], (n) => `${n}°C`);
      return variantFromOptions(
        `Noon temperatures over 5 days were ${vals[0]}°C, ${vals[1]}°C, ${vals[2]}°C, ${vals[3]}°C, and ${vals[4]}°C. What is the mean noon temperature?`,
        opts,
        `Sum = ${vals.join(' + ')} = ${sum}°C. Days = 5. Mean = ${sum} / 5 = ${m}°C.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001015': {
    baseText: 'Monthly electricity bills from January to April were ₹1,200, ₹1,400, ₹1,300, and ₹1,700. What is the average monthly electricity bill?',
    generate: () => {
      const m = randInt(10, 22) * 100;
      const a = randInt(1, 2) * 100;
      const b = randInt(3, 4) * 100;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-100, -50, 100], (n) => `₹${n.toLocaleString('en-IN')}`);
      return variantFromOptions(
        `Monthly electricity bills from January to April were ₹${vals[0].toLocaleString('en-IN')}, ₹${vals[1].toLocaleString('en-IN')}, ₹${vals[2].toLocaleString('en-IN')}, and ₹${vals[3].toLocaleString('en-IN')}. What is the average monthly electricity bill?`,
        opts,
        `Total bill = ${vals.join(' + ')} = ₹${sum.toLocaleString('en-IN')}. Months = 4. Mean = ${sum} / 4 = ₹${m.toLocaleString('en-IN')}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001016': {
    baseText: 'Arjun took 25 minutes, 35 minutes, 30 minutes, 40 minutes, and 30 minutes to reach college over 5 days. What is his average commute time?',
    generate: () => {
      const m = randInt(22, 46);
      const a = randInt(2, 5);
      const b = randInt(6, 10);
      const vals = fisherYatesShuffle([m - b, m - a, m, m + a, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-2, 2, 4], (n) => `${n} minutes`);
      return variantFromOptions(
        `${name} took ${vals[0]} minutes, ${vals[1]} minutes, ${vals[2]} minutes, ${vals[3]} minutes, and ${vals[4]} minutes to reach college over 5 days. What is the average commute time?`,
        opts,
        `Total time = ${vals.join(' + ')} = ${sum} minutes. Days = 5. Mean = ${sum} / 5 = ${m} minutes.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001017': {
    baseText: 'Sonia bought 2 notebooks at ₹40 each and 3 pens at ₹20 each. What is the average price per item she bought?',
    generate: () => {
      const pairs: Array<[number, number]> = [
        [2, 3],
        [3, 2],
        [2, 4],
        [4, 2],
        [1, 4],
      ];
      const [n1, n2] = pick(pairs);
      const totalItems = n1 + n2;
      const p2 = randInt(2, 5) * 10;
      const k = randInt(2, 5);
      const p1 = p2 + k * totalItems;
      const totalCost = n1 * p1 + n2 * p2;
      const mean = totalCost / totalItems;
      const name = pick(NAMES);
      const opts = buildOptions(mean, [-3, 2, 4], (n) => `₹${n}`);
      return variantFromOptions(
        `${name} bought ${n1} notebook${n1 > 1 ? 's' : ''} at ₹${p1} each and ${n2} pen${n2 > 1 ? 's' : ''} at ₹${p2} each. What is the average price per item bought?`,
        opts,
        `Total cost = (${n1} × ${p1}) + (${n2} × ${p2}) = ${n1 * p1} + ${n2 * p2} = ₹${totalCost}. Total items = ${n1} + ${n2} = ${totalItems}. Mean = ${totalCost} / ${totalItems} = ₹${mean}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001018': {
    baseText: 'Rohan spent ₹200, ₹250, ₹300, ₹220, ₹280, and ₹250 on mobile recharge over 6 months. What is his average monthly spend?',
    generate: () => {
      const m = randInt(18, 36) * 10;
      const a = randInt(1, 3) * 10;
      const b = randInt(3, 5) * 10;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b, m, m]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const name = pick(NAMES);
      const opts = buildOptions(m, [-20, -10, 10], (n) => `₹${n}`);
      return variantFromOptions(
        `${name} spent ₹${vals[0]}, ₹${vals[1]}, ₹${vals[2]}, ₹${vals[3]}, ₹${vals[4]}, and ₹${vals[5]} on mobile recharge over 6 months. What is the average monthly spend?`,
        opts,
        `Total spend = ${vals.join(' + ')} = ₹${sum}. Months = 6. Mean = ${sum} / 6 = ₹${m}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001019': {
    baseText: 'A campus café sold 90, 110, 100, 120, 130, and 110 cups of coffee in 6 days. Find the average cups sold per day.',
    generate: () => {
      const m = randInt(8, 18) * 10;
      const a = randInt(1, 2) * 10;
      const b = randInt(2, 4) * 10;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b, m, m]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-10, -5, 5], (n) => `${n}`);
      return variantFromOptions(
        `A campus café sold ${vals[0]}, ${vals[1]}, ${vals[2]}, ${vals[3]}, ${vals[4]}, and ${vals[5]} cups of coffee in 6 days. Find the average cups sold per day.`,
        opts,
        `Total cups = ${vals.join(' + ')} = ${sum}. Days = 6. Mean = ${sum} / 6 = ${m} cups.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001020': {
    baseText: 'Four friends ordered dishes costing ₹180, ₹220, ₹260, and ₹340 and split the bill equally. How much does each friend pay?',
    generate: () => {
      const m = randInt(15, 35) * 10;
      const a = randInt(2, 5) * 10;
      const b = randInt(4, 8) * 10;
      const vals = fisherYatesShuffle([m - a, m + a, m - b, m + b]);
      const sum = vals.reduce((acc, v) => acc + v, 0);
      const opts = buildOptions(m, [-25, -10, 10], (n) => `₹${n}`);
      return variantFromOptions(
        `Four friends ordered dishes costing ₹${vals[0]}, ₹${vals[1]}, ₹${vals[2]}, and ₹${vals[3]} and split the bill equally. How much does each friend pay?`,
        opts,
        `Total bill = ${vals.join(' + ')} = ₹${sum}. Friends = 4. Each friend pays ${sum} / 4 = ₹${m}.`
      );
    },
  },

  // LEVEL 3
  '00000000-0000-4000-8000-000000001021': {
    baseText: 'A student spent an average of ₹80 per day on lunch for 5 days. What was the total amount spent over the 5 days?',
    generate: () => {
      const avg = randInt(5, 16) * 10;
      const days = randInt(4, 8);
      const total = avg * days;
      const name = pick(['A student', ...NAMES]);
      const opts = buildOptions(total, [-avg, 20, avg], (n) => `₹${n}`);
      return variantFromOptions(
        `${name} spent an average of ₹${avg} per day on lunch for ${days} days. What was the total amount spent over the ${days} days?`,
        opts,
        `Total amount = Average × Days = ${avg} × ${days} = ₹${total}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001022': {
    baseText: 'Meera wants an average score of 80 across 4 class tests. She scored 75, 85, and 70 in the first 3 tests. What score does she need on the 4th test?',
    generate: () => {
      const target = randInt(72, 86);
      const s1 = target - randInt(2, 7);
      const s2 = target + randInt(2, 6);
      const s3 = target - randInt(4, 9);
      const sum3 = s1 + s2 + s3;
      const needed = 4 * target - sum3;
      const name = pick(NAMES);
      const opts = buildOptions(needed, [-5, -2, 5], (n) => `${n}`);
      return variantFromOptions(
        `${name} wants an average score of ${target} across 4 class tests. Scores in the first 3 tests were ${s1}, ${s2}, and ${s3}. What score is needed on the 4th test?`,
        opts,
        `Total needed for 4 tests = ${target} × 4 = ${4 * target}. Sum of first 3 tests = ${s1} + ${s2} + ${s3} = ${sum3}. Score needed = ${4 * target} - ${sum3} = ${needed}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001023': {
    baseText: "A student's average daily spend from Monday to Thursday (4 days) was ₹50. If he spent ₹40, ₹60, and ₹45 on the first 3 days, how much did he spend on Thursday?",
    generate: () => {
      const avg = randInt(5, 13) * 10;
      const d1 = avg - randInt(1, 2) * 10;
      const d2 = avg + randInt(1, 2) * 10;
      const d3 = avg - 5;
      const sum3 = d1 + d2 + d3;
      const d4 = 4 * avg - sum3;
      const name = pick(['A student', ...NAMES]);
      const opts = buildOptions(d4, [-10, -5, 5], (n) => `₹${n}`);
      return variantFromOptions(
        `${name}'s average daily spend from Monday to Thursday (4 days) was ₹${avg}. Spending on the first 3 days was ₹${d1}, ₹${d2}, and ₹${d3}. How much was spent on Thursday?`,
        opts,
        `Total 4-day spend = ${avg} × 4 = ₹${4 * avg}. First 3 days = ${d1} + ${d2} + ${d3} = ₹${sum3}. Thursday spend = ${4 * avg} - ${sum3} = ₹${d4}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001024': {
    baseText: 'The average weight of 4 friends is 50 kg. When a 5th friend weighing 60 kg joins them, what is the new average weight of all 5 friends?',
    generate: () => {
      const avg4 = randInt(44, 62);
      const k = randInt(1, 5);
      const w5 = avg4 + 5 * k;
      const newAvg = avg4 + k;
      const opts = buildOptions(newAvg, [-1, 2, 3], (n) => `${n} kg`);
      return variantFromOptions(
        `The average weight of 4 friends is ${avg4} kg. When a 5th friend weighing ${w5} kg joins them, what is the new average weight of all 5 friends?`,
        opts,
        `Total weight of 4 friends = 4 × ${avg4} = ${4 * avg4} kg. With 5th friend = ${4 * avg4} + ${w5} = ${4 * avg4 + w5} kg. New average = ${4 * avg4 + w5} / 5 = ${newAvg} kg.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001025': {
    baseText: 'A runner averaged 5 km per day for 4 days. On the 5th day, he ran 10 km. What is his average daily distance across all 5 days?',
    generate: () => {
      const avg4 = randInt(3, 9);
      const k = randInt(1, 4);
      const day5 = avg4 + 5 * k;
      const newAvg = avg4 + k;
      const opts = buildOptions(newAvg, [-1, 1, 2], (n) => `${n} km`);
      return variantFromOptions(
        `A runner averaged ${avg4} km per day for 4 days. On the 5th day, he ran ${day5} km. What is his average daily distance across all 5 days?`,
        opts,
        `Distance in 4 days = 4 × ${avg4} = ${4 * avg4} km. Total for 5 days = ${4 * avg4} + ${day5} = ${4 * avg4 + day5} km. New average = ${4 * avg4 + day5} / 5 = ${newAvg} km.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001026': {
    baseText: "A household's average monthly water bill over 3 months was ₹400. If the bills for the first 2 months were ₹350 and ₹420, what was the 3rd month's bill?",
    generate: () => {
      const avg = randInt(30, 60) * 10;
      const b1 = avg - randInt(2, 6) * 10;
      const b2 = avg + randInt(1, 5) * 10;
      const b3 = 3 * avg - b1 - b2;
      const opts = buildOptions(b3, [-20, -10, 10], (n) => `₹${n}`);
      return variantFromOptions(
        `A household's average monthly water bill over 3 months was ₹${avg}. If the bills for the first 2 months were ₹${b1} and ₹${b2}, what was the 3rd month's bill?`,
        opts,
        `Total 3-month bill = ${avg} × 3 = ₹${3 * avg}. First 2 months = ${b1} + ${b2} = ₹${b1 + b2}. 3rd month = ${3 * avg} - ${b1 + b2} = ₹${b3}.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001027': {
    baseText: 'In 4 matches, a bowler gave an average of 25 runs per match. In the 5th match, he gave 35 runs. What is his new average runs given per match?',
    generate: () => {
      const avg4 = randInt(18, 36);
      const k = randInt(1, 4);
      const m5 = avg4 + 5 * k;
      const newAvg = avg4 + k;
      const opts = buildOptions(newAvg, [-1, 1, 3], (n) => `${n}`);
      return variantFromOptions(
        `In 4 matches, a bowler gave an average of ${avg4} runs per match. In the 5th match, he gave ${m5} runs. What is his new average runs given per match?`,
        opts,
        `Runs in 4 matches = 4 × ${avg4} = ${4 * avg4}. Total in 5 matches = ${4 * avg4} + ${m5} = ${4 * avg4 + m5}. New average = ${4 * avg4 + m5} / 5 = ${newAvg} runs.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001028': {
    baseText: 'The average age of 3 siblings is 12 years. If two of them are 10 years old and 14 years old, how old is the third sibling?',
    generate: () => {
      const avg = randInt(10, 20);
      const a1 = avg - randInt(1, 4);
      const a2 = avg + randInt(1, 4);
      const a3 = 3 * avg - a1 - a2;
      const opts = buildOptions(a3, [-1, 1, 2], (n) => `${n} years`);
      return variantFromOptions(
        `The average age of 3 siblings is ${avg} years. If two of them are ${a1} years old and ${a2} years old, how old is the third sibling?`,
        opts,
        `Total age of 3 siblings = ${avg} × 3 = ${3 * avg} years. Sum of two = ${a1} + ${a2} = ${a1 + a2}. Third sibling's age = ${3 * avg} - ${a1 + a2} = ${a3} years.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001029': {
    baseText: 'A fruit seller packs 3 boxes of mangoes averaging 10 kg each and 2 boxes averaging 15 kg each. What is the average weight per box across all 5 boxes?',
    generate: () => {
      const w1 = randInt(8, 16);
      const k = randInt(1, 4);
      const w2 = w1 + 5 * k;
      const newAvg = w1 + 2 * k;
      const fruit = pick(['mangoes', 'apples', 'oranges']);
      const opts = buildOptions(newAvg, [-1, 1, 2], (n) => `${n} kg`);
      return variantFromOptions(
        `A fruit seller packs 3 boxes of ${fruit} averaging ${w1} kg each and 2 boxes averaging ${w2} kg each. What is the average weight per box across all 5 boxes?`,
        opts,
        `Total weight = (3 × ${w1}) + (2 × ${w2}) = ${3 * w1} + ${2 * w2} = ${3 * w1 + 2 * w2} kg. Total boxes = 5. Average = ${3 * w1 + 2 * w2} / 5 = ${newAvg} kg.`
      );
    },
  },
  '00000000-0000-4000-8000-000000001030': {
    baseText: 'Karan spent an average of ₹60 per day from Monday to Saturday (6 days). On Sunday, he spent ₹130. What was his average daily spending for the full 7-day week?',
    generate: () => {
      const avg6 = randInt(5, 13) * 10;
      const k = randInt(1, 4) * 5;
      const sun = avg6 + 7 * k;
      const newAvg = avg6 + k;
      const name = pick(NAMES);
      const opts = buildOptions(newAvg, [-5, 5, 10], (n) => `₹${n}`);
      return variantFromOptions(
        `${name} spent an average of ₹${avg6} per day from Monday to Saturday (6 days). On Sunday, the spend was ₹${sun}. What was the average daily spending for the full 7-day week?`,
        opts,
        `6-day total = 6 × ${avg6} = ₹${6 * avg6}. Full week total = ${6 * avg6} + ${sun} = ₹${6 * avg6 + sun}. 7-day average = ${6 * avg6 + sun} / 7 = ₹${newAvg}.`
      );
    },
  },
};

function materializeQuestion(q: BankQuestionRow): BankQuestionRow {
  const tpl = DAILY_LIFE_TEMPLATES[q.id];
  if (tpl && q.question_text.trim() === tpl.baseText.trim()) {
    const variant = tpl.generate();
    return {
      ...q,
      ...variant,
    };
  }
  return q;
}

export function buildRandomizedAttemptQuestions(allQuestions: BankQuestionRow[]): {
  questionIds: string[];
  snapshots: SnapshotQuestionPayload[];
} {
  const level1 = fisherYatesShuffle(allQuestions.filter((q) => q.difficulty_level === 1));
  const level2 = fisherYatesShuffle(allQuestions.filter((q) => q.difficulty_level === 2));
  const level3 = fisherYatesShuffle(allQuestions.filter((q) => q.difficulty_level === 3));

  if (level1.length < 10 || level2.length < 10 || level3.length < 10) {
    throw new Error(
      `Insufficient active questions to generate a 30-question exam (L1=${level1.length}, L2=${level2.length}, L3=${level3.length}; need >= 10 each).`
    );
  }

  const combined = fisherYatesShuffle([
    ...level1.slice(0, 10),
    ...level2.slice(0, 10),
    ...level3.slice(0, 10),
  ]).map(materializeQuestion);

  const snapshots: SnapshotQuestionPayload[] = combined.map((q, index) => {
    const rawOptions: Array<{ origKey: 'A' | 'B' | 'C' | 'D'; text: string }> = [
      { origKey: 'A', text: q.option_a },
      { origKey: 'B', text: q.option_b },
      { origKey: 'C', text: q.option_c },
      { origKey: 'D', text: q.option_d },
    ];
    const shuffledRaw = fisherYatesShuffle(rawOptions);
    let newCorrectKey: 'A' | 'B' | 'C' | 'D' = 'A';

    const optionsSnapshot: ShuffledOption[] = shuffledRaw.map((opt, optIdx) => {
      const key = OPTION_KEYS[optIdx];
      if (opt.origKey === q.correct_option) {
        newCorrectKey = key;
      }
      return { key, text: opt.text };
    });

    return {
      question_id: q.id,
      question_order: index + 1,
      difficulty_level: q.difficulty_level,
      topic: q.topic,
      question_text_snapshot: q.question_text,
      options_snapshot: optionsSnapshot,
      correct_option_snapshot: newCorrectKey,
      explanation_snapshot: q.explanation,
    };
  });

  return {
    questionIds: snapshots.map((s) => s.question_id),
    snapshots,
  };
}
