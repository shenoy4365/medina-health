// Types shared by the research API route (server) and the chat UI (client).
import type { SourceGroup } from "./source-groups";

export type Status = "not-started" | "in-progress" | "success" | "error";

export type SourceKind =
  | "research"
  | "preprint"
  | "government"
  | "clinical"
  | "academic"
  | "drug-label"
  | "community"
  | "web";

export type SourceProvider =
  | "PubMed"
  | "MediSearch"
  | "Europe PMC"
  | "bioRxiv / medRxiv"
  | "arXiv"
  | "Semantic Scholar"
  | "MedlinePlus"
  | "openFDA"
  | "Web"
  | "Reddit";

export type SearchFocus = "all" | "research" | "guidelines" | "medications";

export interface WebSource {
  sourceNumber: number;
  url: string;
  title: string;
  /** Short, display-friendly excerpt (abstract, summary or snippet). */
  summary?: string;
  favicon: string;
  provider?: SourceProvider;
  kind?: SourceKind;
  journal?: string;
  year?: string;
  publicationTypes?: string[];
  authors?: string;
}

export interface WebScrapeStatus {
  scrapeStatus: Status;
  source: WebSource;
  error?: string;
}

export interface ImageSource {
  title: string;
  imgUrl: string;
  thumbnailUrl: string;
  webUrl: string;
  summary: string;
  sourceNumber: number;
}

export interface ImageScrapeStatus {
  scrapeStatus: Status;
  source: ImageSource;
  error?: string;
}

export interface ProviderStatus {
  name: SourceProvider;
  status: "searching" | "done" | "error" | "skipped";
  count: number;
  note?: string;
}

export interface HistoryTurn {
  question: string;
  answer: string;
}

export interface ResearchRequest {
  query: string;
  focus: SearchFocus;
  /** Source groups the user switched off (see lib/research/source-groups.ts). */
  excludedSources?: SourceGroup[];
  history: HistoryTurn[];
  /** Ask for a short thread title (only on the first question). */
  wantTitle: boolean;
}

/** Newline-delimited JSON events streamed from /api/research. */
export type ResearchEvent =
  | {
      type: "plan";
      title?: string;
      queries: string[];
      emergency: boolean;
    }
  | { type: "providers"; providers: ProviderStatus[] }
  | { type: "sources"; sources: WebScrapeStatus[]; done: boolean }
  | { type: "reading_done" }
  | { type: "images"; images: ImageScrapeStatus[] }
  | { type: "answer_delta"; text: string }
  | { type: "answer_done" }
  | { type: "followups"; queries: string[] }
  | { type: "error"; message: string };
