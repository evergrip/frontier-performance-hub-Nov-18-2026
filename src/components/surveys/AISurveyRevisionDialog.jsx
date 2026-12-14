import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Sparkles } from 'lucide-react';
import SurveyRevisionReview from '@/components/surveys/SurveyRevisionReview';
import { buildRevision, revisionPrompt, revisionSchema } from '@/components/surveys/surveyRevision';

export default function AISurveyRevisionDialog({ draft, onClose, onApply }) {
  const [feedback, setFeedback] = useState('');
  const [revision, setRevision] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const generate = async () => {
    if (!feedback.trim()) return;
    setLoading(true); setError(''); setRevision(null);
    try {
      const result = await base44.integrations.Core.InvokeLLM({ prompt: revisionPrompt(draft, feedback.trim()), response_json_schema: revisionSchema });
      setRevision(buildRevision(draft, result));
    } catch (err) { setError(err?.message || 'Could not generate a revision. Please try again.'); }
    finally { setLoading(false); }
  };
  return <Dialog open onOpenChange={open => { if (!open && !loading) onClose(); }}>
    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><Sparkles className="w-5 h-5 text-primary" /> Revise survey with AI</DialogTitle>
        <DialogDescription>Describe changes to the current draft, including unsaved edits. Review suggestions before applying them.</DialogDescription></DialogHeader>
      <div className="space-y-3"><Label htmlFor="revision-feedback">Your feedback</Label>
        <Textarea id="revision-feedback" value={feedback} onChange={e => { setFeedback(e.target.value); setRevision(null); }} disabled={loading} rows={4} placeholder="For example: make the questions more conversational and add a section about project timelines." />
        <p className="text-xs text-muted-foreground">Changes stay in the editor until you save. Saving changes to an active survey affects its live form; existing responses are not edited.</p>
        <Button variant="outline" onClick={generate} disabled={!feedback.trim() || loading}>
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</> : <><Sparkles className="w-4 h-4" /> Generate suggestions</>}
        </Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {revision && <SurveyRevisionReview revision={revision} />}
      </div>
      <DialogFooter><Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
        <Button onClick={() => { onApply(revision.draft); onClose(); }} disabled={loading || !revision?.review.length}>Apply to draft</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}