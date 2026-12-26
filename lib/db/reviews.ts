// Reviews repository. Published reviews are public (RLS).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Review, ReviewStatus, ReviewTargetType } from "../types";
import { resolveClient } from "./client";
import { reviewFromRow } from "./mappers";
import type { ReviewRow } from "./rows";

export async function listReviewsFor(
  targetType: ReviewTargetType,
  targetId: string,
  client?: SupabaseClient | null
): Promise<Review[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  const { data, error } = await db
    .from("reviews")
    .select("*")
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .eq("status", "published")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ReviewRow[]).map(reviewFromRow);
}

export interface AddReviewInput {
  targetType: ReviewTargetType;
  targetId: string;
  authorId: string;
  authorName: string;
  rating: number;
  title: string;
  text: string;
  tags?: string[];
  dealId?: string;
}

export async function addReview(input: AddReviewInput, client?: SupabaseClient | null): Promise<Review> {
  const db = resolveClient(client)!;
  const { data, error } = await db
    .from("reviews")
    .insert({
      target_type: input.targetType,
      target_id: input.targetId,
      author_id: input.authorId,
      author_name: input.authorName,
      rating: input.rating,
      title: input.title,
      text: input.text,
      tags: input.tags ?? [],
      deal_id: input.dealId ?? null,
      status: "published",
      sample: false,
    })
    .select("*")
    .single();
  if (error) throw error;
  return reviewFromRow(data as ReviewRow);
}

/** Admin moderation. */
export async function moderateReview(
  id: string,
  status: ReviewStatus,
  client?: SupabaseClient | null
): Promise<Review> {
  const db = resolveClient(client)!;
  const { data, error } = await db.from("reviews").update({ status }).eq("id", id).select("*").single();
  if (error) throw error;
  return reviewFromRow(data as ReviewRow);
}
