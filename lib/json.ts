/** Reading JSON out of a model answer, with a check of its shape. */

export class AnswerFormatError extends Error {
  constructor() {
    super("Claude's answer was not in the expected form. Try again.");
    this.name = 'AnswerFormatError';
  }
}

/** Candidates from strict to lenient: the whole text, a code fence, the outermost braces. */
function* candidates(text: string): Generator<string> {
  const whole = text.trim();
  yield whole;
  const fenced = whole.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) yield fenced[1].trim();
  const first = whole.indexOf('{');
  const last = whole.lastIndexOf('}');
  if (first >= 0 && last > first) yield whole.slice(first, last + 1);
}

export function parseJsonOutput<T>(text: string, validate: (x: unknown) => x is T): T {
  for (const candidate of candidates(text)) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (validate(parsed)) return parsed;
    } catch {
      /* try the next candidate */
    }
  }
  throw new AnswerFormatError();
}

// ----- Small shape checks used by the validators -----

export function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

export function isStringArray(x: unknown): x is string[] {
  return Array.isArray(x) && x.every(s => typeof s === 'string');
}

export function isOptionalString(x: unknown): boolean {
  return x === undefined || x === null || typeof x === 'string';
}
