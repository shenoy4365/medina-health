"use client";

import {
  ArrowRight,
  BookOpenCheck,
  Brain,
  FileSearch,
  FlaskConical,
  Globe,
  HeartPulse,
  Landmark,
  ListChecks,
  Lock,
  MessageCircleQuestion,
  MessagesSquare,
  Pill,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

type Tone = "violet" | "orange" | "sky" | "teal" | "rose";

const TONE: Record<Tone, { dot: string; chip: string; ring: string }> = {
  violet: {
    dot: "bg-violet-500",
    chip: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
    ring: "ring-violet-500/25",
  },
  orange: {
    dot: "bg-orange-500",
    chip: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
    ring: "ring-orange-500/25",
  },
  sky: {
    dot: "bg-sky-500",
    chip: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    ring: "ring-sky-500/25",
  },
  teal: {
    dot: "bg-teal-500",
    chip: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
    ring: "ring-teal-500/25",
  },
  rose: {
    dot: "bg-rose-500",
    chip: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    ring: "ring-rose-500/25",
  },
};

const SOURCE_GROUPS: {
  title: string;
  label: string;
  tone: Tone;
  icon: React.ComponentType<{ className?: string }>;
  sources: string[];
  note: string;
}[] = [
  {
    title: "Peer-reviewed research",
    label: "Peer-reviewed",
    tone: "violet",
    icon: FlaskConical,
    sources: ["PubMed", "Cochrane", "NEJM", "The Lancet", "JAMA", "BMJ", "Europe PMC", "MediSearch"],
    note: "Systematic reviews, guidelines and trials, with their abstracts.",
  },
  {
    title: "Health authorities",
    label: "Public health",
    tone: "sky",
    icon: Landmark,
    sources: ["NIH MedlinePlus", "CDC", "WHO", "Mayo Clinic", "Cleveland Clinic", "NHS"],
    note: "Plain-language pages from trusted medical organizations.",
  },
  {
    title: "Drug labels",
    label: "FDA label",
    tone: "teal",
    icon: Pill,
    sources: ["FDA (openFDA)", "DailyMed"],
    note: "Official dosing, warnings and interactions for medicines.",
  },
  {
    title: "Preprints",
    label: "Preprint",
    tone: "orange",
    icon: FileSearch,
    sources: ["bioRxiv", "medRxiv", "arXiv"],
    note: "The newest research. Not peer reviewed yet, and labelled that way.",
  },
  {
    title: "Community",
    label: "Community",
    tone: "rose",
    icon: MessagesSquare,
    sources: ["Reddit"],
    note: "Real experiences only. Never used as medical evidence.",
  },
];

const PYRAMID: { label: string; detail: string; width: string; className: string }[] = [
  {
    label: "Guidelines & systematic reviews",
    detail: "Experts pooling every good study",
    width: "w-[46%]",
    className: "bg-primary text-primary-foreground",
  },
  {
    label: "Randomized trials",
    detail: "Treatments tested head to head",
    width: "w-[58%]",
    className: "bg-primary/80 text-primary-foreground",
  },
  {
    label: "Observational studies",
    detail: "Patterns in large groups of people",
    width: "w-[70%]",
    className: "bg-primary/60 text-primary-foreground",
  },
  {
    label: "Preprints",
    detail: "New, not yet peer reviewed",
    width: "w-[82%]",
    className: "bg-primary/35 text-foreground",
  },
  {
    label: "Health websites",
    detail: "Helpful summaries",
    width: "w-[92%]",
    className: "bg-primary/20 text-foreground",
  },
  {
    label: "Community experiences",
    detail: "Context, never proof",
    width: "w-full",
    className: "bg-rose-500/15 text-foreground",
  },
];

const FOCUS_MODES: {
  icon: React.ComponentType<{ className?: string }>;
  name: string;
  sources: string;
}[] = [
  { icon: Globe, name: "All sources", sources: "Everything below, balanced" },
  { icon: FlaskConical, name: "Research papers", sources: "PubMed, Europe PMC, MediSearch, bioRxiv, medRxiv, arXiv" },
  { icon: Stethoscope, name: "Clinical guidelines", sources: "Cochrane & guidelines, MedlinePlus, CDC, WHO, MediSearch" },
  { icon: Pill, name: "Medications", sources: "FDA drug labels, MedlinePlus, PubMed, MediSearch" },
];

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function Step({
  n,
  icon: Icon,
  title,
  children,
  last = false,
}: {
  n: number;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <li className="relative flex gap-4 sm:gap-5">
      {/* Rail */}
      <div className="flex flex-col items-center">
        <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-card shadow-sm">
          <Icon className="h-[18px] w-[18px] text-primary" />
          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
            {n}
          </span>
        </span>
        {!last && (
          <span className="relative mt-1 w-px flex-1 bg-border">
            <span className="flow-dot absolute left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-primary" />
          </span>
        )}
      </div>
      <div className={cn("min-w-0 flex-1", last ? "pb-2" : "pb-10")}>
        <h3 className="pt-2 text-base font-semibold tracking-tight sm:text-lg">{title}</h3>
        <div className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </li>
  );
}

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs text-foreground/80",
        className
      )}
    >
      {children}
    </span>
  );
}

function SourceFanOut() {
  return (
    <div className="relative mt-4">
      {/* Bus line connecting the step to every source group (sm and up) */}
      <div className="absolute -top-2 left-[10%] right-[10%] hidden h-px bg-border sm:block" />
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {SOURCE_GROUPS.map((g) => {
          const tone = TONE[g.tone];
          const Icon = g.icon;
          return (
            <div
              key={g.title}
              className={cn(
                "relative rounded-2xl border bg-card p-3.5 ring-1 ring-inset",
                tone.ring
              )}
            >
              <span className="absolute -top-2 left-1/2 hidden h-2 w-px -translate-x-1/2 bg-border sm:block" />
              <div className="flex items-center gap-2">
                <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", tone.chip)}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-sm font-semibold text-foreground">{g.title}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1">
                {g.sources.map((s) => (
                  <span key={s} className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] text-foreground/75">
                    {s}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs leading-snug text-muted-foreground">{g.note}</p>
              <span className={cn("mt-2.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium", tone.chip)}>
                Shown as “{g.label}”
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EvidencePyramid() {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        Strongest evidence
      </span>
      {PYRAMID.map((tier) => (
        <div
          key={tier.label}
          className={cn(
            "flex min-h-[44px] flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center",
            tier.width,
            tier.className
          )}
        >
          <span className="text-[12px] font-semibold leading-tight sm:text-[13px]">{tier.label}</span>
          <span className="text-[10px] leading-tight opacity-80 sm:text-[11px]">{tier.detail}</span>
        </div>
      ))}
      <span className="mt-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        Weakest evidence
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function HowItWorks({ onTryIt }: { onTryIt: () => void }) {
  return (
    <div className="scrollbar-thin flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(3rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 sm:pt-12">
        {/* Header */}
        <div className="flex flex-col items-start gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
            <LogoMark className="h-4 w-4 rounded-[4px]" />
            How Medina works
          </span>
          <h1 className="font-serif text-[2.1rem] leading-[1.05] tracking-tight sm:text-5xl">
            From your question to an{" "}
            <span className="italic text-primary">evidence-backed answer.</span>
          </h1>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Every question runs through the same steps, in about 30–45 seconds. Medina searches
            medical databases live, reads what it finds, and only says what those sources support,
            with a link to each one.
          </p>
        </div>

        {/* Pipeline diagram */}
        <section className="mt-10">
          <h2 className="mb-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            The pipeline
          </h2>
          <ol>
            <Step n={1} icon={MessageCircleQuestion} title="You ask a question">
              Anything about symptoms, conditions, medications, nutrition or fitness, in your own
              words. You can pick a <span className="font-medium text-foreground">Focus</span> to
              narrow where Medina looks.
              <div className="mt-3">
                <Chip>
                  <Search className="h-3 w-3" /> “Can I take ibuprofen and acetaminophen together?”
                </Chip>
              </div>
            </Step>

            <Step n={2} icon={Brain} title="Claude plans the search">
              Claude (Anthropic’s AI) reads your question and any earlier ones in the thread, then:
              <ul className="mt-2 space-y-1.5">
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                  writes a different search for each database: a precise medical query for PubMed,
                  keywords for preprint servers, everyday wording for health sites, and drug names for
                  the FDA;
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                  turns follow-ups like “what about for kids?” into a complete question;
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                  checks for emergency warning signs, and shows a call-911 banner if it finds any.
                </li>
              </ul>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Chip className="font-mono text-[11px]">
                  (ibuprofen) AND (acetaminophen OR paracetamol) AND (combination)
                </Chip>
                <Chip>drug names: ibuprofen, acetaminophen</Chip>
              </div>
            </Step>

            <Step n={3} icon={Search} title="It searches up to 10 sources at once">
              All the searches run in parallel. You can watch each one finish in the research panel
              above every answer.
              <SourceFanOut />
            </Step>

            <Step n={4} icon={BookOpenCheck} title="It reads and ranks what it found">
              Duplicates are merged (the same paper often turns up in several databases). Medina reads
              study abstracts and the full text of web pages, then orders sources by quality. Up to 16
              of the best are passed on.
            </Step>

            <Step n={5} icon={Sparkles} title="Claude writes a cited answer">
              <ul className="space-y-1.5">
                {[
                  "Plain language, with medical terms explained.",
                  "Every claim is followed by a numbered citation. Tap one to open the source.",
                  "Stronger evidence wins when sources disagree, and the answer says so.",
                  "Preprints are flagged as not peer reviewed, and Reddit is only quoted as people’s experiences.",
                  "A “When to see a doctor” section lists warning signs.",
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <ListChecks className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Step>

            <Step n={6} icon={HeartPulse} title="You keep exploring" last>
              Medina suggests related questions, and follow-ups keep the context of your thread.
            </Step>
          </ol>
        </section>

        {/* Evidence pyramid */}
        <section className="mt-12 rounded-3xl border bg-card/60 p-5 sm:p-8">
          <div className="grid gap-6 sm:grid-cols-[1fr_1.1fr] sm:items-center">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Not all sources count equally</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                Medina weighs evidence the way doctors are trained to. A review of 40 trials counts for
                more than one small study, which counts for more than a blog post. When the evidence is
                thin or mixed, the answer tells you.
              </p>
            </div>
            <EvidencePyramid />
          </div>
        </section>

        {/* Focus modes */}
        <section className="mt-12">
          <h2 className="text-lg font-semibold tracking-tight">Choose where to look</h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            The Focus menu in the search box changes which databases are searched. The{" "}
            <span className="font-medium text-foreground">Sources</span> dial next to it
            lets you switch off whole kinds of sources (say, journals or Reddit) for
            every search.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FOCUS_MODES.map(({ icon: Icon, name, sources }) => (
              <div key={name} className="flex items-start gap-3 rounded-2xl border bg-card p-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{name}</p>
                  <p className="text-xs leading-snug text-muted-foreground">{sources}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Safety & privacy */}
        <section className="mt-12 grid gap-2 sm:grid-cols-2">
          <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400" />
              Information, not a diagnosis
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              Medina helps you understand the evidence. It can make mistakes and doesn’t know your
              history, so check the sources and talk to a clinician before making decisions. In an
              emergency, call 911.
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Lock className="h-4 w-4 text-primary" />
              Your threads stay on your device
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              Your thread history is saved only in this browser. To answer a question, it is sent to
              Claude and to the search services listed above.
            </p>
          </div>
        </section>

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={onTryIt}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 transition-opacity hover:opacity-90"
          >
            Ask a health question
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
