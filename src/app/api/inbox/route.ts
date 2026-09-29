/**
 * What this file does: Returns inbox summaries filtered by status, channel, or assignee.
 * What calls it: src/hooks/useInbox.ts.
 * What it calls: withAuth.ts, conversationSchemas.ts, and inboxService.ts.
 * Junior pitfall: Skipping the query-schema parse means every route consumer has to guess how filters are normalized.
 */
import { inboxService } from "@/services/inboxService";
import { parseSearchParams } from "@/lib/http/request";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { inboxFiltersSchema } from "@/lib/validation/conversationSchemas";

export const GET = withAuth(async (request, _context, session) => {
  const filters = parseSearchParams(request.url, inboxFiltersSchema);
  const conversations = await inboxService.listInbox(session, filters);

  return ok({ conversations });
});
