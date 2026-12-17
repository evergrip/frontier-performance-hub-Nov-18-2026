import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const PAGE_SIZE = 25;
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default function useScorecardLeadSearch(search, user, enabled) {
  return useInfiniteQuery({
    queryKey: ['scorecardLeadSearch', user?.id, user?.role, search],
    enabled: enabled && !!user,
    initialPageParam: { titleCursor: undefined, clientCursor: undefined },
    queryFn: async ({ pageParam }) => {
      const scope = user.role === 'admin' ? {} : { $or: [{ status: 'imported' }, { assigned_to: user.id }] };
      const term = search.trim();
      const match = term ? { $regex: escapeRegex(term), $options: 'i' } : null;
      const options = cursor => ({ sort: '-created_date', limit: PAGE_SIZE, cursor });
      const titlePromise = pageParam.titleCursor === null ? Promise.resolve(null) :
        base44.entities.Lead.filter({ ...scope, ...(match ? { title: match } : {}) }, options(pageParam.titleCursor));
      let clientIds = pageParam.clientIds;
      let clientCursor = pageParam.clientIds ? pageParam.clientNextCursor : pageParam.clientCursor;
      let clientLeads = null;
      if (match && (clientCursor !== null || clientIds)) {
        if (!clientIds) {
          const clients = await base44.entities.Client.filter({ $or: [{ contact_name: match }, { company_name: match }] }, options(clientCursor));
          clientIds = clients.items.map(client => client.id);
          clientCursor = clients.has_more ? clients.next_cursor : null;
        }
        if (clientIds.length) clientLeads = await base44.entities.Lead.filter({ ...scope, client_id: { $in: clientIds } }, options(pageParam.clientLeadCursor));
      }
      const titleLeads = await titlePromise;
      const leads = [...new Map([...(titleLeads?.items || []), ...(clientLeads?.items || [])].map(lead => [lead.id, lead])).values()];
      const ids = [...new Set(leads.map(lead => lead.client_id).filter(Boolean))];
      const clientPage = ids.length ? await base44.entities.Client.filter({ id: { $in: ids } }, { limit: ids.length }) : { items: [] };
      const nextTitle = titleLeads?.has_more ? titleLeads.next_cursor : null;
      const nextClientLeads = clientLeads?.has_more ? clientLeads.next_cursor : null;
      const next = nextTitle !== null || (match && (nextClientLeads !== null || clientCursor !== null))
        ? { titleCursor: nextTitle, clientCursor, clientNextCursor: clientCursor, clientIds: nextClientLeads !== null ? clientIds : undefined, clientLeadCursor: nextClientLeads ?? undefined }
        : undefined;
      return { leads, clients: clientPage.items, next };
    },
    getNextPageParam: page => page.next,
  });
}