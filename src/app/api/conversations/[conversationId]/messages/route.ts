/**
 * What this file does: Posts an outbound agent or bot reply into the selected conversation.
 * What calls it: src/hooks/useConversationActions.ts.
 * What it calls: withAuth.ts, conversationSchemas.ts, and conversationService.ts.
 * Junior pitfall: Letting the client choose the author role would allow a normal agent to spoof bot output or system messages.
 */
import { conversationService } from "@/services/conversationService";
import { parseJsonBody } from "@/lib/http/request";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { conversationIdParamsSchema, postReplySchema } from "@/lib/validation/conversationSchemas";

export const POST = withAuth(async (request, context, session) => {
  const params = conversationIdParamsSchema.parse(await context.params);
  const body = await parseJsonBody(request, postReplySchema);
  const result = await conversationService.postReply(session, {
    conversationId: params.conversationId,
    ...body,
  });

  return ok(result, 201);
});
