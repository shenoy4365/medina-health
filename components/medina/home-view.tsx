"use client";

import {
  Activity,
  Apple,
  Brain,
  HeartPulse,
  Moon,
  Pill,
  ShieldCheck,
} from "lucide-react";
import { LogoMark } from "./logo";
import { SearchComposer } from "./search-composer";
import type { SearchFocus } from "@/lib/research/types";
import type { SourceGroup } from "@/lib/research/source-groups";

const SUGGESTIONS = [
  { icon: Moon, text: "How much sleep do adults actually need?" },
  { icon: HeartPulse, text: "What lowers blood pressure without medication?" },
  { icon: Pill, text: "Can I take ibuprofen and acetaminophen together?" },
  { icon: Apple, text: "Is intermittent fasting backed by research?" },
  { icon: Brain, text: "How do I tell burnout apart from depression?" },
  { icon: Activity, text: "How much exercise do I need each week?" },
];

const TRUSTED_SOURCES = [
  "PubMed",
  "Cochrane",
  "NEJM",
  "The Lancet",
  "NIH MedlinePlus",
  "FDA",
  "CDC",
  "WHO",
  "Mayo Clinic",
  "bioRxiv",
  "medRxiv",
  "arXiv",
];

interface HomeViewProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (query: string) => void;
  focus: SearchFocus;
  onFocusChange: (focus: SearchFocus) => void;
  excludedSources: SourceGroup[];
  onExcludedSourcesChange: (excluded: SourceGroup[]) => void;
  focusToken?: number;
}

export function HomeView({
  input,
  onInputChange,
  onSubmit,
  focus,
  onFocusChange,
  excludedSources,
  onExcludedSourcesChange,
  focusToken,
}: HomeViewProps) {
  return (
    <div className="scrollbar-thin flex flex-1 flex-col overflow-y-auto">
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-16">
        <div className="flex w-full max-w-2xl flex-col items-center">
          <LogoMark className="mb-5 hidden h-11 w-11 rounded-[12px] shadow-lg shadow-primary/20 sm:block" />
          <h1 className="text-center font-serif text-[2.2rem] leading-[1.05] tracking-tight sm:text-5xl">
            Health answers,{" "}
            <span className="italic text-primary">backed by evidence.</span>
          </h1>
          <p className="mt-3 max-w-md text-center text-[14px] leading-relaxed text-muted-foreground sm:mt-4 sm:text-[15px]">
            Ask anything about your health. Medina reads research papers and
            trusted medical sources, then explains it in plain language — with
            citations.
          </p>

          <div className="mt-6 w-full sm:mt-8">
            <SearchComposer
              variant="hero"
              autoFocus
              value={input}
              onChange={onInputChange}
              onSubmit={onSubmit}
              focus={focus}
              onFocusChange={onFocusChange}
              excludedSources={excludedSources}
              onExcludedSourcesChange={onExcludedSourcesChange}
              focusToken={focusToken}
            />
          </div>

          {/* Phones show 4 suggestions; larger screens show all 6 */}
          <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:mt-6 sm:grid-cols-2 [&>*:nth-child(n+5)]:hidden sm:[&>*:nth-child(n+5)]:flex">
            {SUGGESTIONS.map(({ icon: Icon, text }) => (
              <button
                key={text}
                type="button"
                onClick={() => onSubmit(text)}
                className="group flex items-center gap-3 rounded-xl border border-transparent bg-secondary/60 px-3.5 py-3 text-left text-sm text-foreground/85 transition-colors hover:border-border hover:bg-card"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="line-clamp-2">{text}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <footer className="flex flex-col items-center gap-3 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-xs text-muted-foreground">
          <ShieldCheck className="mr-1 h-3.5 w-3.5 text-primary" />
          <span className="mr-1">Grounded in sources like</span>
          {TRUSTED_SOURCES.map((s, i) => (
            <span key={s} className="font-medium text-foreground/70">
              {s}
              {i < TRUSTED_SOURCES.length - 1 && (
                <span className="mx-1 text-muted-foreground/50">·</span>
              )}
            </span>
          ))}
        </div>
        <p className="max-w-lg text-[11px] leading-relaxed text-muted-foreground/80">
          Medina Health provides general information, not medical advice. If you
          think you may have a medical emergency, call 911 or your local
          emergency number.
        </p>
      </footer>
    </div>
  );
}
