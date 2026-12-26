// Wallets / ledger / topups / withdrawals repository.
// Reads are RLS-scoped to the owner. Money writes are NOT
// done from the browser: Stage B/C/D server code uses the
// service-role client and writes ledger_entries + wallet
// totals in one transaction. The only client write here is
// requesting a withdrawal (RLS requires approved KYC).
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveClient } from "./client";
import { walletFromRow, type Wallet } from "./mappers";
import type { LedgerEntryRow, TopupRow, WalletRow, WithdrawalRow } from "./rows";

export type { Wallet };

export async function getWallet(userId: string, client?: SupabaseClient | null): Promise<Wallet | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("wallets").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data ? walletFromRow(data as WalletRow) : null;
}

export async function listLedgerEntries(
  userId: string,
  opts: { dealId?: string; limit?: number } = {},
  client?: SupabaseClient | null
): Promise<LedgerEntryRow[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  let q = db
    .from("ledger_entries")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 100);
  if (opts.dealId) q = q.eq("deal_id", opts.dealId);
  const { data, error } = await q;
  if (error) throw error;
  return data as LedgerEntryRow[];
}

export async function listTopups(userId: string, client?: SupabaseClient | null): Promise<TopupRow[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  const { data, error } = await db
    .from("topups")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as TopupRow[];
}

export async function listWithdrawals(
  userId: string,
  client?: SupabaseClient | null
): Promise<WithdrawalRow[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  const { data, error } = await db
    .from("withdrawals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as WithdrawalRow[];
}

export interface RequestWithdrawalInput {
  userId: string;
  method: WithdrawalRow["method"];
  amount: number;
  fee?: number; // e.g. flat $1 for crypto
  destination: string;
  cryptoCurrency?: string;
}

/** Insert a withdrawal request (status 'requested'). Balance debit happens server-side on approval. */
export async function requestWithdrawal(
  input: RequestWithdrawalInput,
  client?: SupabaseClient | null
): Promise<WithdrawalRow> {
  const db = resolveClient(client)!;
  const { data, error } = await db
    .from("withdrawals")
    .insert({
      user_id: input.userId,
      method: input.method,
      amount: input.amount,
      fee: input.fee ?? 0,
      destination: input.destination,
      crypto_currency: input.cryptoCurrency ?? null,
      status: "requested",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as WithdrawalRow;
}
