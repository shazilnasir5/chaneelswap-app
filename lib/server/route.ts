// Shared route-handler plumbing: env gate + error mapping.
import { NextResponse } from "next/server";
import { EscrowError } from "./escrow";
import { isEscrowConfigured, jsonError, notConfigured } from "./env";

export function escrowGate(): NextResponse | null {
  return isEscrowConfigured() ? null : notConfigured();
}

export function handleError(e: unknown): NextResponse {
  if (e instanceof EscrowError) return jsonError(e.code, e.status, { message: e.message });
  console.error("[api]", e);
  return jsonError("internal_error", 500);
}
