// Lead Qualification Scorecard configuration.
// Source: Frontier "Pre-Call Sales Plan + Sales Qualification Scorecard" (Mar 13, 2026).
// Thresholds, questions, hard stops and DQ reason labels all live here so they are easy to tune.
// To change a threshold, edit the "bands" of the stage below. Bands are checked in order;
// the first band whose "min" the total reaches is used.

export const MAX_ITEM_SCORE = 2;
export const ITEM_COUNT = 8;
export const MAX_TOTAL = MAX_ITEM_SCORE * ITEM_COUNT; // 16

// Outcome kinds: "advance" (moves forward), "review" (hold / pause / follow-up), "dq" (disqualified).
export const STAGES = [
  {
    id: 'stage_1',
    number: 1,
    name: 'Pre-Qualification Call',
    shortName: 'Stage 1 · Pre-Qual Call',
    rule: null,
    reminder: null,
    questions: [
      { q: 'Does the prospect appear to have a real problem worth solving?', options: ['No real issue or casual curiosity only', 'Some issue, but not clearly important', 'Clear problem that matters to them'] },
      { q: 'Does the project seem important enough to the prospect right now?', options: ['They are not making time or showing urgency', 'Some interest, but importance is uncertain', 'They clearly care and are making time'] },
      { q: 'Is the prospect willing to invest time, energy, and money into a proper planning process?', options: ['Wants shortcuts or free pricing only', 'Some openness, but hesitant', 'Understands this will take effort and appears willing'] },
      { q: 'Is there a clear and workable decision-making process?', options: ['Unclear who decides or obvious issues', 'Some clarity, but gaps remain', 'Clear decision path and process'] },
      { q: 'Are the decision-makers and key influencers identified?', options: ['Not identified', 'Partially identified', 'Clearly identified'] },
      { q: 'Is this the kind of project and client Frontier should take on?', options: ['Wrong fit', 'Possible fit, but uncertain', 'Strong fit'] },
      { q: 'Does the prospect show trust in process?', options: ['Resistant to process or wants a shortcut', 'Some openness, but skeptical', 'Open to a structured expert-led process'] },
      { q: "Does the prospect appear coachable and respectful of Frontier's expertise?", options: ['Treats Frontier like a commodity bidder', 'Mixed signals', 'Clearly values expert guidance'] },
    ],
    hardStops: [
      'No meaningful pain',
      'Wrong service area',
      'Refuses process',
      'Wants pricing without process',
      'Prospect expects Frontier to care more',
      'Serious behavior / respect issue',
    ],
    bands: [
      { min: 13, key: 'qualified_in_person', label: 'Qualified to In-Person Meeting', kind: 'advance' },
      { min: 9, key: 'qualified_virtual', label: 'Qualified to Virtual Meeting', kind: 'advance' },
      { min: 0, key: 'dq', label: "DQ'd", kind: 'dq' },
    ],
  },
  {
    id: 'stage_2',
    number: 2,
    name: 'Virtual Qualification Meeting',
    shortName: 'Stage 2 · Virtual Meeting',
    rule: 'Pain Indicator Survey must be completed first.',
    reminder: null,
    questions: [
      { q: 'Has the Pain Indicator Survey been completed thoughtfully?', options: ['Not completed / low effort', 'Completed, but thin or unclear', 'Completed well with useful insight'] },
      { q: "Is the prospect's pain clearly real and meaningful?", options: ['Still weak or vague', 'Some real concern', 'Strong, meaningful pain'] },
      { q: 'Is the project important enough that they are making time for it?', options: ['Poor availability / delays / avoidance', 'Some effort, but inconsistent', 'Clearly making time because it matters'] },
      { q: 'Is the prospect showing enough commitment to justify Frontier investing more time?', options: ['Weak engagement', 'Moderate engagement', 'Strong engagement and follow-through'] },
      { q: 'Is the decision-making process clear and workable?', options: ['Still blocked or unclear', 'Some clarity, but gaps remain', 'Clear and workable'] },
      { q: 'Are all decision-makers and key influencers identified, and is there a plan to involve them?', options: ['No', 'Partial', 'Yes'] },
      { q: 'Is the client-project relationship a good mutual fit?', options: ['Poor fit', 'Mixed fit', 'Strong fit'] },
      { q: 'Does the prospect trust the process enough to continue?', options: ['Resists structure or process', 'Partially open', 'Clearly trusts and follows the process'] },
    ],
    hardStops: [
      'Pain Indicator Survey not completed',
      'No meaningful pain',
      'No plan to involve decision-makers',
      'Process resistance',
      'Poor follow-through / no time commitment',
      'Clearly not a fit',
    ],
    bands: [
      { min: 12, key: 'qualified_in_person', label: 'Qualified to In-Person Meeting', kind: 'advance' },
      // The scorecard says "DQ'd or paused for manager review" for 0–11. The salesperson (or manager)
      // confirms whether it is a pause or a DQ; a confirmed DQ is recorded as a DQ.
      { min: 0, key: 'dq_or_paused', label: "DQ'd or paused for manager review", kind: 'review', confirmDq: true },
    ],
  },
  {
    id: 'stage_3',
    number: 3,
    name: 'In-Person Meeting',
    shortName: 'Stage 3 · In-Person Meeting',
    rule: 'All decision-makers / influencers should be present.',
    reminder: null,
    questions: [
      { q: 'After full discovery, is the pain clearly strong enough to justify action?', options: ['Still weak or unconvincing', 'Moderate', 'Strong and compelling'] },
      { q: 'Does the prospect seem committed enough to invest in pre-construction?', options: ['No real planning commitment', 'Possible, but uncertain', 'Clear willingness to invest properly'] },
      { q: 'Is the project important enough that they are showing up prepared and engaged?', options: ['Weak effort / low importance', 'Moderate effort', 'High engagement because it matters'] },
      { q: 'Are all decision-makers and key influencers present?', options: ['No', 'Partial', 'Yes'] },
      { q: 'Is the decision process clear enough to move toward proposal?', options: ['Unclear or blocked', 'Some clarity, but unresolved issues', 'Clear path to decision'] },
      { q: 'Is this a strong mutual fit for Frontier?', options: ['Poor fit', 'Mixed fit', 'Strong fit'] },
      { q: "Does the prospect trust Frontier's process?", options: ['Still resisting process', 'Some buy-in', 'Clearly trusts the process'] },
      { q: "Would creating a proposal be a wise use of Frontier's time?", options: ['No', 'Maybe / caution', 'Yes, definitely'] },
    ],
    hardStops: [
      'No meaningful pain after full discovery',
      'Missing decision-makers with no willingness to involve them',
      'Wants expert outcome without expert process',
      'Budget / commitment clearly incompatible',
      'Obvious bad-fit behavior or expectations',
      'Proposal would be a poor use of time',
    ],
    bands: [
      { min: 13, key: 'qualified_precon_proposal', label: 'Qualified to Pre-Con Proposal', kind: 'advance' },
      { min: 9, key: 'hold_requalify', label: 'Hold / requalify / manager review', kind: 'review' },
      { min: 0, key: 'dq', label: "DQ'd", kind: 'dq' },
    ],
  },
  {
    id: 'stage_4',
    number: 4,
    name: 'Pre-Construction Proposal Meeting',
    shortName: 'Stage 4 · Pre-Con Proposal',
    rule: 'Everyone needed for a yes should be present.',
    reminder: 'Pre-con deposit = 10% of projected pre-con cost or $10,000, whichever is lower.',
    questions: [
      { q: 'Does the prospect clearly acknowledge the problem and the need to solve it?', options: ['No real ownership', 'Partial ownership', 'Strong ownership'] },
      { q: 'Do they see clear value in pre-construction?', options: ['Does not see value', 'Some value seen', 'Clearly understands the value'] },
      { q: 'Are they willing to commit time, energy, and money to proceed?', options: ['No', 'Some hesitation', 'Yes'] },
      { q: 'Are all decision-makers and key influencers present and aligned?', options: ['No', 'Partial', 'Yes'] },
      { q: 'Is there a clear path to agreement and deposit?', options: ['No', 'Maybe / unresolved details', 'Clear next step'] },
      { q: 'Do they still appear to be a strong mutual fit?', options: ['No', 'Some concerns', 'Yes'] },
      { q: 'Do they trust the process enough to say yes to it?', options: ['No', 'Some hesitation', 'Yes'] },
      { q: 'Is their current behavior consistent with someone ready to proceed now?', options: ['No', 'Maybe / uncertain', 'Yes'] },
    ],
    hardStops: [
      'Says no',
      'No decision-makers present for a real yes',
      'Does not see value in pre-construction',
      'Wants to delay with no concrete next step',
      'Process resistance remains',
    ],
    bands: [
      { min: 14, key: 'converted_precon', label: 'Converted to Pre-Con', kind: 'advance' },
      { min: 10, key: 'follow_up_meeting', label: 'Follow-Up Meeting Set', kind: 'review' },
      { min: 0, key: 'dq', label: "DQ'd", kind: 'dq' },
    ],
  },
];

export const DQ_OUTCOME = { key: 'dq', label: "DQ'd", kind: 'dq' };
export const HARD_STOP_REASON_PREFIX = 'Hard stop: ';
export const LOW_SCORE_REASON_PREFIX = 'Low score: ';

export const getStage = (stageId) => STAGES.find((s) => s.id === stageId) || null;

export function scoreBand(stage, total) {
  return stage.bands.find((b) => total >= b.min) || stage.bands[stage.bands.length - 1];
}

export function computeTotal(scores) {
  return scores.reduce((sum, s) => sum + (typeof s === 'number' ? s : 0), 0);
}

export function isComplete(scores) {
  return scores.length === ITEM_COUNT && scores.every((s) => s === 0 || s === 1 || s === 2);
}

/**
 * Work out the outcome for a scorecard.
 * scores: array of 8 values (0/1/2 or null)
 * hardStops: array of checked hard-stop labels
 * override: { enabled, note }
 * stage2Decision: 'paused' | 'dq' | null  (only used when the stage band has confirmDq)
 */
export function evaluateScorecard(stage, scores, hardStops = [], override = {}, stage2Decision = null) {
  const complete = isComplete(scores);
  const total = computeTotal(scores);
  const band = scoreBand(stage, total);
  const hardStopTriggered = hardStops.length > 0;
  const overrideValid = !!override.enabled && !!(override.note || '').trim();
  let outcome = band;
  let isDq = band.kind === 'dq';
  let needsDecision = false;

  if (hardStopTriggered && !overrideValid) {
    outcome = { ...DQ_OUTCOME, label: "DQ'd (hard stop)" };
    isDq = true;
  } else if (band.confirmDq) {
    needsDecision = true;
    if (stage2Decision === 'dq') {
      outcome = { ...DQ_OUTCOME, label: "DQ'd" };
      isDq = true;
    } else if (stage2Decision === 'paused') {
      outcome = { key: 'paused_manager_review', label: 'Paused for manager review', kind: 'review' };
      isDq = false;
    }
  }

  return {
    complete,
    total,
    scoreOutcome: band,
    outcome,
    isDq,
    hardStopTriggered,
    overrideValid,
    needsDecision: needsDecision && !stage2Decision,
    overriddenHardStop: hardStopTriggered && overrideValid,
  };
}

// Short labels for the 8 scoring areas, used as DQ reasons ("Low score: ...").
export const AREA_LABELS = {
  stage_1: ['Problem / pain', 'Importance / urgency', 'Willingness to invest in planning', 'Decision-making process', 'Decision-makers identified', 'Project / client fit', 'Trust in process', 'Coachable / respectful'],
  stage_2: ['Pain Indicator Survey quality', 'Pain real and meaningful', 'Making time for project', 'Commitment / engagement', 'Decision-making process', 'Decision-makers identified & involved', 'Mutual fit', 'Trust in process'],
  stage_3: ['Pain after full discovery', 'Commitment to pre-construction', 'Prepared and engaged', 'Decision-makers present', 'Decision process', 'Mutual fit', 'Trust in process', 'Proposal worth Frontier time'],
  stage_4: ['Ownership of problem', 'Value of pre-construction', 'Willing to commit', 'Decision-makers present & aligned', 'Path to agreement and deposit', 'Mutual fit', 'Trust in process', 'Ready to proceed now'],
};

export function areaReason(stageId, index) {
  const labels = AREA_LABELS[stageId] || [];
  return LOW_SCORE_REASON_PREFIX + (labels[index] || `Question ${index + 1}`);
}

export function hardStopReason(label) {
  return HARD_STOP_REASON_PREFIX + label;
}

// Lowest-scoring areas: all items with the lowest score given (0 if any, otherwise 1), only if below 2.
export function lowestScoringAreas(stageId, scores) {
  const answered = scores.map((s, i) => ({ s, i })).filter((x) => typeof x.s === 'number');
  if (!answered.length) return [];
  const min = Math.min(...answered.map((x) => x.s));
  if (min >= 2) return [];
  return answered.filter((x) => x.s === min).map((x) => ({ index: x.i, score: x.s, reason: areaReason(stageId, x.i) }));
}

export function formatBandRange(stage, bandIndex) {
  const band = stage.bands[bandIndex];
  const upper = bandIndex === 0 ? MAX_TOTAL : stage.bands[bandIndex - 1].min - 1;
  return band.min === upper ? `${band.min}` : `${band.min}–${upper}`;
}
