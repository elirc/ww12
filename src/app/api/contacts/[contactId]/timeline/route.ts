/**
 * What this file does: Returns the cross-conversation timeline for a single contact.
 * What calls it: src/hooks/useContactTimeline.ts.
 * What it calls: withAuth.ts, contactSchemas.ts, and contactService.ts.
 * Junior pitfall: A contact timeline must stay scoped to both contact id and organization id or it becomes a cross-tenant data leak vector.
 */
import { contactService } from "@/services/contactService";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { contactIdParamsSchema } from "@/lib/validation/contactSchemas";

export const GET = withAuth(async (_request, context, session) => {
  const params = contactIdParamsSchema.parse(await context.params);
  const timeline = await contactService.getTimeline(session, params.contactId);

  return ok(timeline);
});
