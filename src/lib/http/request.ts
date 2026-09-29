/**
 * What this file does: Parses JSON request bodies and URL search params through explicit Zod schemas.
 * What calls it: Route handlers before they enter the service layer.
 * What it calls: Zod schemas and the AppError helpers.
 * Junior pitfall: Reading request bodies directly inside services mixes transport concerns into business logic and makes tests harder to write.
 */
import { z } from "zod";
import { badRequest } from "@/lib/http/errors";

export async function parseJsonBody<T extends z.ZodTypeAny>(request: Request, schema: T): Promise<z.infer<T>> {
  let parsedBody: unknown;

  try {
    parsedBody = await request.json();
  } catch {
    throw badRequest("Expected a valid JSON body.");
  }

  return schema.parse(parsedBody);
}

export function parseSearchParams<T extends z.ZodTypeAny>(url: string, schema: T): z.infer<T> {
  const searchParams = new URL(url).searchParams;
  const rawEntries = Object.fromEntries(searchParams.entries());

  return schema.parse(rawEntries);
}
