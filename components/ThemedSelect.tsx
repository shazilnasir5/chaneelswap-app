"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CoinIcon, { COIN_CODES } from "./CoinIcon";

type Opt = { value: string; label: string; disabled?: boolean };

function textOf(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement(node)) return textOf((node.props as { children?: React.ReactNode }).children);
  return "";
}

/**
 * Themed dropdown matching the reference site: the panel opens in the
 * site theme (dark/light) instead of the native OS select menu.
 * Drop-in replacement for a native select: same value/onChange/className/id
 * props and <option> children; onChange receives { target: { value } }.
 */
export default function ThemedSelect({
  value,
  onChange,
  className = "",
  id,
  children,
  required,
  disabled,
  ...rest
}: {
  value?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  className?: string;
  id?: string;
  children?: React.ReactNode;
  required?: boolean;
  disabled?: boolean;
  [key: string]: unknown;
}) {
  const options = useMemo<Opt[]>(() => {
    const out: Opt[] = [];
    React.Children.forEach(children, (child) => {
      if (React.isValidElement(child) && child.type === "option") {
        const p = child.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
        out.push({
          value: p.value == null ? textOf(p.children) : String(p.value),
          label: textOf(p.children),
          disabled: p.disabled,
        });
      }
    });
    return out;
  }, [children]);

  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);

  // Panel is portalled to <body> with fixed positioning so it is never
  // clipped by overflow containers (e.g. the homepage Featured chips row).
  useEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.max(r.width, 160);
      setPos({ left: Math.min(r.left, window.innerWidth - width - 8), top: r.bottom + 6, width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);

  const current = options.find((o) => o.value === String(value ?? ""));
  const label = current ? current.label : options[0]?.label ?? "";

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (wrapRef.current && !wrapRef.current.contains(t) && !(listRef.current && listRef.current.contains(t))) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) {
      const el = listRef.current.querySelector<HTMLElement>("[data-selected='true']");
      el?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);

  function pick(o: Opt) {
    if (o.disabled) return;
    onChange?.({ target: { value: o.value } });
    setOpen(false);
  }

  function onTriggerKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlight(Math.max(0, options.findIndex((o) => o.value === String(value ?? ""))));
      } else {
        setHighlight((h) => {
          const next = e.key === "ArrowDown" ? h + 1 : h - 1;
          return Math.min(options.length - 1, Math.max(0, next));
        });
      }
    } else if ((e.key === "Enter" || e.key === " ") && open && highlight >= 0) {
      e.preventDefault();
      pick(options[highlight]);
    }
  }

  const autoWidth = /!w-auto|w-auto/.test(className);

  return (
    <div ref={wrapRef} className={`relative ${autoWidth ? "inline-block" : "w-full"}`}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required || undefined}
        aria-label={(rest["aria-label"] as string) || undefined}
        onClick={() => {
          setOpen((v) => !v);
          setHighlight(Math.max(0, options.findIndex((o) => o.value === String(value ?? ""))));
        }}
        onKeyDown={onTriggerKey}
        className={`${className} flex cursor-pointer items-center justify-between gap-2 text-left`}
        style={open ? { borderColor: "var(--accent)", boxShadow: "0 0 0 3px rgba(41,82,255,0.18)" } : undefined}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{COIN_CODES.includes(label.trim().split(" ")[0]) && <CoinIcon coin={label.trim().split(" ")[0]} />}{label}</span>
        <svg
          className={`h-4 w-4 shrink-0 text-app-accentText transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && pos && createPortal(
        <ul
          ref={listRef}
          role="listbox"
          className="fixed z-[120] max-h-64 overflow-y-auto rounded-xl border border-app-border bg-app-surface2 p-1 shadow-[0_16px_40px_rgba(0,0,0,0.35)]"
          style={{ left: pos.left, top: pos.top, width: pos.width, animation: "themed-select-in 140ms ease-out" }}
        >
          {options.map((o, i) => {
            const selected = o.value === String(value ?? "");
            return (
              <li key={`${o.value}-${i}`} role="option" aria-selected={selected} data-selected={selected}>
                <button
                  type="button"
                  disabled={o.disabled}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => pick(o)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm leading-5 transition-colors ${
                    selected
                      ? "bg-[var(--selected-bg)] font-semibold text-[var(--selected-text)]"
                      : i === highlight
                        ? "bg-app-secondaryBg/60 text-app-text"
                        : "text-app-text"
                  } ${o.disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{COIN_CODES.includes(o.label.trim().split(" ")[0]) && <CoinIcon coin={o.label.trim().split(" ")[0]} />}{o.label}</span>
                  {selected && (
                    <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>,
        document.body
      )}
      <style jsx>{`
        @keyframes themed-select-in {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
