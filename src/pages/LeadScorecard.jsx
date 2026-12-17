import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ScorecardLeadPicker from '@/components/leads/ScorecardLeadPicker';
import { hasPageAccess } from '@/lib/permissions';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, BarChart3, Check, ClipboardCheck, RotateCcw, AlertTriangle, ShieldAlert } from 'lucide-react';
import {
  AREA_LABELS, STAGES, getStage, evaluateScorecard, lowestScoringAreas, hardStopReason, formatBandRange, MAX_TOTAL,
} from '@/lib/leadScorecardConfig';

// Who may override a hard-stop DQ. Matches the app's existing model:
// admins have role === 'admin'; managers are flagged is_department_manager with managed departments
// (same test as Layout.jsx / KPIDefinitions.jsx).
export function canOverrideHardStop(u) {
  if (!u) return false;
  if (u.role === 'admin') return true;
  return !!u.is_department_manager && (u.managed_departments?.length || 0) > 0;
}

const EMPTY_SCORES = [null, null, null, null, null, null, null, null];

const todayLocal = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const toneClasses = {
  advance: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  review: 'bg-amber-50 border-amber-300 text-amber-800',
  dq: 'bg-red-50 border-red-300 text-red-800',
  pending: 'bg-slate-50 border-slate-200 text-slate-600',
};

export default function LeadScorecard() {
  const queryClient = useQueryClient();
  const startedAt = useRef(Date.now());
  const [step, setStep] = useState('details'); // details | questions | result | saved
  const [stageId, setStageId] = useState(null);
  const [searchParams] = useSearchParams();
  const [leadName, setLeadName] = useState(() => searchParams.get('lead') || '');
  const [btRef, setBtRef] = useState(() => searchParams.get('bt') || '');
  const [leadId, setLeadId] = useState(() => searchParams.get('leadId') || '');
  const prefilled = !!(searchParams.get('lead') || searchParams.get('leadId'));
  const [date, setDate] = useState(todayLocal());
  const [scores, setScores] = useState(EMPTY_SCORES);
  const [index, setIndex] = useState(0);
  const [hardStops, setHardStops] = useState([]);
  const [override, setOverride] = useState(false);
  const [overrideNote, setOverrideNote] = useState('');
  const [stage2Decision, setStage2Decision] = useState(null);
  const [reasons, setReasons] = useState([]);
  const [reasonNote, setReasonNote] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedRecord, setSavedRecord] = useState(null);

  const { data: user } = useQuery({ queryKey: ['leadScorecardUser'], queryFn: () => base44.auth.me() });
  const canOverride = canOverrideHardStop(user);
  const { data: recent = [] } = useQuery({
    queryKey: ['leadScorecards'],
    queryFn: () => base44.entities.LeadScorecard.list('-created_date', 10),
  });

  const stage = stageId ? getStage(stageId) : null;
  const result = useMemo(
    () => (stage ? evaluateScorecard(stage, scores, hardStops, { enabled: override && canOverride, note: overrideNote }, stage2Decision) : null),
    [stage, scores, hardStops, override, overrideNote, stage2Decision, canOverride]
  );
  const lowAreas = useMemo(() => (stage ? lowestScoringAreas(stage.id, scores) : []), [stage, scores]);
  const answeredCount = scores.filter((s) => s !== null).length;

  // Pre-select DQ reasons: checked hard stops + lowest-scoring areas.
  useEffect(() => {
    if (!result?.isDq || !stage) return;
    setReasons((prev) => {
      if (prev.length) return prev;
      return [...hardStops.map(hardStopReason), ...lowAreas.map((a) => a.reason)];
    });
  }, [result?.isDq, stage, hardStops, lowAreas]);

  const reset = () => {
    startedAt.current = Date.now();
    setStep('details'); setStageId(null); setLeadName(''); setBtRef(''); setLeadId(''); setDate(todayLocal());
    setScores(EMPTY_SCORES); setIndex(0); setHardStops([]); setOverride(false); setOverrideNote('');
    setStage2Decision(null); setReasons([]); setReasonNote(''); setNotes(''); setSavedRecord(null);
  };

  const pickScore = (value) => {
    const next = [...scores];
    next[index] = value;
    setScores(next);
    if (index < 7) setTimeout(() => setIndex(index + 1), 120);
  };

  const toggleHardStop = (label) => {
    setHardStops((prev) => (prev.includes(label) ? prev.filter((h) => h !== label) : [...prev, label]));
    setReasons([]);
  };

  const toggleReason = (r) => setReasons((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  const overrideMissingNote = result?.hardStopTriggered && override && canOverride && !overrideNote.trim();
  const canSave =
    !!stage && !!leadName.trim() && result?.complete &&
    !overrideMissingNote &&
    !(result.needsDecision) &&
    !(result.isDq && reasons.length === 0 && !reasonNote.trim());

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      // Re-check the signed-in user's role at save time; a non-manager can never record an override.
      const freshUser = await base44.auth.me().catch(() => user);
      const allowedOverride = canOverrideHardStop(freshUser);
      if (override && result.hardStopTriggered && !allowedOverride) {
        setOverride(false); setOverrideNote('');
        throw new Error('Only managers and admins can record a manager override.');
      }
      const overrideApplied = result.overriddenHardStop && allowedOverride;
      const record = {
        lead_name: leadName.trim(),
        lead_id: leadId || '',
        buildertrend_lead_ref: btRef.trim(),
        salesperson_id: user?.id || '',
        salesperson_name: user?.full_name || user?.email || '',
        salesperson_email: user?.email || '',
        stage: stage.id,
        stage_label: `Stage ${stage.number}: ${stage.name}`,
        scorecard_date: date || todayLocal(),
        ...Object.fromEntries(scores.map((s, i) => [`score_${i + 1}`, s])),
        item_scores: scores.map((s, i) => ({ item: i + 1, question: stage.questions[i].q, score: s, answer: stage.questions[i].options[s] })),
        total_score: result.total,
        score_outcome: result.scoreOutcome.label,
        outcome: result.outcome.key,
        outcome_label: result.outcome.label,
        hard_stops: hardStops,
        hard_stop_triggered: result.hardStopTriggered,
        is_dq: result.isDq,
        dq_reasons: result.isDq ? reasons : [],
        dq_reason_note: result.isDq ? reasonNote.trim() : '',
        manager_override: overrideApplied,
        manager_override_note: overrideApplied ? overrideNote.trim() : '',
        notes: notes.trim(),
        duration_seconds: Math.round((Date.now() - startedAt.current) / 1000),
        is_test: /^TEST\b/i.test(leadName.trim()),
      };
      const created = await base44.entities.LeadScorecard.create(record);
      setSavedRecord({ ...record, id: created?.id });
      queryClient.invalidateQueries({ queryKey: ['leadScorecards'] });
      setStep('saved');
      toast.success('Scorecard saved');
    } catch (e) {
      toast.error('Could not save scorecard: ' + (e?.message || 'unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const LiveBar = () => (
    <div className="sticky top-0 lg:top-0 z-20 -mx-6 lg:mx-0 px-4 py-2 bg-white/95 backdrop-blur border-b border-slate-200 lg:rounded-xl lg:border flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-slate-500 truncate">{stage?.shortName} · {leadName || 'Lead'}</p>
        <p className="text-sm font-semibold text-slate-900">{answeredCount}/8 answered · Total {result?.total ?? 0}/{MAX_TOTAL}</p>
      </div>
      <div className={`text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-lg border text-right ${
        result?.hardStopTriggered && !result.overrideValid ? toneClasses.dq
          : result?.complete ? toneClasses[result.scoreOutcome.kind] : toneClasses.pending
      }`}>
        {result?.hardStopTriggered && !result.overrideValid
          ? "Hard stop → DQ'd"
          : result?.complete ? result.scoreOutcome.label : 'Answer all 8'}
      </div>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-24">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-1">Lead Scorecard</h1>
          <p className="text-base text-slate-500">Qualify or disqualify a lead in under 2 minutes.</p>
        </div>
        {hasPageAccess(user, 'DQReasons') && (
          <Link to="/DQReasons">
            <Button variant="outline" size="sm" className="gap-2"><BarChart3 className="w-4 h-4" /> DQ Reasons</Button>
          </Link>
        )}
      </div>

      {step === 'details' && (
        <>
          <Card>
            <CardContent className="p-4 sm:p-6 space-y-4">
              <div>
                <label htmlFor="scorecard-lead-name" className="text-sm font-medium text-slate-700">Lead / client name *</label>
                <ScorecardLeadPicker value={leadName} user={user} onChange={name => { setLeadName(name); setLeadId(''); }} onSelect={(lead, name) => { setLeadName(name); setLeadId(lead.id); }} />
                {leadId && <p className="text-xs text-slate-500 mt-1">{prefilled && leadId === searchParams.get('leadId') ? 'Prefilled from the Leads page and linked to that lead.' : 'Linked to the selected lead.'}</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700">Buildertrend lead reference (optional)</label>
                  <Input value={btRef} onChange={(e) => setBtRef(e.target.value)} placeholder="BT lead ID or name" className="mt-1 h-12 text-base" />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Date</label>
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 h-12 text-base" />
                </div>
              </div>
              <p className="text-sm text-slate-500">Salesperson: <span className="font-medium text-slate-700">{user?.full_name || user?.email || '…'}</span></p>
            </CardContent>
          </Card>

          <div>
            <p className="text-sm font-semibold text-slate-700 mb-2">Choose the sales stage</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STAGES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStageId(s.id)}
                  className={`text-left p-4 rounded-xl border-2 transition-all ${stageId === s.id ? 'border-[#ea7924] bg-orange-50 shadow' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                >
                  <p className="text-xs font-semibold text-[#ea7924] uppercase tracking-wide">Stage {s.number}</p>
                  <p className="font-semibold text-slate-900">{s.name}</p>
                  {s.rule && <p className="text-xs text-slate-500 mt-1">{s.rule}</p>}
                </button>
              ))}
            </div>
          </div>

          <Button
            className="w-full h-12 text-base bg-[#ea7924] hover:bg-[#d66a1f] gap-2"
            disabled={!stageId || !leadName.trim()}
            onClick={() => { startedAt.current = Date.now(); setStep('questions'); setIndex(0); }}
          >
            Start scorecard <ArrowRight className="w-5 h-5" />
          </Button>

          {recent.length > 0 && (
            <Card>
              <CardContent className="p-4">
                <p className="text-sm font-semibold text-slate-700 mb-2">Recent scorecards</p>
                <ul className="divide-y divide-slate-100">
                  {recent.map((r) => (
                    <li key={r.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{r.lead_name}</p>
                        <p className="text-xs text-slate-500 truncate">{r.stage_label} · {r.salesperson_name} · {r.scorecard_date}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-semibold text-slate-900">{r.total_score}/{MAX_TOTAL}</p>
                        <p className={`text-xs ${r.is_dq ? 'text-red-600' : 'text-slate-500'}`}>{r.outcome_label}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {step === 'questions' && stage && (
        <>
          <LiveBar />
          {(stage.rule || stage.reminder) && index === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {stage.rule && <p>{stage.rule}</p>}
              {stage.reminder && <p className="font-medium">{stage.reminder}</p>}
            </div>
          )}

          {/* Progress dots */}
          <div className="flex gap-1.5">
            {scores.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Question ${i + 1}`}
                className={`h-2.5 flex-1 rounded-full ${i === index ? 'bg-[#ea7924]' : s !== null ? 'bg-orange-300' : 'bg-slate-200'}`}
              />
            ))}
          </div>

          <Card>
            <CardContent className="p-4 sm:p-6 space-y-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Question {index + 1} of 8</p>
              <h2 className="text-lg sm:text-xl font-semibold text-slate-900">{stage.questions[index].q}</h2>
              <div className="space-y-2.5">
                {stage.questions[index].options.map((opt, v) => {
                  const selected = scores[index] === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => pickScore(v)}
                      className={`w-full min-h-[56px] flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-[0.99] ${
                        selected ? 'border-[#ea7924] bg-orange-50' : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center font-bold ${
                        selected ? 'bg-[#ea7924] text-white' : v === 0 ? 'bg-red-100 text-red-700' : v === 1 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>{v}</span>
                      <span className="text-base text-slate-800">{opt}</span>
                      {selected && <Check className="w-5 h-5 ml-auto text-[#ea7924] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" className="h-11 gap-2" onClick={() => (index === 0 ? setStep('details') : setIndex(index - 1))}>
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            {index < 7 ? (
              <Button className="h-11 gap-2 bg-slate-800 hover:bg-slate-700" disabled={scores[index] === null} onClick={() => setIndex(index + 1)}>
                Next <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button className="h-11 gap-2 bg-[#ea7924] hover:bg-[#d66a1f]" disabled={!result.complete} onClick={() => setStep('result')}>
                Review & finish <ArrowRight className="w-4 h-4" />
              </Button>
            )}
          </div>
          {index === 7 && !result.complete && (
            <p className="text-sm text-slate-500 text-right">
              Unanswered: {scores.map((s, i) => (s === null ? i + 1 : null)).filter(Boolean).join(', ')}
            </p>
          )}
        </>
      )}

      {step === 'result' && stage && result && (
        <>
          <LiveBar />
          {stage.reminder && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">{stage.reminder}</div>
          )}

          {/* Hard stops */}
          <Card>
            <CardContent className="p-4 sm:p-6 space-y-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                <p className="font-semibold text-slate-900">Hard stops</p>
                <span className="text-xs text-slate-500">(check any that apply — any hard stop = DQ)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {stage.hardStops.map((h) => {
                  const on = hardStops.includes(h);
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => toggleHardStop(h)}
                      className={`min-h-[48px] flex items-center gap-3 px-3 py-2 rounded-lg border-2 text-left text-sm ${on ? 'border-red-400 bg-red-50 text-red-800' : 'border-slate-200 bg-white text-slate-700'}`}
                    >
                      <span className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${on ? 'bg-red-600 border-red-600' : 'border-slate-300'}`}>
                        {on && <Check className="w-4 h-4 text-white" />}
                      </span>
                      {h}
                    </button>
                  );
                })}
              </div>

              {result.hardStopTriggered && !canOverride && (
                <p className="mt-3 text-xs text-slate-500">A hard stop disqualifies the lead. Only a manager or admin can override it.</p>
              )}
              {result.hardStopTriggered && canOverride && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                    <Checkbox checked={override} onCheckedChange={(v) => setOverride(!!v)} />
                    Manager override (keep the score-based outcome despite the hard stop)
                  </label>
                  {override && (
                    <Textarea
                      value={overrideNote}
                      onChange={(e) => setOverrideNote(e.target.value)}
                      placeholder="Required: manager name and reason for the override"
                      className="text-base"
                    />
                  )}
                  {overrideMissingNote && <p className="text-xs text-red-600">An override needs a note.</p>}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Outcome */}
          <div className={`rounded-xl border-2 p-4 ${
            result.isDq ? toneClasses.dq : result.needsDecision ? toneClasses.review : toneClasses[result.outcome.kind]
          }`}>
            <p className="text-xs uppercase tracking-wide font-semibold opacity-70">Outcome · {result.total}/{MAX_TOTAL}</p>
            <p className="text-xl font-bold">{result.needsDecision ? result.scoreOutcome.label : result.outcome.label}</p>
            {result.overriddenHardStop && <p className="text-sm mt-1">Hard stop overridden by manager.</p>}
            <p className="text-xs mt-2 opacity-70">
              Score bands: {stage.bands.map((b, i) => `${formatBandRange(stage, i)} ${b.label}`).join(' · ')}
            </p>
          </div>

          {/* Stage 2 decision */}
          {result.scoreOutcome.confirmDq && !(result.hardStopTriggered && !result.overrideValid) && (
            <Card>
              <CardContent className="p-4 space-y-2">
                <p className="font-semibold text-slate-900">Is this lead paused for manager review, or disqualified?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setStage2Decision('paused')}
                    className={`h-12 rounded-lg border-2 font-medium ${stage2Decision === 'paused' ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-slate-200'}`}>
                    Paused for review
                  </button>
                  <button type="button" onClick={() => { setStage2Decision('dq'); setReasons([]); }}
                    className={`h-12 rounded-lg border-2 font-medium ${stage2Decision === 'dq' ? 'border-red-400 bg-red-50 text-red-800' : 'border-slate-200'}`}>
                    Disqualified
                  </button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* DQ reasons */}
          {result.isDq && (
            <Card className="border-red-200">
              <CardContent className="p-4 sm:p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                  <p className="font-semibold text-slate-900">Why is this lead DQ'd? *</p>
                </div>
                <div className="space-y-2">
                  {hardStops.map((h) => {
                    const r = hardStopReason(h);
                    return (
                      <label key={r} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                        <Checkbox checked={reasons.includes(r)} onCheckedChange={() => toggleReason(r)} /> {r}
                      </label>
                    );
                  })}
                  {stage.questions.map((_, i) => {
                    const labels = lowAreas.find((a) => a.index === i);
                    const r = `Low score: ` + (lowAreasLabel(stage.id, i));
                    return (
                      <label key={r} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                        <Checkbox checked={reasons.includes(r)} onCheckedChange={() => toggleReason(r)} />
                        <span>{r} <span className="text-slate-400">({scores[i]}/2){labels ? ' · lowest' : ''}</span></span>
                      </label>
                    );
                  })}
                </div>
                <Textarea value={reasonNote} onChange={(e) => setReasonNote(e.target.value)} placeholder="Optional note on why the lead was DQ'd" className="text-base" />
                {reasons.length === 0 && !reasonNote.trim() && <p className="text-xs text-red-600">Pick at least one reason.</p>}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-4 space-y-2">
              <label className="text-sm font-medium text-slate-700">Notes (optional)</label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything worth remembering about this lead" className="text-base" />
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" className="h-12 gap-2" onClick={() => { setStep('questions'); setIndex(7); }}>
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <Button className="h-12 flex-1 sm:flex-none sm:px-10 text-base bg-[#ea7924] hover:bg-[#d66a1f] gap-2" disabled={!canSave || saving} onClick={save}>
              <ClipboardCheck className="w-5 h-5" /> {saving ? 'Saving…' : 'Save scorecard'}
            </Button>
          </div>
        </>
      )}

      {step === 'saved' && savedRecord && (
        <Card>
          <CardContent className="p-6 text-center space-y-3">
            <div className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${savedRecord.is_dq ? 'bg-red-100' : 'bg-emerald-100'}`}>
              <Check className={`w-8 h-8 ${savedRecord.is_dq ? 'text-red-600' : 'text-emerald-600'}`} />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Saved: {savedRecord.lead_name}</h2>
            <p className="text-slate-600">{savedRecord.stage_label} · {savedRecord.total_score}/{MAX_TOTAL}</p>
            <p className={`text-lg font-semibold ${savedRecord.is_dq ? 'text-red-700' : 'text-emerald-700'}`}>{savedRecord.outcome_label}</p>
            {savedRecord.is_dq && savedRecord.dq_reasons?.length > 0 && (
              <p className="text-sm text-slate-600">Reasons: {savedRecord.dq_reasons.join('; ')}</p>
            )}
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <Button className="h-11 gap-2 bg-[#ea7924] hover:bg-[#d66a1f]" onClick={reset}><RotateCcw className="w-4 h-4" /> New scorecard</Button>
              {hasPageAccess(user, 'DQReasons') && <Link to="/DQReasons"><Button variant="outline" className="h-11 gap-2 w-full"><BarChart3 className="w-4 h-4" /> DQ Reasons report</Button></Link>}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Small helper kept local to avoid exporting more from config.
function lowAreasLabel(stageId, i) {
  return (AREA_LABELS[stageId] || [])[i] || `Question ${i + 1}`;
}