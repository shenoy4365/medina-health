// MediSearch API (MEDISEARCH_API_KEY; first 1,000 requests free, then
// $0.02/request on the Production plan). MediSearch writes its own answer;
// we only use the articles it cites (with their TL;DRs) as extra sources so
// Claude stays the single author of the answer and its citations.
import { cleanText, fetchWithTimeout, ProviderError, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";
import { getSourceKind } from "@/lib/sources";

type MediSearchSource =
  | "scientificArticles"
  | "internationalHealthGuidelines"
  | "medicineGuidelines"
  | "books"
  | "healthBlogs";

type ArticleType =
  | "metaAnalysis"
  | "reviews"
  | "clinicalTrials"
  | "observationalStudies"
  | "other";

interface MediSearchArticle {
  title?: string;
  url?: string;
  authors?: string[];
  year?: string;
  journal?: string;
  tldr?: string;
}

export function hasMediSearchKey() {
  return Boolean(process.env.MEDISEARCH_API_KEY);
}

export async function searchMediSearch(
  question: string,
  ctx: ProviderContext,
  opts: { sources?: MediSearchSource[]; articleTypes?: ArticleType[]; limit?: number } = {}
): Promise<Candidate[]> {
  const { sources, articleTypes, limit = 5 } = opts;
  const filters: Record<string, unknown> = {};
  if (sources) filters.sources = sources;
  if (articleTypes) filters.article_types = articleTypes;

  const res = await fetchWithTimeout("https://api.backend.medisearch.io/sse/medichat", {
    method: "POST",
    signal: ctx.signal,
    timeoutMs: 45_000,
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({
      conversation: [question],
      key: process.env.MEDISEARCH_API_KEY,
      id: crypto.randomUUID(),
      settings: { language: "English", model_type: "standard", filters },
    }),
  });
  if (!res.ok || !res.body) {
    throw new ProviderError(
      res.status === 403 ? "403 (invalid key)" : res.status === 429 ? "429" : String(res.status)
    );
  }

  // Events arrive as `data: {"event": ..., "data": ...}` lines; the article
  // list comes last, after MediSearch finishes its own answer.
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let articles: MediSearchArticle[] | null = null;
  try {
    while (!articles) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        let event: { event?: string; data?: unknown };
        try {
          event = JSON.parse(line.slice(5));
        } catch {
          continue;
        }
        if (event.event === "articles" && Array.isArray(event.data)) {
          articles = event.data as MediSearchArticle[];
          break;
        }
        if (event.event === "error") {
          // e.g. error_not_enough_articles: just means nothing relevant found
          if (event.data === "error_not_enough_articles") return [];
          throw new ProviderError(String(event.data));
        }
      }
    }
  } finally {
    reader.cancel().catch(() => undefined);
  }

  return (articles ?? [])
    .filter((a) => a.title && a.url)
    .slice(0, limit)
    .map((a) => {
      const tldr = cleanText(a.tldr ?? "");
      const authors = a.authors ?? [];
      return {
        url: a.url!,
        title: cleanText(a.title!).replace(/\.$/, ""),
        provider: "MediSearch" as const,
        kind: getSourceKind(a.url!),
        content: tldr ? `Key finding: ${tldr}` : cleanText(a.title!),
        summary: truncate(tldr, 500) || undefined,
        journal: a.journal ? truncate(a.journal.split(":")[0].trim(), 60) : undefined,
        year: a.year,
        authors: authors.length
          ? authors.length > 1
            ? `${authors[0]} et al.`
            : authors[0]
          : undefined,
        pmid: /pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/.exec(a.url!)?.[1],
      };
    });
}
