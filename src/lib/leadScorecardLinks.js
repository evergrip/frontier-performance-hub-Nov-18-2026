// Builds the Lead Scorecard URL, optionally prefilled from a lead in the Performance Hub.
// The Performance Hub has no Buildertrend reference field on Lead, so "bt" is only set by callers that have one.
export function leadScorecardUrl({ leadName, leadId, bt } = {}) {
  const params = new URLSearchParams();
  if (leadName) params.set('lead', leadName);
  if (leadId) params.set('leadId', leadId);
  if (bt) params.set('bt', bt);
  const q = params.toString();
  return '/LeadScorecard' + (q ? '?' + q : '');
}

export function leadDisplayName(lead, clients = []) {
  const client = clients?.find((c) => c.id === lead?.client_id);
  return client?.contact_name || client?.company_name || lead?.title || '';
}
