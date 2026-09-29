/**
 * What this file does: Normalizes API success and error responses so route handlers stay thin.
 * What calls it: API routes and the withAuth middleware wrapper.
 * What it calls: NextResponse plus the AppError helpers.
 * Junior pitfall: Letting every route hand-roll JSON shapes leads to inconsistent clients and makes React Query error handling brittle.
 */
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/http/errors";

export function ok<T>(payload: T, status = 200) {
  return NextResponse.json(payload, { status });
}

export function handleRouteError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: error.flatten(),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
        },
      },
      { status: error.status },
    );
  }

  // ⚠️ SENIOR NOTE: Never leak raw stack traces here. A surprising runtime error can still contain tenant ids, SQL text, or auth hints.
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Something unexpected happened.",
      },
    },
    { status: 500 },
  );
}
