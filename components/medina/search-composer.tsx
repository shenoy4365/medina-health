"use client";

import {
  ArrowUp,
  Check,
  ChevronDown,
  FlaskConical,
  Globe,
  Pill,
  Square,
  Stethoscope,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { cn } from "@/lib/utils";

import type { SearchFocus } from "@/lib/research/types";
export type { SearchFocus };

export const SEARCH_FOCUS_OPTIONS: {
  id: SearchFocus;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "all",
    label: "All sources",
    description: "Journals, public health sites & preprints",
    icon: Globe,
  },
  {
    id: "research",
    label: "Research papers",
    description: "PubMed, Europe PMC, MediSearch, bioRxiv & arXiv",
    icon: FlaskConical,
  },
  {
    id: "guidelines",
    label: "Clinical guidelines",
    description: "Cochrane, guidelines, MedlinePlus, CDC & WHO",
    icon: Stethoscope,
  },
  {
    id: "medications",
    label: "Medications",
    description: "FDA drug labels, MedlinePlus & studies",
    icon: Pill,
  },
];

interface SearchComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop?: () => void;
  isGenerating?: boolean;
  variant?: "hero" | "followup";
  placeholder?: string;
  focus: SearchFocus;
  onFocusChange: (focus: SearchFocus) => void;
  autoFocus?: boolean;
  /** Change this number to move the cursor into the box (e.g. after ⌘K). */
  focusToken?: number;
}

export function SearchComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isGenerating = false,
  variant = "hero",
  placeholder,
  focus,
  onFocusChange,
  autoFocus,
  focusToken,
}: SearchComposerProps) {
  const isHero = variant === "hero";
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (focusToken) textareaRef.current?.focus();
  }, [focusToken]);
  const canSubmit = value.trim().length > 0;

  const submit = () => {
    if (isGenerating) {
      onStop?.();
      return;
    }
    if (!canSubmit) return;
    onSubmit(value.trim());
  };

  return (
    <div
      className={cn(
        "group w-full border bg-card transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:shadow-[0_0_0_4px_hsl(var(--primary)/0.08)]",
        isHero
          ? "rounded-2xl p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)]"
          : "rounded-[1.6rem] p-2 pl-2 shadow-lg shadow-black/[0.04]"
      )}
    >
      <div className={cn("flex gap-2", isHero ? "flex-col" : "items-end")}>
        {!isHero && (
          <FocusPicker
            focus={focus}
            onFocusChange={onFocusChange}
            compact
            openUpward
          />
        )}
        <TextareaAutosize
          ref={textareaRef}
          enterKeyHint="search"
          autoFocus={autoFocus}
          className={cn(
            "w-full resize-none bg-transparent text-[15px] leading-relaxed placeholder:text-muted-foreground/80 focus:outline-none",
            isHero ? "px-2 pt-1" : "py-2"
          )}
          placeholder={
            placeholder ??
            (isHero ? "Ask any health question…" : "Ask a follow-up…")
          }
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minRows={isHero ? 2 : 1}
          maxRows={isHero ? 8 : 5}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!isGenerating) submit();
            }
          }}
        />
        <div
          className={cn(
            "flex items-center gap-2",
            isHero ? "justify-between" : "shrink-0"
          )}
        >
          {isHero && (
            <FocusPicker focus={focus} onFocusChange={onFocusChange} />
          )}
          <button
            type="button"
            onClick={submit}
            disabled={!isGenerating && !canSubmit}
            title={isGenerating ? "Stop" : "Search"}
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all md:h-9 md:w-9",
              isGenerating
                ? "bg-foreground text-background hover:opacity-90"
                : canSubmit
                ? "bg-primary text-primary-foreground hover:opacity-90"
                : "bg-secondary text-muted-foreground"
            )}
          >
            {isGenerating ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function FocusPicker({
  focus,
  onFocusChange,
  compact = false,
  openUpward = false,
}: {
  focus: SearchFocus;
  onFocusChange: (focus: SearchFocus) => void;
  compact?: boolean;
  openUpward?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current =
    SEARCH_FOCUS_OPTIONS.find((o) => o.id === focus) ?? SEARCH_FOCUS_OPTIONS[0];
  const CurrentIcon = current.icon;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Choose where to search"
        className={cn(
          "flex items-center gap-1.5 rounded-full text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
          compact ? "h-10 w-10 justify-center md:h-9 md:w-9" : "h-9 px-3 md:h-8",
          focus !== "all" && "text-primary"
        )}
      >
        <CurrentIcon className="h-4 w-4" />
        {!compact && (
          <>
            <span>{current.label}</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "absolute left-0 z-30 w-[min(18rem,calc(100vw-2.5rem))] rounded-xl border bg-popover p-1.5 shadow-xl shadow-black/10 animate-in fade-in-0 zoom-in-95",
            openUpward ? "bottom-full mb-2" : "top-full mt-2"
          )}
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Focus
          </p>
          {SEARCH_FOCUS_OPTIONS.map((option) => {
            const Icon = option.icon;
            const selected = option.id === focus;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onFocusChange(option.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-secondary",
                  selected && "bg-accent"
                )}
              >
                <Icon
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    selected ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <span className="flex-1">
                  <span className="block text-sm font-medium">
                    {option.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </span>
                {selected && <Check className="mt-0.5 h-4 w-4 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
