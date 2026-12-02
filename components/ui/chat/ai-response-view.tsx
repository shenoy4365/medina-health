"use client";

import "katex/dist/katex.min.css";
import { AssistantMessage } from "@/lib/chat/schemas";
import Image from "next/image";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hover-card";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../dialog";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { ImageScrapeStatus } from "@/app/api/image/schemas";
import { Status } from "@/app/api/utils/schemas";
import {
  getHostname,
  getSourceKind,
  SOURCE_KIND_META,
} from "@/lib/sources";
import { LogoMark } from "@/components/medina/logo";
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  ImageIcon,
  Info,
  Layers,
  Loader2,
  Plus,
  Search,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Normalizes LaTeX delimiters so remark-math can parse them
const preprocessLatex = (markdown: string): string =>
  markdown
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, p1) => `$${p1}$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, p1) => `$${p1}$`);

interface DisplaySource {
  number: number;
  url: string;
  title: string;
  favicon?: string;
  summary?: string;
  status?: Status;
  error?: string;
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return "";
}

function Favicon({ src, url, size = 16 }: { src?: string; url: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const host = getHostname(url);
  if (!src || failed) {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-semibold uppercase text-muted-foreground"
        style={{ width: size, height: size }}
      >
        {host.charAt(0)}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-full bg-card"
      onError={() => setFailed(true)}
    />
  );
}

function SourceKindBadge({ url, className }: { url: string; className?: string }) {
  const kind = getSourceKind(url);
  if (kind === "web") return null;
  const meta = SOURCE_KIND_META[kind];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-1.5 py-px text-[10px] font-medium ring-1 ring-inset",
        meta.className,
        className
      )}
    >
      {meta.label}
    </span>
  );
}

function SourcePreview({ source }: { source: DisplaySource }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Favicon src={source.favicon} url={source.url} />
        <span className="truncate">{getHostname(source.url)}</span>
        <SourceKindBadge url={source.url} />
      </div>
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm font-semibold leading-snug hover:text-primary"
      >
        {source.title}
      </a>
      {source.summary && (
        <Markdown
          className="prose prose-sm prose-neutral line-clamp-6 max-w-none text-xs text-muted-foreground dark:prose-invert [&_*]:my-1 [&_*]:text-xs [&_*]:text-muted-foreground"
          remarkPlugins={[remarkGfm]}
        >
          {source.summary}
        </Markdown>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Research progress
// ---------------------------------------------------------------------------

type StepState = "pending" | "active" | "done";

function ResearchSteps({
  message,
  sources,
  isGenerating,
}: {
  message: AssistantMessage;
  sources: DisplaySource[];
  isGenerating: boolean;
}) {
  const read = sources.filter((s) => s.status === "success").length;
  const total = sources.length;
  const hasAnswer = Boolean(message.finalAnswer);
  const isComplete = hasAnswer && !isGenerating;
  const [open, setOpen] = useState(!isComplete);

  useEffect(() => {
    if (isComplete) setOpen(false);
  }, [isComplete]);

  const s1: StepState = message.isDoneGeneratingSearchQueries ? "done" : "active";
  const s2: StepState = message.isDonePerformingSearch
    ? "done"
    : s1 === "done"
    ? "active"
    : "pending";
  const s3: StepState = message.isDoneProcessingSearchResults
    ? "done"
    : s2 === "done"
    ? "active"
    : "pending";
  const s4: StepState = isComplete ? "done" : s3 === "done" ? "active" : "pending";

  const steps: { state: StepState; label: string; detail?: ReactNode }[] = [
    {
      state: s1,
      label: s1 === "done" ? "Understood your question" : "Understanding your question",
      detail:
        message.searchQueries && message.searchQueries.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {message.searchQueries.map((q, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground"
              >
                <Search className="h-3 w-3" />
                {q}
              </span>
            ))}
          </div>
        ) : undefined,
    },
    {
      state: s2,
      label:
        s2 === "done"
          ? `Found ${message.searchResults?.web?.results?.length ?? total} sources`
          : "Searching medical sources",
    },
    {
      state: s3,
      label:
        s3 === "done"
          ? `Read ${read} of ${total} sources`
          : total > 0
          ? `Reading sources · ${read}/${total}`
          : "Reading sources",
    },
    {
      state: s4,
      label: s4 === "done" ? "Wrote a cited answer" : "Writing a cited answer",
    },
  ];

  return (
    <div className="rounded-xl border bg-card/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-sm"
      >
        {isComplete ? (
          <Layers className="h-4 w-4 text-primary" />
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
        )}
        <span className="font-medium">
          {isComplete
            ? total === 0
              ? "No sources found"
              : `Reviewed ${read || total} source${(read || total) === 1 ? "" : "s"}`
            : "Researching…"}
        </span>
        {!open && sources.length > 0 && (
          <span className="flex -space-x-1.5">
            {sources.slice(0, 5).map((s) => (
              <span key={s.url} className="rounded-full ring-2 ring-card">
                <Favicon src={s.favicon} url={s.url} size={16} />
              </span>
            ))}
          </span>
        )}
        <ChevronDown
          className={cn(
            "ml-auto h-4 w-4 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && (
        <ol className="flex flex-col gap-3 border-t px-3.5 py-3">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span
                className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
                  step.state === "done" && "bg-primary text-primary-foreground",
                  step.state === "active" && "text-primary",
                  step.state === "pending" && "border border-border"
                )}
              >
                {step.state === "done" && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                {step.state === "active" && <Loader2 className="h-4 w-4 animate-spin" />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <span
                  className={cn(
                    "text-sm",
                    step.state === "pending" ? "text-muted-foreground/60" : "text-foreground/90"
                  )}
                >
                  {step.label}
                </span>
                {step.detail}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Source cards (Perplexity-style row)
// ---------------------------------------------------------------------------

function SourceCard({ source }: { source: DisplaySource }) {
  const card = (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex h-[88px] flex-col justify-between rounded-xl bg-secondary/70 p-3 transition-colors hover:bg-secondary",
        source.status === "in-progress" && "animate-pulse"
      )}
    >
      <span className="line-clamp-2 text-xs font-medium leading-snug">
        {source.title}
      </span>
      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Favicon src={source.favicon} url={source.url} size={14} />
        <span className="truncate">{getHostname(source.url)}</span>
        <span className="ml-auto shrink-0 tabular-nums">{source.number}</span>
      </span>
    </a>
  );

  if (!source.summary) return card;

  return (
    <HoverCard openDelay={250}>
      <HoverCardTrigger asChild>{card}</HoverCardTrigger>
      <HoverCardContent className="w-80 rounded-xl">
        <SourcePreview source={source} />
      </HoverCardContent>
    </HoverCard>
  );
}

function SourceCardsRow({
  sources,
  onViewAll,
}: {
  sources: DisplaySource[];
  onViewAll: () => void;
}) {
  const visible = sources.length > 4 ? sources.slice(0, 3) : sources;
  const rest = sources.slice(visible.length);

  return (
    <section className="flex flex-col gap-2.5">
      <SectionHeading icon={BookOpen}>Sources</SectionHeading>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {visible.map((s) => (
          <SourceCard key={s.url} source={s} />
        ))}
        {rest.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="flex h-[88px] flex-col justify-between rounded-xl bg-secondary/70 p-3 text-left transition-colors hover:bg-secondary"
          >
            <span className="flex -space-x-1">
              {rest.slice(0, 4).map((s) => (
                <span key={s.url} className="rounded-full ring-2 ring-secondary">
                  <Favicon src={s.favicon} url={s.url} size={16} />
                </span>
              ))}
            </span>
            <span className="text-xs text-muted-foreground">
              View {rest.length} more
            </span>
          </button>
        )}
      </div>
    </section>
  );
}

function SourcesList({ sources }: { sources: DisplaySource[] }) {
  if (sources.length === 0) {
    return <EmptyTab icon={BookOpen} text="Sources will appear here once the search finishes." />;
  }
  return (
    <ul className="flex flex-col divide-y">
      {sources.map((s) => (
        <li key={s.url} className="flex gap-3 py-4 first:pt-0">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-medium tabular-nums text-muted-foreground">
            {s.number}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Favicon src={s.favicon} url={s.url} size={14} />
              <span className="truncate">{getHostname(s.url)}</span>
              <SourceKindBadge url={s.url} />
              {s.status === "error" && (
                <span className="inline-flex items-center gap-1 text-destructive">
                  <AlertCircle className="h-3 w-3" /> Couldn&apos;t read
                </span>
              )}
              {s.status === "in-progress" && (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Reading
                </span>
              )}
            </div>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-start gap-1 text-[15px] font-medium leading-snug hover:text-primary"
            >
              {s.title}
              <ExternalLink className="mt-1 h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />
            </a>
            {s.summary && (
              <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                {s.summary.replace(/[#*_`>]/g, "")}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

function ImageResultsView({
  imageResults,
  variant = "grid",
  onViewAll,
}: {
  imageResults: ImageScrapeStatus[];
  variant?: "strip" | "grid";
  onViewAll?: () => void;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const limit = variant === "strip" ? 4 : imageResults.length;
  const shown = imageResults.slice(0, limit);
  const remaining = imageResults.length - shown.length;
  const selected = imageResults[selectedIndex];

  const open = (idx: number) => {
    setSelectedIndex(idx);
    setIsDialogOpen(true);
  };
  const prev = () =>
    setSelectedIndex((p) => (p > 0 ? p - 1 : imageResults.length - 1));
  const next = () =>
    setSelectedIndex((p) => (p < imageResults.length - 1 ? p + 1 : 0));

  return (
    <>
      <div
        className={cn(
          "grid gap-2",
          variant === "strip" ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-3"
        )}
      >
        {shown.map((result, idx) => {
          const isLastWithMore =
            variant === "strip" && idx === shown.length - 1 && remaining > 0;
          return (
            <button
              type="button"
              title={result.source.title}
              key={idx}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-secondary"
              onClick={() => (isLastWithMore && onViewAll ? onViewAll() : open(idx))}
            >
              <Image
                src={result.source.thumbnailUrl || result.source.imgUrl}
                alt={result.source.title}
                fill
                sizes="(max-width: 768px) 50vw, 240px"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {isLastWithMore && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-sm font-medium text-white">
                  +{remaining} more
                </span>
              )}
              {variant === "grid" && result.scrapeStatus === "in-progress" && (
                <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-card/90">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent
          className="max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl p-0 [&>button]:rounded-full [&>button]:border [&>button]:bg-card [&>button]:p-1.5"
          aria-describedby={undefined}
        >
          <div className="relative aspect-video w-full bg-black">
            {selected && (
              <Image
                src={selected.source.imgUrl}
                alt={selected.source.title}
                fill
                sizes="100vw"
                className="object-contain"
                priority
              />
            )}
            <div className="absolute inset-0 flex items-center justify-between p-3">
              <button
                type="button"
                onClick={prev}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-card/90 shadow"
                title="Previous image"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={next}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-card/90 shadow"
                title="Next image"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[35vh] space-y-3 overflow-y-auto p-5">
            <DialogHeader>
              <DialogTitle className="flex items-start gap-2 text-base leading-snug">
                <span className="flex-1">{selected?.source.title}</span>
                <a
                  title="Open source in new tab"
                  href={selected?.source.webUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 text-muted-foreground hover:text-primary"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </DialogTitle>
              {selected?.source.webUrl && (
                <p className="text-xs text-muted-foreground">
                  {getHostname(selected.source.webUrl)}
                </p>
              )}
            </DialogHeader>
            {selected?.source.summary && (
              <Markdown
                className="prose prose-sm prose-neutral max-w-none text-muted-foreground dark:prose-invert"
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
              >
                {selected.source.summary}
              </Markdown>
            )}
            <div className="no-scrollbar flex gap-2 overflow-x-auto pt-1">
              {imageResults.map((result, idx) => (
                <button
                  type="button"
                  title={result.source.title}
                  key={idx}
                  className={cn(
                    "relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 border-transparent",
                    selectedIndex === idx && "border-primary"
                  )}
                  onClick={() => setSelectedIndex(idx)}
                >
                  <Image
                    src={result.source.thumbnailUrl || result.source.imgUrl}
                    alt={result.source.title}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function SectionHeading({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <h3 className="flex items-center gap-2 text-[15px] font-medium">
      <Icon className="h-4 w-4 text-muted-foreground" />
      {children}
    </h3>
  );
}

function EmptyTab({
  icon: Icon,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-10 text-sm text-muted-foreground">
      <Icon className="h-5 w-5" />
      {text}
    </div>
  );
}

function Citation({
  number,
  href,
  source,
}: {
  number: string;
  href?: string;
  source?: DisplaySource;
}) {
  const pill = (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mx-0.5 inline-flex h-[1.15rem] min-w-[1.15rem] -translate-y-px items-center justify-center rounded-full bg-secondary px-1 align-middle text-[10px] font-semibold tabular-nums text-muted-foreground no-underline transition-colors hover:bg-primary hover:text-primary-foreground"
    >
      {number}
    </a>
  );
  if (!source) return pill;
  return (
    <HoverCard openDelay={150}>
      <HoverCardTrigger asChild>{pill}</HoverCardTrigger>
      <HoverCardContent className="w-80 rounded-xl">
        <SourcePreview source={source} />
      </HoverCardContent>
    </HoverCard>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard unavailable
        }
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

type Tab = "answer" | "sources" | "images";

function AnswerTabIcon({ className }: { className?: string }) {
  return <LogoMark className={cn(className, "rounded-[4px]")} />;
}

export function AiResponseView({
  assistantMessage,
  submitFollowUpSearchQueryCallback,
  isGenerating = false,
}: {
  assistantMessage: AssistantMessage;
  submitFollowUpSearchQueryCallback?: (query: string) => void;
  isGenerating?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("answer");

  // Prefer processed results (with summaries/status); fall back to raw search hits.
  const sources: DisplaySource[] = useMemo(() => {
    const processed = assistantMessage.processedSearchResults;
    if (processed && processed.length > 0) {
      return processed.map((r, i) => ({
        number: r.source.sourceNumber ?? i + 1,
        url: r.source.url,
        title: r.source.title,
        favicon: r.source.favicon,
        summary: r.source.summary,
        status: r.scrapeStatus,
        error: r.error,
      }));
    }
    return (assistantMessage.searchResults?.web?.results ?? []).map((r, i) => ({
      number: i + 1,
      url: r.url,
      title: r.title,
      favicon: r.profile?.img,
      summary: r.description,
    }));
  }, [assistantMessage.processedSearchResults, assistantMessage.searchResults]);

  const usableSources = sources.filter((s) => s.status !== "error");
  const images = assistantMessage.processedImageSearchResults ?? [];

  const sourceByUrl = useMemo(() => {
    const map = new Map<string, DisplaySource>();
    for (const s of sources) map.set(s.url, s);
    return map;
  }, [sources]);
  const sourceByNumber = useMemo(() => {
    const map = new Map<number, DisplaySource>();
    for (const s of sources) map.set(s.number, s);
    return map;
  }, [sources]);

  const answer = assistantMessage.finalAnswer
    ? preprocessLatex(assistantMessage.finalAnswer)
    : "";
  const isAnswerComplete = Boolean(answer) && !isGenerating;

  const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: "answer", label: "Answer", icon: AnswerTabIcon },
    { id: "sources", label: "Sources", icon: BookOpen, count: usableSources.length },
    ...(images.length > 0
      ? [{ id: "images" as Tab, label: "Images", icon: ImageIcon, count: images.length }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Tabs */}
      <div className="no-scrollbar -mb-1 flex items-center gap-1 overflow-x-auto border-b">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "relative flex h-10 items-center gap-2 px-3 text-sm transition-colors",
              tab === id
                ? "font-medium text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
            {count !== undefined && count > 0 && (
              <span className="rounded-full bg-secondary px-1.5 text-[11px] tabular-nums text-muted-foreground">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "answer" && (
        <>
          <ResearchSteps
            message={assistantMessage}
            sources={sources}
            isGenerating={isGenerating}
          />

          {usableSources.length > 0 && (
            <SourceCardsRow
              sources={usableSources}
              onViewAll={() => setTab("sources")}
            />
          )}

          {images.length > 0 && (
            <ImageResultsView
              imageResults={images}
              variant="strip"
              onViewAll={() => setTab("images")}
            />
          )}

          {/* Answer */}
          <section className="flex flex-col gap-3">
            <h3 className="flex items-center gap-2 text-[15px] font-medium">
              <LogoMark className="h-4 w-4 rounded-[4px]" />
              Answer
            </h3>
            {answer ? (
              <div
                className={cn(
                  "prose prose-neutral max-w-none dark:prose-invert",
                  "prose-p:leading-7 prose-li:my-1 prose-li:leading-7",
                  "prose-headings:font-semibold prose-headings:tracking-tight prose-h2:text-lg prose-h3:text-base",
                  "prose-strong:font-semibold prose-strong:text-foreground",
                  "prose-a:text-primary prose-a:no-underline hover:prose-a:underline",
                  "prose-table:text-sm prose-th:bg-secondary prose-th:px-3 prose-td:px-3"
                )}
              >
                <Markdown
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    a: ({ href, children }) => {
                      const label = textOf(children).trim();
                      if (/^\d+$/.test(label)) {
                        const source =
                          (href && sourceByUrl.get(href)) ||
                          sourceByNumber.get(Number(label));
                        return <Citation number={label} href={href} source={source} />;
                      }
                      return (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {children}
                        </a>
                      );
                    },
                    // Render paragraphs as divs so hover cards (block content) nest validly
                    p: ({ children }) => <div className="my-4 leading-7">{children}</div>,
                  }}
                >
                  {answer}
                </Markdown>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 py-1">
                <div className="shimmer h-3.5 w-full rounded-full" />
                <div className="shimmer h-3.5 w-[92%] rounded-full" />
                <div className="shimmer h-3.5 w-[78%] rounded-full" />
              </div>
            )}

            {isAnswerComplete && (
              <div className="flex items-center gap-1 -ml-3">
                <CopyButton text={assistantMessage.finalAnswer ?? ""} />
              </div>
            )}

            {isAnswerComplete && (
              <div className="flex gap-2.5 rounded-xl bg-accent/60 px-3.5 py-3 text-xs leading-relaxed text-accent-foreground">
                <Info className="mt-px h-3.5 w-3.5 shrink-0" />
                <p>
                  This answer is for general information and isn&apos;t a substitute
                  for advice from a doctor or pharmacist who knows your history. If
                  you think you may have a medical emergency, call 911 or your local
                  emergency number.
                </p>
              </div>
            )}
          </section>

          {/* Related questions */}
          {assistantMessage.followUpSearchQueries &&
            assistantMessage.followUpSearchQueries.length > 0 && (
              <section className="flex flex-col gap-1">
                <SectionHeading icon={Layers}>Related</SectionHeading>
                <ul className="mt-2 flex flex-col divide-y border-y">
                  {assistantMessage.followUpSearchQueries.map((query, idx) => (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => submitFollowUpSearchQueryCallback?.(query)}
                        className="group flex w-full items-center gap-3 py-3 text-left text-[15px] text-foreground/85 transition-colors hover:text-primary"
                      >
                        <span className="flex-1">{query}</span>
                        <Plus className="h-4 w-4 shrink-0 text-primary/70 transition-transform group-hover:rotate-90" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
        </>
      )}

      {tab === "sources" && <SourcesList sources={sources} />}

      {tab === "images" && <ImageResultsView imageResults={images} variant="grid" />}
    </div>
  );
}
