"use client";

// Admin blog manager: list every post (published + drafts), create and
// edit posts with a plain-text body editor. In the editor, a line
// starting with "## " begins a new section heading and blank lines
// separate paragraphs; the text is converted to BlogSection[] on save
// and back again when editing.

import Link from "next/link";
import { useEffect, useState } from "react";
import type { BlogPost, BlogPostInput, BlogSection } from "@/lib/types";

interface AdminBlogPanelProps {
  posts: BlogPost[];
  onCreate: (data: BlogPostInput) => void;
  onUpdate: (id: string, patch: Partial<BlogPost>) => void;
  onDelete: (id: string) => void;
  /** Increment to open the "new post" editor from outside (overview quick action). */
  newPostSignal: number;
}

const CATEGORIES = ["Guides", "Reviews", "How to", "Comparison", "Analytics", "News", "Tips", "Other"];

function sectionsToText(sections: BlogSection[]): string {
  return sections
    .map((s) => {
      const heading = s.heading.trim() ? `## ${s.heading.trim()}\n\n` : "";
      return heading + s.paragraphs.map((p) => p.trim()).filter(Boolean).join("\n\n");
    })
    .filter((chunk) => chunk.trim().length > 0)
    .join("\n\n");
}

function textToSections(text: string): BlogSection[] {
  const sections: BlogSection[] = [];
  let current: BlogSection = { heading: "Introduction", paragraphs: [] };
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    const p = paragraphLines.join(" ").trim();
    if (p) current.paragraphs.push(p);
    paragraphLines = [];
  };
  const flushSection = () => {
    flushParagraph();
    if (current.paragraphs.length > 0 || sections.length === 0) sections.push(current);
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith("## ")) {
      flushSection();
      current = { heading: line.slice(3).trim() || "Section", paragraphs: [] };
    } else if (line === "") {
      flushParagraph();
    } else {
      paragraphLines.push(line);
    }
  }
  flushSection();

  // Drop a leading empty "Introduction" if real sections follow.
  const cleaned = sections.filter((s) => s.paragraphs.length > 0);
  return cleaned.length > 0 ? cleaned : [{ heading: "Introduction", paragraphs: [] }];
}

function readMinutesFor(sections: BlogSection[]): number {
  const words = sections.reduce((n, s) => n + s.paragraphs.join(" ").split(/\s+/).filter(Boolean).length, 0);
  return Math.max(1, Math.round(words / 200));
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function AdminBlogPanel({ posts, onCreate, onUpdate, onDelete, newPostSignal }: AdminBlogPanelProps) {
  // null = list view, "new" = creating, BlogPost = editing that post.
  const [editing, setEditing] = useState<BlogPost | "new" | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Guides");
  const [excerpt, setExcerpt] = useState("");
  const [author, setAuthor] = useState("ChaneelSwap Team");
  const [date, setDate] = useState("");
  const [tldr, setTldr] = useState("");
  const [body, setBody] = useState("");
  const [topics, setTopics] = useState("");
  const [published, setPublished] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function openNew() {
    setTitle("");
    setCategory("Guides");
    setExcerpt("");
    setAuthor("ChaneelSwap Team");
    setDate(new Date().toISOString().slice(0, 10));
    setTldr("");
    setBody("");
    setTopics("");
    setPublished(true);
    setError(null);
    setEditing("new");
  }

  function openEdit(post: BlogPost) {
    setTitle(post.title);
    setCategory(post.category);
    setExcerpt(post.excerpt);
    setAuthor(post.author);
    setDate(post.date);
    setTldr(post.tldr);
    setBody(sectionsToText(post.sections));
    setTopics(post.topics.join(", "));
    setPublished(post.published);
    setError(null);
    setEditing(post);
  }

  // Overview "Write blog post" quick action.
  useEffect(() => {
    if (newPostSignal > 0) openNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newPostSignal]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) return setError("Please enter a post title.");
    const sections = textToSections(body);
    if (sections.every((s) => s.paragraphs.length === 0))
      return setError("Please write the post body — at least one paragraph.");

    const topicList = topics
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const base: BlogPostInput = {
      title: title.trim(),
      category: category.trim() || "Other",
      excerpt: excerpt.trim(),
      author: author.trim() || "ChaneelSwap Team",
      tldr: tldr.trim(),
      sections,
      published,
      topics: topicList,
      ...(date ? { date } : {}),
    };

    if (editing === "new") {
      onCreate(base);
    } else if (editing) {
      onUpdate(editing.id, { ...base, readMinutes: readMinutesFor(sections) });
    }
    setEditing(null);
  }

  function confirmDelete(post: BlogPost) {
    if (window.confirm(`Delete "${post.title}"? This permanently removes the post.`)) {
      onDelete(post.id);
      if (editing && editing !== "new" && editing.id === post.id) setEditing(null);
    }
  }

  const sorted = [...posts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const publishedCount = posts.filter((p) => p.published).length;

  if (editing !== null) {
    const isNew = editing === "new";
    return (
      <div className="card mt-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">{isNew ? "Write a new blog post" : "Edit blog post"}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {isNew
                ? "Published posts appear on the public blog immediately. Drafts stay hidden until you publish them."
                : "Changes go live as soon as you save."}
            </p>
          </div>
          {!isNew && editing.published && (
            <Link href={`/blog/${editing.slug}`} className="btn-secondary !px-3 !py-1.5 !text-xs" target="_blank">
              View live post ↗
            </Link>
          )}
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <div>
            <label className="label" htmlFor="blog-title">Title *</label>
            <input
              id="blog-title"
              className="input"
              type="text"
              placeholder="e.g. How to price a monetized gaming channel"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="blog-category">Category</label>
              <input
                id="blog-category"
                className="input"
                type="text"
                list="blog-categories"
                placeholder="Pick or type your own"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <datalist id="blog-categories">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="blog-author">Author</label>
              <input
                id="blog-author"
                className="input"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="blog-date">Date</label>
              <input id="blog-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="blog-excerpt">Excerpt</label>
            <textarea
              id="blog-excerpt"
              className="input min-h-[70px]"
              placeholder="One or two sentences shown on the blog listing and in search results."
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="blog-tldr">TL;DR</label>
            <textarea
              id="blog-tldr"
              className="input min-h-[70px]"
              placeholder="The short version — the key takeaway in a sentence or two."
              value={tldr}
              onChange={(e) => setTldr(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="blog-body">Body *</label>
            <textarea
              id="blog-body"
              className="input min-h-[280px] font-mono !text-[13px] leading-6"
              placeholder={"Write the post here.\n\n## First section heading\n\nA paragraph of text.\n\nAnother paragraph — blank lines separate paragraphs.\n\n## Next section\n\nMore text…"}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              Formatting: a line starting with <code className="rounded bg-slate-100 px-1 font-mono">## </code> becomes a
              section heading; blank lines separate paragraphs. Text before the first heading becomes the introduction.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="blog-topics">Topics (comma-separated)</label>
              <input
                id="blog-topics"
                className="input"
                type="text"
                placeholder="e.g. pricing, monetization, gaming"
                value={topics}
                onChange={(e) => setTopics(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">Published</div>
                <div className="text-xs text-slate-500">
                  {published ? "Visible on the public blog" : "Draft — hidden from visitors"}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={published}
                data-on={published}
                onClick={() => setPublished((v) => !v)}
                className="toggle shrink-0"
                aria-label="Published"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary !px-8 !py-3">
              {isNew ? (published ? "Publish post" : "Save draft") : "Save changes"}
            </button>
            <button type="button" className="btn-secondary !px-6 !py-3" onClick={() => setEditing(null)}>
              Cancel
            </button>
            {!isNew && (
              <button type="button" className="btn-danger !px-6 !py-3" onClick={() => confirmDelete(editing)}>
                Delete post
              </button>
            )}
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {posts.length === 0
            ? "No blog posts yet — write your first one."
            : `${posts.length} post${posts.length === 1 ? "" : "s"} · ${publishedCount} published · ${posts.length - publishedCount} draft${posts.length - publishedCount === 1 ? "" : "s"}`}
        </p>
        <button type="button" className="btn-primary" onClick={openNew}>
          + New post
        </button>
      </div>

      {posts.length === 0 ? (
        <div className="card mt-4 p-8 text-center">
          <p className="font-bold text-slate-900">The blog is empty</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Publish guides, reviews and marketplace news to bring buyers and sellers to {`ChaneelSwap`}. Your first
            post takes a minute to write.
          </p>
          <button type="button" className="btn-primary mt-4" onClick={openNew}>
            Write your first post
          </button>
        </div>
      ) : (
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Post</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 align-top">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{p.title}</div>
                    <div className="mt-0.5 line-clamp-2 max-w-md text-xs text-slate-500">{p.excerpt}</div>
                    <div className="mt-1 text-xs text-slate-400">
                      {p.author} · {p.readMinutes} min read
                      {p.topics.length > 0 ? ` · ${p.topics.join(", ")}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.category}</td>
                  <td className="px-4 py-3 text-slate-700">{formatDate(p.date)}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${p.published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                      {p.published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => openEdit(p)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-secondary !px-3 !py-1.5 !text-xs"
                        onClick={() => onUpdate(p.id, { published: !p.published })}
                      >
                        {p.published ? "Unpublish" : "Publish"}
                      </button>
                      {p.published && (
                        <Link href={`/blog/${p.slug}`} className="btn-secondary !px-3 !py-1.5 !text-xs" target="_blank">
                          View ↗
                        </Link>
                      )}
                      <button type="button" className="btn-danger !px-3 !py-1.5 !text-xs" onClick={() => confirmDelete(p)}>
                        Delete
                      </button>
                    </div>
                    {p.published && <div className="mt-1.5 text-xs text-slate-400">/blog/{p.slug}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
