import React, { useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ClipboardCheck, Download } from 'lucide-react';
import { STAGES, MAX_TOTAL } from '@/lib/leadScorecardConfig';

function BarList({ title, rows, total, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-sm font-semibold text-slate-700 mb-3">{title}</p>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-400">{empty || 'No DQs in this range'}</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.label}>
                <div className="flex justify-between text-sm gap-2">
                  <span className="text-slate-700 truncate">{r.label}</span>
                  <span className="font-semibold text-slate-900 shrink-0">
                    {r.count}{total ? <span className="text-slate-400 font-normal"> · {Math.round((r.count / total) * 100)}%</span> : null}
                  </span>
                </div>
                <div className="h-2 mt-1 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-[#ea7924]" style={{ width: `${(r.count / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const countBy = (items, keyFn) => {
  const map = new Map();
  for (const it of items) {
    const keys = keyFn(it);
    for (const k of Array.isArray(keys) ? keys : [keys]) {
      const label = k || 'Unknown';
      map.set(label, (map.get(label) || 0) + 1);
    }
  }
  return [...map.entries()].map(([label, count]) => ({ label, count }));
};

const monthLabel = (ym) => {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleString('en-CA', { month: 'short', year: 'numeric' });
};

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function DQReasons() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [stage, setStage] = useState('all');
  const [salesperson, setSalesperson] = useState('all');
  const [includeTests, setIncludeTests] = useState(false);

  const { data: all = [], isLoading } = useQuery({
    queryKey: ['leadScorecards', 'all'],
    queryFn: () => base44.entities.LeadScorecard.list('-created_date', 5000),
  });

  const dateOf = (r) => r.scorecard_date || (r.created_date || '').slice(0, 10);

  const inRange = useMemo(() => all.filter((r) => {
    if (!includeTests && r.is_test) return false;
    const d = dateOf(r);
    if (from && d < from) return false;
    if (to && d > to) return false;
    if (stage !== 'all' && r.stage !== stage) return false;
    if (salesperson !== 'all' && (r.salesperson_name || r.salesperson_email) !== salesperson) return false;
    return true;
  }), [all, from, to, stage, salesperson, includeTests]);

  const dqs = useMemo(() => inRange.filter((r) => r.is_dq), [inRange]);
  const salespeople = useMemo(
    () => [...new Set(all.map((r) => r.salesperson_name || r.salesperson_email).filter(Boolean))].sort(),
    [all]
  );

  const byReason = useMemo(() => {
    const rows = countBy(dqs, (r) => {
      const rs = [...(r.dq_reasons || [])];
      if (!rs.length && r.dq_reason_note) rs.push('Note only (no reason selected)');
      if (!rs.length) rs.push('No reason recorded');
      return rs;
    });
    return rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [dqs]);

  const byStage = useMemo(() => STAGES.map((s) => ({
    label: s.shortName,
    count: dqs.filter((r) => r.stage === s.id).length,
  })), [dqs]);

  const bySalesperson = useMemo(
    () => countBy(dqs, (r) => r.salesperson_name || r.salesperson_email).sort((a, b) => b.count - a.count),
    [dqs]
  );

  const byMonth = useMemo(() => {
    const rows = countBy(dqs, (r) => dateOf(r).slice(0, 7));
    return rows.sort((a, b) => a.label.localeCompare(b.label)).map((r) => ({ ...r, label: monthLabel(r.label) }));
  }, [dqs]);

  const hardStopDqs = dqs.filter((r) => r.hard_stop_triggered && !r.manager_override).length;
  const overridden = inRange.filter((r) => r.manager_override).length;

  const exportCsv = () => {
    const header = ['Date', 'Lead', 'Buildertrend ref', 'Stage', 'Salesperson', 'Total /16', 'Outcome', 'Hard stops', 'DQ reasons', 'DQ note', 'Manager override', 'Override note'];
    const lines = [header.map(csvCell).join(',')];
    for (const r of dqs) {
      lines.push([dateOf(r), r.lead_name, r.buildertrend_lead_ref, r.stage_label, r.salesperson_name, r.total_score, r.outcome_label,
        (r.hard_stops || []).join('; '), (r.dq_reasons || []).join('; '), r.dq_reason_note, r.manager_override ? 'Yes' : 'No', r.manager_override_note].map(csvCell).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'dq-reasons.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-1">DQ Reasons</h1>
          <p className="text-base text-slate-500">Why leads were disqualified on the Lead Scorecard</p>
        </div>
        <Link to="/LeadScorecard">
          <Button className="bg-[#ea7924] hover:bg-[#d66a1f] gap-2"><ClipboardCheck className="w-4 h-4" /> New scorecard</Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="text-xs font-medium text-slate-600">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Stage</label>
            <Select value={stage} onValueChange={setStage}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stages</SelectItem>
                {STAGES.map((s) => <SelectItem key={s.id} value={s.id}>{s.shortName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Salesperson</label>
            <Select value={salesperson} onValueChange={setSalesperson}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All salespeople</SelectItem>
                {salespeople.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 lg:col-span-1 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => { setFrom(''); setTo(''); setStage('all'); setSalesperson('all'); }}>Clear</Button>
            <Button variant="outline" size="icon" title="Export DQs to CSV" onClick={exportCsv}><Download className="w-4 h-4" /></Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><div className="text-2xl font-bold text-slate-900">{inRange.length}</div><div className="text-sm text-slate-500">Scorecards</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-2xl font-bold text-red-600">{dqs.length}</div><div className="text-sm text-slate-500">Disqualified</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-2xl font-bold text-slate-900">{inRange.length ? Math.round((dqs.length / inRange.length) * 100) : 0}%</div><div className="text-sm text-slate-500">DQ rate</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-2xl font-bold text-slate-900">{hardStopDqs}<span className="text-sm text-slate-400 font-normal"> · {overridden} overridden</span></div><div className="text-sm text-slate-500">DQs from hard stops</div></CardContent></Card>
      </div>

      {isLoading ? (
        <p className="text-slate-500">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <BarList title="DQs by reason (a DQ can have more than one reason)" rows={byReason} total={dqs.length} />
          <BarList title="DQs by stage" rows={byStage} total={dqs.length} />
          <BarList title="DQs by salesperson" rows={bySalesperson} total={dqs.length} />
          <BarList title="DQs by month" rows={byMonth} total={dqs.length} />
        </div>
      )}

      {/* Recent DQs */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <div className="p-4 pb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700">Recent DQs</p>
            <label className="text-xs text-slate-500 flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={includeTests} onChange={(e) => setIncludeTests(e.target.checked)} /> Include test records
            </label>
          </div>
          {dqs.length === 0 ? (
            <p className="p-6 text-center text-slate-500">No disqualified leads in this range</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="text-left px-4 py-2">Date</th>
                  <th className="text-left px-4 py-2">Lead</th>
                  <th className="text-left px-4 py-2">Stage</th>
                  <th className="text-left px-4 py-2">Salesperson</th>
                  <th className="text-left px-4 py-2">Score</th>
                  <th className="text-left px-4 py-2">Reasons</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...dqs].sort((a, b) => dateOf(b).localeCompare(dateOf(a))).slice(0, 50).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2 whitespace-nowrap text-slate-600">{dateOf(r)}</td>
                    <td className="px-4 py-2 font-medium text-slate-900">{r.lead_name}{r.buildertrend_lead_ref ? <span className="block text-xs text-slate-400">BT: {r.buildertrend_lead_ref}</span> : null}</td>
                    <td className="px-4 py-2 text-slate-600 whitespace-nowrap">{r.stage_label}</td>
                    <td className="px-4 py-2 text-slate-600">{r.salesperson_name}</td>
                    <td className="px-4 py-2 text-slate-900 whitespace-nowrap">{r.total_score}/{MAX_TOTAL}</td>
                    <td className="px-4 py-2 text-slate-700">
                      {(r.dq_reasons || []).join('; ') || '—'}
                      {r.dq_reason_note ? <span className="block text-xs text-slate-500 italic">{r.dq_reason_note}</span> : null}
                      {r.hard_stop_triggered ? <span className="block text-xs text-red-600">Hard stop</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
