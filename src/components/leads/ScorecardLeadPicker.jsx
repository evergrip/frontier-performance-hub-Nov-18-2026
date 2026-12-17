import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { leadDisplayName } from '@/lib/leadScorecardLinks';
import { hasPermission } from '@/lib/permissions';
import useScorecardLeadSearch from '@/components/leads/useScorecardLeadSearch';

export default function ScorecardLeadPicker({ value, user, onChange, onSelect }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const container = useRef(null);
  useEffect(() => { const timer = setTimeout(() => setSearch(text.trim()), 250); return () => clearTimeout(timer); }, [text]);
  const allowed = hasPermission(user, 'pipeline_leads');
  const query = useScorecardLeadSearch(search, user, open && allowed);
  const pages = query.data?.pages || [];
  const leads = [...new Map(pages.flatMap(page => page.leads).map(lead => [lead.id, lead])).values()];
  const clients = [...new Map(pages.flatMap(page => page.clients).map(client => [client.id, client])).values()];
  const waiting = text.trim() !== search || query.isLoading;
  return <div ref={container} className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="relative">
      <Input id="scorecard-lead-name" value={value} placeholder="e.g. Smith – garage addition" className="mt-1 h-12 pr-10 text-base" autoComplete="off"
        role="combobox" aria-expanded={open} aria-controls="scorecard-lead-options" aria-autocomplete="list"
        onFocus={() => { setText(''); setSearch(''); setOpen(true); }}
        onClick={() => { if (!open) { setText(''); setSearch(''); setOpen(true); } }}
        onChange={e => { onChange(e.target.value); setText(e.target.value); setOpen(true); }}
        onKeyDown={e => { if (e.key === 'Escape') setOpen(false); if (e.key === 'ArrowDown' && open) { e.preventDefault(); container.current?.querySelector('[role=option]')?.focus(); } }} />
      <button type="button" aria-label="Show existing leads" className="absolute inset-y-0 right-0 px-3 text-muted-foreground" onClick={() => { if (open) setOpen(false); else { setText(''); setSearch(''); setOpen(true); container.current?.querySelector('input')?.focus(); } }}><ChevronDown className="h-4 w-4" /></button>
    </div>
    {open && <div id="scorecard-lead-options" className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
      {!allowed && user && <p className="p-3 text-sm text-muted-foreground">You can enter a name manually.</p>}
      {(!user || (allowed && waiting)) && <p className="p-3 text-sm text-muted-foreground">Loading leads…</p>}
      {allowed && !waiting && query.isError && <p role="alert" className="p-3 text-sm text-destructive">Unable to load leads. You can still enter a name manually.</p>}
      {allowed && !waiting && !query.isError && leads.length === 0 && <p className="p-3 text-sm text-muted-foreground">{query.hasNextPage ? 'No matches in these results. Load more to continue searching.' : 'No matching leads found. You can enter a new name.'}</p>}
      {allowed && !waiting && !query.isError && <div role="listbox" aria-label="Existing leads">{leads.map(lead => {
        const name = leadDisplayName(lead, clients);
        return <button role="option" aria-selected="false" type="button" key={lead.id} className="block w-full rounded-sm px-3 py-2 text-left text-sm hover:bg-accent focus:bg-accent focus:outline-none" onClick={() => { onSelect(lead, name); setOpen(false); }}><span className="block font-medium">{name}</span>{lead.title && lead.title !== name && <span className="block text-xs text-muted-foreground">{lead.title}</span>}</button>;
      })}</div>}
      {allowed && !waiting && query.hasNextPage && <Button type="button" variant="ghost" size="sm" className="w-full" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button>}
    </div>}
  </div>;
}