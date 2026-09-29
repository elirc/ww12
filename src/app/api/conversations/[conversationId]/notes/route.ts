/**
 * What this file does: Adds an internal note to a conversation.
 * What calls it: src/hooks/useConversationActions.ts.
 * What it calls: withAuth.ts, conversationSchemas.ts, and conversationService.ts.
 * Junior pitfall: Internal notes are not customer-visible, so if this route ever leaked externally it would be a serious trust breach.
 */
import { conversationService } from "@/services/conversationService";
import { parseJsonBody } from "@/lib/http/request";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { conversationIdParamsSchema, postNoteSchema } from "@/lib/validation/conversationSchemas";

export const POST = withAuth(async (request, context, session) => {
  const params = conversationIdParamsSchema.parse(await context.params);
  const body = await parseJsonBody(request, postNoteSchema);
  const result = await conversationService.addNote(session, {
    conversationId: params.conversationId,
    ...body,
  });

  return ok(result, 201);
});
