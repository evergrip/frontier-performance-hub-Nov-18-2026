import React from 'react';

export default function SurveyRevisionReview({ revision }) {
  return <div className="space-y-3">
    <h3 className="font-semibold text-sm">Review suggested changes</h3>
    {revision.note && <p className="text-sm text-muted-foreground">{revision.note}</p>}
    {!revision.review.length && <p className="text-sm text-muted-foreground">No supported changes were suggested. Try more specific feedback.</p>}
    <div className="max-h-72 overflow-y-auto space-y-2">
      {revision.review.map((item, index) => <div key={index} className="rounded-md border p-3 text-sm space-y-1">
        <p className="font-medium break-words">{item.label}</p>
        <p className="break-words whitespace-pre-wrap"><span className="text-muted-foreground">Before: </span>{item.before || '(empty)'}</p>
        <p className="break-words whitespace-pre-wrap"><span className="text-muted-foreground">After: </span>{item.after || '(empty)'}</p>
      </div>)}
    </div>
  </div>;
}