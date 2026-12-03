"use client";

import {
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  FileClock,
  FlaskConical,
  Globe,
  Landmark,
  MessagesSquare,
  Pill,
  SlidersHorizontal,
  Square,
  Stethoscope,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { cn } from "@/lib/utils";

import type { SearchFocus } from "@/lib/research/types";
import { SOURCE_GROUP_IDS, type SourceGroup } from "@/lib/research/source-groups";
export type { SearchFocus, SourceGroup };

export const SOURCE_GROUP_OPTIONS: Record<
  SourceGroup,
  {
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  journals: {
    label: "Journals",
    description: "PubMed, Europe PMC & MediSearch",
    icon: BookOpen,
  },
  preprints: {
    label: "Preprints",
    description: "bioRxiv, medRxiv & arXiv — not yet peer-reviewed",
    icon: FileClock,
  },
  "health-sites": {
    label: "Health sites",
    description: "CDC, WHO, NIH, Mayo Clinic & MedlinePlus",
    icon: Landmark,
  },
  "drug-labels": {
    label: "FDA drug labels",
    description: "Official prescribing information",
    icon: Pill,
  },
  community: {
    label: "Reddit",
    description: "Personal experiences, not medical advice",
    icon: MessagesSquare,
  },
};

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
  /** Source groups switched off with the Sources dial. */
  excludedSources: SourceGroup[];
  onExcludedSourcesChange: (excluded: SourceGroup[]) => void;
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
  excludedSources,
  onExcludedSourcesChange,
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
          <div className="flex shrink-0 items-center">
            <FocusPicker
              focus={focus}
              onFocusChange={onFocusChange}
              compact
              openUpward
            />
            <SourcePicker
              excluded={excludedSources}
              onChange={onExcludedSourcesChange}
              compact
              openUpward
            />
          </div>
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
            <div className="flex min-w-0 items-center gap-1">
              <FocusPicker focus={focus} onFocusChange={onFocusChange} />
              <SourcePicker
                excluded={excludedSources}
                onChange={onExcludedSourcesChange}
              />
            </div>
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
  const { open, setOpen, ref } = usePopover();
  const current =
    SEARCH_FOCUS_OPTIONS.find((o) => o.id === focus) ?? SEARCH_FOCUS_OPTIONS[0];
  const CurrentIcon = current.icon;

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

/** Open state for a small popover that closes on outside tap or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, ref };
}

/** The "Sources" dial: switch whole kinds of sources on or off. */
function SourcePicker({
  excluded,
  onChange,
  compact = false,
  openUpward = false,
}: {
  excluded: SourceGroup[];
  onChange: (excluded: SourceGroup[]) => void;
  compact?: boolean;
  openUpward?: boolean;
}) {
  const { open, setOpen, ref } = usePopover();
  const onCount = SOURCE_GROUP_IDS.length - excluded.length;
  const filtered = excluded.length > 0;

  const toggle = (id: SourceGroup) => {
    const isOn = !excluded.includes(id);
    if (isOn && onCount === 1) return; // keep at least one source on
    onChange(
      isOn
        ? SOURCE_GROUP_IDS.filter((g) => g === id || excluded.includes(g))
        : excluded.filter((g) => g !== id)
    );
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Choose which sources to use"
        aria-expanded={open}
        className={cn(
          "relative flex items-center gap-1.5 rounded-full text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
          compact ? "h-10 w-10 justify-center md:h-9 md:w-9" : "h-9 px-3 md:h-8",
          filtered && "text-primary"
        )}
      >
        <SlidersHorizontal className="h-4 w-4" />
        {!compact && (
          <>
            <span>Sources</span>
            {filtered && (
              <span className="rounded-full bg-accent px-1.5 text-[11px] font-medium tabular-nums text-accent-foreground">
                {onCount}/{SOURCE_GROUP_IDS.length}
              </span>
            )}
          </>
        )}
        {compact && filtered && (
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary md:right-1.5 md:top-1.5" />
        )}
      </button>

      {open && (
        <div
          className={cn(
            "absolute z-30 w-[min(19rem,calc(100vw-2.5rem))] rounded-xl border bg-popover p-1.5 shadow-xl shadow-black/10 animate-in fade-in-0 zoom-in-95",
            compact ? "-left-10" : "left-0",
            openUpward ? "bottom-full mb-2" : "top-full mt-2"
          )}
        >
          <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Sources
            </p>
            {filtered && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs font-medium text-primary hover:underline"
              >
                Use all
              </button>
            )}
          </div>
          {SOURCE_GROUP_IDS.map((id) => {
            const option = SOURCE_GROUP_OPTIONS[id];
            const Icon = option.icon;
            const on = !excluded.includes(id);
            const locked = on && onCount === 1;
            return (
              <button
                key={id}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(id)}
                title={locked ? "Keep at least one source on" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-secondary md:py-2",
                  locked && "cursor-not-allowed"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    on ? "text-primary" : "text-muted-foreground/60"
                  )}
                />
                <span className={cn("min-w-0 flex-1", !on && "opacity-55")}>
                  <span className="block text-sm font-medium">{option.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                    on ? "bg-primary" : "bg-input",
                    locked && "opacity-60"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 h-4 w-4 rounded-full bg-background shadow-sm transition-transform",
                      on ? "translate-x-[18px]" : "translate-x-0.5"
                    )}
                  />
                </span>
              </button>
            );
          })}
          <p className="px-2.5 pb-1.5 pt-1 text-[11px] leading-snug text-muted-foreground">
            Applies to every search until you change it.
          </p>
        </div>
      )}
    </div>
  );
}
