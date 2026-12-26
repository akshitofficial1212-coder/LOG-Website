/**
 * The question banks behind the Family Circle.
 *
 * Feature 1 — Family Page ("This week"): ONE question a week that every voice in
 * the family answers. Not a chat, not a feed: the answers become one page.
 *
 * Feature 2 — Then & Now: ONE question asked to the elders about their own
 * childhood, paired with the child's own moment at the same age.
 *
 * The wording is deliberately plain and specific. A question that can be answered
 * in one sentence by an eight-year-old cousin and by a seventy-year-old
 * grandmother is a good question.
 */

export type FamilyAgeBand = '0-6m' | '6-24m' | '2-6y' | '6y+';

export interface FamilyQuestion {
  id: string;
  /** `{child}` is replaced with the child's name at render time. */
  text: string;
  bands: FamilyAgeBand[];
}

export interface ElderQuestion {
  id: string;
  text: string;
  /** Child milestones this question pairs with (ids from MILESTONE_CATALOG). */
  anchorMilestoneIds: string[];
}

export const FAMILY_QUESTIONS: FamilyQuestion[] = [
  {
    id: 'fq-remember',
    text: 'What did {child} do this week that you want to remember?',
    bands: ['0-6m', '6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-laugh',
    text: 'What made {child} laugh this week?',
    bands: ['0-6m', '6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-first-time',
    text: 'What did {child} do for the first time this week?',
    bands: ['0-6m', '6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-surprised',
    text: 'What did {child} do this week that surprised you?',
    bands: ['0-6m', '6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-sound',
    text: 'What sound or word did {child} say this week that we should write down?',
    bands: ['0-6m', '6-24m', '2-6y'],
  },
  {
    id: 'fq-reach',
    text: 'What did {child} reach for, look at or follow with their eyes this week?',
    bands: ['0-6m'],
  },
  {
    id: 'fq-calm',
    text: 'What sound, song or pair of arms calmed {child} this week?',
    bands: ['0-6m', '6-24m'],
  },
  {
    id: 'fq-taste',
    text: 'What new taste or texture did {child} try this week, and what was the face?',
    bands: ['6-24m'],
  },
  {
    id: 'fq-notice',
    text: 'What did {child} notice this week that the grown-ups walked past?',
    bands: ['6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-favourite',
    text: 'What is {child}’s favourite thing right now — a toy, a person, a song?',
    bands: ['6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-together',
    text: 'What did you do together this week that {child} will remember?',
    bands: ['0-6m', '6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-try-hard',
    text: 'What did {child} try hard at this week, even if it did not work yet?',
    bands: ['6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-hard-day',
    text: 'What was hard for {child} this week, and how did they come out of it?',
    bands: ['2-6y', '6y+'],
  },
  {
    id: 'fq-help',
    text: 'Who did {child} help this week, and what did they do?',
    bands: ['2-6y', '6y+'],
  },
  {
    id: 'fq-no',
    text: 'What did {child} say “no” to this week, and what did they want instead?',
    bands: ['2-6y', '6y+'],
  },
  {
    id: 'fq-story',
    text: 'Which story or song does {child} want again and again?',
    bands: ['6-24m', '2-6y', '6y+'],
  },
  {
    id: 'fq-asked',
    text: 'What question did {child} ask this week that you did not know how to answer?',
    bands: ['2-6y', '6y+'],
  },
  {
    id: 'fq-proud',
    text: 'What is something {child} did this week that {child} is proud of?',
    bands: ['2-6y', '6y+'],
  },
  {
    id: 'fq-away',
    text: 'What did {child} do this week when you were not watching?',
    bands: ['2-6y', '6y+'],
  },
  {
    id: 'fq-teach',
    text: 'What did {child} teach you this week?',
    bands: ['2-6y', '6y+'],
  },
];

export const THEN_NOW_QUESTIONS: ElderQuestion[] = [
  {
    id: 'tn-first-word',
    text: 'What was your first word, and who remembers it?',
    anchorMilestoneIds: ['q-3-2'],
  },
  {
    id: 'tn-first-steps',
    text: 'When did you first walk on your own, and what were you holding?',
    anchorMilestoneIds: ['q-3-3'],
  },
  {
    id: 'tn-first-laugh',
    text: 'What made you laugh as a small child — what do you still remember?',
    anchorMilestoneIds: ['q-2-1'],
  },
  {
    id: 'tn-first-tooth',
    text: 'What happened when you lost your first tooth?',
    anchorMilestoneIds: ['q-7-1'],
  },
  {
    id: 'tn-favourite-game',
    text: 'What was your favourite game to play as a child, and who did you play it with?',
    anchorMilestoneIds: ['q-5-1', 'q-4-1'],
  },
  {
    id: 'tn-first-day-school',
    text: 'What was your first day of school like?',
    anchorMilestoneIds: ['q-6-2'],
  },
  {
    id: 'tn-a-why',
    text: 'What is one “why” question you remember asking as a child?',
    anchorMilestoneIds: ['q-6-1'],
  },
  {
    id: 'tn-home-rule',
    text: 'What was a rule in your childhood home that you still remember?',
    anchorMilestoneIds: ['q-7-2'],
  },
  {
    id: 'tn-sick-day',
    text: 'What did your family do for you when you were sick as a child?',
    anchorMilestoneIds: ['q-8-1'],
  },
  {
    id: 'tn-comfort-food',
    text: 'What did your mother or father cook for you as a child that you still taste?',
    anchorMilestoneIds: ['q-4-1', 'q-8-2'],
  },
  {
    id: 'tn-what-you-called-yourself',
    text: 'What did you call yourself when you were very small?',
    anchorMilestoneIds: ['q-4-2'],
  },
  {
    id: 'tn-grown-up-dream',
    text: 'What did you want to be when you grew up?',
    anchorMilestoneIds: ['q-9-1', 'q-9-2'],
  },
  {
    id: 'tn-advice',
    text: 'What is one thing you know now that you wish you knew at eighteen?',
    anchorMilestoneIds: ['q-10-1', 'q-10-2'],
  },
];

/** Relation labels offered when adding a family member. Free text is always allowed. */
export const SUGGESTED_RELATIONS = [
  'Amma',
  'Appa',
  'Ajji',
  'Thatha',
  'Nani',
  'Dada',
  'Anna',
  'Akka',
  'Mama',
  'Chithi',
  'Friend',
] as const;

export const MAX_VOICES_PER_PAGE = 8;
export const MAX_VOICE_CHARS = 600;
export const MAX_FAMILY_MEMBERS = 12;
