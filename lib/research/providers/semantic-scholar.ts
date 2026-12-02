// Semantic Scholar Graph API (works without a key at a low shared rate limit;
// SEMANTIC_SCHOLAR_API_KEY raises it). Adds citation counts and AI TL;DRs.
import { cleanText, getJson, ProviderError, sleep, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";

interface S2Paper {
  paperId: string;
  title?: string;
  abstract?: string | null;
  url?: string;
  year?: number;
  venue?: string;
  citationCount?: number;
  tldr?: { text?: string } | null;
  externalIds?: { PubMed?: string; DOI?: string; ArXiv?: string };
  publicationTypes?: string[] | null;
  authors?: { name: string }[];
}

export async function searchSemanticScholar(
  query: string,
  ctx: ProviderContext,
  limit = 4
): Promise<Candidate[]> {
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?${new URLSearchParams(
    {
      query,
      limit: String(limit),
      fields:
        "title,abstract,url,year,venue,citationCount,tldr,externalIds,publicationTypes,authors",
    }
  )}`;
  const headers: Record<string, string> = {};
  if (process.env.SEMANTIC_SCHOLAR_API_KEY) {
    headers["x-api-key"] = process.env.SEMANTIC_SCHOLAR_API_KEY;
  }
  let data: { data?: S2Paper[] };
  try {
    data = await getJson(url, { signal: ctx.signal, headers });
  } catch (e) {
    // The anonymous pool is shared and often returns 429; retry once.
    if (!(e instanceof ProviderError) || !/429/.test(e.message)) throw e;
    await sleep(1500);
    data = await getJson(url, { signal: ctx.signal, headers });
  }

  return (data.data ?? [])
    .filter((p) => p.title && (p.abstract || p.tldr?.text))
    .map((p) => {
      const abstract = cleanText(p.abstract ?? "");
      const tldr = p.tldr?.text ? cleanText(p.tldr.text) : "";
      const ids = p.externalIds ?? {};
      const link = ids.PubMed
        ? `https://pubmed.ncbi.nlm.nih.gov/${ids.PubMed}/`
        : ids.DOI
        ? `https://doi.org/${ids.DOI}`
        : p.url ?? `https://www.semanticscholar.org/paper/${p.paperId}`;
      const types = (p.publicationTypes ?? []).filter((t) => t !== "JournalArticle");
      if (p.citationCount) types.push(`${p.citationCount.toLocaleString()} citations`);
      return {
        url: link,
        title: cleanText(p.title!),
        provider: "Semantic Scholar" as const,
        kind: "research" as const,
        content: truncate([tldr && `TL;DR: ${tldr}`, abstract].filter(Boolean).join("\n"), 3000),
        summary: truncate(tldr || abstract, 500),
        journal: p.venue || undefined,
        year: p.year ? String(p.year) : undefined,
        publicationTypes: types,
        authors: p.authors?.length
          ? p.authors.length > 1
            ? `${p.authors[0].name} et al.`
            : p.authors[0].name
          : undefined,
        doi: ids.DOI,
        pmid: ids.PubMed,
      };
    });
}
