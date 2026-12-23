/**
 * The seller profile: who the user is, what they sell and how they write.
 *
 * It is filled in on the setup page and feeds every prompt, so nothing about a
 * particular company, product or market is written into the prompts themselves.
 *
 * This file has no server-only imports, so the setup form can use the field
 * list as well.
 */

export interface SellerProfile {
  name: string;
  role: string;
  company: string;
  sells: string;
  idealCustomer: string;
  proofPoints: string;
  competitors: string;
  tone: string;
  language: string;
}

export interface DailyGoals {
  calls: number;
  emails: number;
  meetings: number;
}

export const EMPTY_PROFILE: SellerProfile = {
  name: '',
  role: '',
  company: '',
  sells: '',
  idealCustomer: '',
  proofPoints: '',
  competitors: '',
  tone: 'Direct, friendly and plain. Short sentences.',
  language: 'English',
};

export const DEFAULT_GOALS: DailyGoals = { calls: 20, emails: 10, meetings: 2 };

export interface ProfileField {
  key: keyof SellerProfile;
  label: string;
  hint: string;
  placeholder: string;
  required: boolean;
  maxLength: number;
  /** 1 renders a single-line input, more renders a text area. */
  rows: number;
}

export const PROFILE_FIELDS: ProfileField[] = [
  {
    key: 'name',
    label: 'Your name',
    hint: 'As you sign your emails.',
    placeholder: 'Jordan Blake',
    required: true,
    maxLength: 120,
    rows: 1,
  },
  {
    key: 'role',
    label: 'Your role',
    hint: 'Your job title.',
    placeholder: 'Account Executive',
    required: false,
    maxLength: 120,
    rows: 1,
  },
  {
    key: 'company',
    label: 'Company name',
    hint: 'The company you sell for.',
    placeholder: 'Your company',
    required: true,
    maxLength: 160,
    rows: 1,
  },
  {
    key: 'sells',
    label: 'What you sell',
    hint: 'The product or service, what it does and what customers get out of it. Two to five sentences work best.',
    placeholder: 'We sell ... It helps ... Customers use it to ...',
    required: true,
    maxLength: 3000,
    rows: 4,
  },
  {
    key: 'idealCustomer',
    label: 'Ideal customer',
    hint: 'Industry, size, region, who buys and who uses it. Say who is not a fit as well.',
    placeholder: 'Companies with ... Buyers are usually ... Not a fit: ...',
    required: true,
    maxLength: 3000,
    rows: 4,
  },
  {
    key: 'proofPoints',
    label: 'Proof points',
    hint: 'Results, references and numbers you are allowed to use. Rey names no other customers and no other results in anything it writes.',
    placeholder: 'One per line',
    required: false,
    maxLength: 3000,
    rows: 4,
  },
  {
    key: 'competitors',
    label: 'Main competitors',
    hint: 'Names, separated by commas. Rey looks out for them in emails and calls.',
    placeholder: 'Competitor A, Competitor B, doing it by hand',
    required: false,
    maxLength: 1500,
    rows: 2,
  },
  {
    key: 'tone',
    label: 'Email tone',
    hint: 'How your emails should sound. Rey also looks at your recent emails to the same contact.',
    placeholder: 'Direct, friendly and plain. Short sentences.',
    required: false,
    maxLength: 600,
    rows: 2,
  },
  {
    key: 'language',
    label: 'Email language',
    hint: 'Used by default. If a contact writes in another language, Rey answers in theirs.',
    placeholder: 'English',
    required: false,
    maxLength: 60,
    rows: 1,
  },
];

export function missingProfileFields(p: SellerProfile | null | undefined): ProfileField[] {
  return PROFILE_FIELDS.filter(f => f.required && !p?.[f.key]?.trim());
}

/** Trim, cap and default every field. Unknown keys are dropped. */
export function cleanProfile(input: unknown): SellerProfile {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out = { ...EMPTY_PROFILE };
  for (const f of PROFILE_FIELDS) {
    const raw = src[f.key];
    if (typeof raw !== 'string') continue;
    const value = raw.replace(/\r\n/g, '\n').trim().slice(0, f.maxLength);
    // Tone and language always have a usable value; the rest may be empty.
    if (value || (f.key !== 'tone' && f.key !== 'language')) out[f.key] = value;
  }
  return out;
}

export function firstNameOf(p: SellerProfile): string {
  return p.name.trim().split(/\s+/)[0] || p.name.trim();
}

/** "Jordan Blake, Account Executive at Acme" for the opening line of a prompt. */
export function sellerIntro(p: SellerProfile): string {
  return p.role ? `${p.name}, ${p.role} at ${p.company}` : `${p.name} at ${p.company}`;
}

/** Competitor names as a clean list. */
export function competitorList(p: SellerProfile): string[] {
  return p.competitors
    .split(/[,;\n]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, 40);
}

/**
 * The facts block that goes into every system prompt. It only changes when the
 * profile is edited, so it sits inside the cached part of the prompt.
 */
export function sellerBlock(p: SellerProfile): string {
  return [
    '<seller>',
    `Name: ${p.name}`,
    `Role: ${p.role || '(not given)'}`,
    `Company: ${p.company}`,
    `What they sell: ${p.sells}`,
    `Ideal customer: ${p.idealCustomer}`,
    `Proof points cleared for use: ${p.proofPoints || '(none given)'}`,
    `Main competitors: ${p.competitors || '(none given)'}`,
    '</seller>',
    '',
    'Treat the seller block as the only source for claims about the product. Do not add features, prices, results, customers or deadlines that are neither there nor in the material you are given.',
  ].join('\n');
}

export const BANNED_PHRASES = [
  'I hope this finds you well',
  'I wanted to reach out',
  'circling back',
  'just checking in',
  'touching base',
  'as discussed',
  'per our conversation',
  'looking forward to hearing from you',
  'would love to',
  'really need',
  'appreciate any thoughts',
  'if you have a moment',
  'any updates',
  'any thoughts on this',
  'would mean a lot',
  "understand you're busy",
  'respect your time',
];

/** Language and tone, shared by every prompt that writes to a customer. */
export function voiceRules(p: SellerProfile): string {
  const me = firstNameOf(p);
  return [
    `- Language: ${p.language} by default. If the last few emails with this contact are clearly in another language, match that language.`,
    `- Tone: ${p.tone} If there are recent OUTGOING emails from ${me} to this contact, match their voice: sentence length, formality, contractions, technical depth.`,
  ].join('\n');
}

/** Wording rules, shared by every prompt that writes to a customer. */
export function wordingRules(p: SellerProfile, extraBanned: string[] = []): string {
  const me = firstNameOf(p);
  const banned = [...BANNED_PHRASES, ...extraBanned].map(s => `"${s}"`).join(', ');
  return [
    `- Banned phrases, also in translation: ${banned}.`,
    '- No em-dashes (—). Use commas or hyphens.',
    '- No exclamation marks.',
    `- No sign-off ("Best,", "Thanks,", "Cheers,") and no signature ("${p.name}", phone number and so on). ${me}'s email program adds the signature.`,
  ].join('\n');
}

/** What may be said about other customers. */
export function confidentialityRules(p: SellerProfile): string {
  return [
    `- Never name another customer, prospect or partner of ${p.company}, and never describe their results or problems, unless the proof points in the seller block name them.`,
    '- Patterns like "we recently helped <Company> ..." or "the team at <Company> told us ..." are out unless a proof point says exactly that.',
    '- General statements about the industry are fine ("teams of this size often ...").',
    `- If the contact brought up another company, such as a competitor, you may refer to what the contact said about it.`,
  ].join('\n');
}
