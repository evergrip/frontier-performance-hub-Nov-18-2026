import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export default function ContactLeadDialog({ lead, salespeople, loading, loadError, onRetry, pending, error, onClose, onConfirm }) {
  const [assignee, setAssignee] = useState(lead.assigned_to || '');
  const validAssignee = salespeople.some(person => person.id === assignee);

  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move to Contacted Leads</DialogTitle>
          <DialogDescription>Confirm who will own {lead.title || 'this lead'} before moving it.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          if (validAssignee && !loading && !loadError && !pending) onConfirm(assignee);
        }}>
          <div className="space-y-1">
            <Label htmlFor="contact-lead-salesperson">Salesperson</Label>
            <select id="contact-lead-salesperson" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={validAssignee ? assignee : ''} onChange={event => setAssignee(event.target.value)} disabled={pending || loading || loadError || !salespeople.length} required>
              <option value="">Select a salesperson</option>
              {salespeople.map(person => <option key={person.id} value={person.id}>{person.full_name}</option>)}
            </select>
          </div>
          {loading && <p role="status" className="text-sm">Loading salespeople…</p>}
          {loadError && <div role="alert" className="flex items-center gap-2 text-sm text-destructive">Could not load salespeople. <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry</Button></div>}
          {!loading && !loadError && !salespeople.length && <p className="text-sm">No salespeople are available to assign.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!validAssignee || loading || loadError || pending}>{pending ? 'Moving…' : 'Move to Contacted Leads'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}