// Blog repository. Published posts are public (RLS); drafts
// are admin-only. Read time is computed from section text,
// mirroring the demo store.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BlogPost, BlogPostInput } from "../types";
import { resolveClient } from "./client";
import { blogPostFromRow } from "./mappers";
import type { BlogPostRow } from "./rows";
import { slugify } from "./services";

export async function listBlogPosts(
  opts: { publishedOnly?: boolean; limit?: number } = {},
  client?: SupabaseClient | null
): Promise<BlogPost[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  let q = db.from("blog_posts").select("*").order("date", { ascending: false }).limit(opts.limit ?? 100);
  if (opts.publishedOnly ?? true) q = q.eq("published", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data as BlogPostRow[]).map(blogPostFromRow);
}

export async function getBlogPostBySlug(
  slug: string,
  client?: SupabaseClient | null
): Promise<BlogPost | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("blog_posts").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? blogPostFromRow(data as BlogPostRow) : null;
}

function readMinutes(sections: BlogPostInput["sections"]): number {
  const words = sections.reduce(
    (sum, s) => sum + s.paragraphs.join(" ").split(/\s+/).filter(Boolean).length,
    0
  );
  return Math.max(1, Math.round(words / 200));
}

export async function createBlogPost(
  input: BlogPostInput,
  client?: SupabaseClient | null
): Promise<BlogPost> {
  const db = resolveClient(client)!;
  const base = slugify(input.title);
  for (let attempt = 0; attempt < 20; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data, error } = await db
      .from("blog_posts")
      .insert({
        slug,
        title: input.title,
        category: input.category,
        topics: input.topics ?? [],
        excerpt: input.excerpt,
        author: input.author,
        tldr: input.tldr,
        sections: input.sections,
        published: input.published,
        read_minutes: readMinutes(input.sections),
        ...(input.date ? { date: input.date } : {}),
      })
      .select("*")
      .single();
    if (!error) return blogPostFromRow(data as BlogPostRow);
    if (error.code !== "23505") throw error;
  }
  throw new Error("Could not allocate a unique blog slug.");
}

export async function updateBlogPost(
  id: string,
  patch: Partial<BlogPost>,
  client?: SupabaseClient | null
): Promise<BlogPost> {
  const db = resolveClient(client)!;
  const row: Record<string, unknown> = {};
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.topics !== undefined) row.topics = patch.topics;
  if (patch.excerpt !== undefined) row.excerpt = patch.excerpt;
  if (patch.author !== undefined) row.author = patch.author;
  if (patch.date !== undefined) row.date = patch.date;
  if (patch.tldr !== undefined) row.tldr = patch.tldr;
  if (patch.sections !== undefined) {
    row.sections = patch.sections;
    row.read_minutes = readMinutes(patch.sections);
  }
  if (patch.published !== undefined) row.published = patch.published;
  const { data, error } = await db.from("blog_posts").update(row).eq("id", id).select("*").single();
  if (error) throw error;
  return blogPostFromRow(data as BlogPostRow);
}

export async function deleteBlogPost(id: string, client?: SupabaseClient | null): Promise<void> {
  const db = resolveClient(client)!;
  const { error } = await db.from("blog_posts").delete().eq("id", id);
  if (error) throw error;
}
