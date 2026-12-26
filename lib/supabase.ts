// Back-compat shim. The client now lives in lib/db/client.ts;
// this module keeps the original exports working.
// Demo mode (env vars missing): supabase is null and the app
// runs on the localStorage store (lib/store.tsx).
import { getBrowserClient, isSupabaseConfigured as configured } from "./db/client";

export { getBrowserClient, getServiceClient, DbNotConfiguredError } from "./db/client";

/** Boolean form kept for existing imports; prefer isSupabaseConfigured() from lib/db. */
export const isSupabaseConfigured: boolean = configured();

export const supabase = getBrowserClient();
