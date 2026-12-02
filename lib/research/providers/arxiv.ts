// arXiv API (free, no key). Mostly useful for quantitative / computational
// biology, epidemiological modelling and medical AI papers.
import { allTags, cleanText, firstTag, getText, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";

export async function searchArxiv(
  keywords: string[],
  ctx: ProviderContext,
  limit = 2
): Promise<Candidate[]> {
  const terms = keywords
    .map((k) => k.replace(/["()]/g, "").trim())
    .filter(Boolean)
    .slice(0, 4);
  if (terms.length === 0) return [];

  // arXiv ANDs every term, so retry with fewer keywords if nothing matches.
  let xml = "";
  for (const n of [terms.length, 2]) {
    if (n < 1 || (n === 2 && terms.length <= 2)) continue;
    xml = await fetchEntries(terms.slice(0, n), limit, ctx);
    if (xml.includes("<entry>")) break;
  }

  return allTags(xml, "entry")
    .map((entry): Candidate | null => {
      const id = cleanText(firstTag(entry, "id") ?? "");
      const title = cleanText(firstTag(entry, "title") ?? "");
      const abstract = cleanText(firstTag(entry, "summary") ?? "");
      if (!id || !title || !abstract) return null;
      const authors = allTags(entry, "name").map(cleanText);
      return {
        url: id.replace(/^http:/, "https:"),
        title,
        provider: "arXiv",
        kind: "preprint",
        content: truncate(abstract, 2500),
        summary: truncate(abstract, 500),
        journal: "arXiv (preprint)",
        year: cleanText(firstTag(entry, "published") ?? "").slice(0, 4),
        publicationTypes: ["Preprint — not peer reviewed"],
        authors: authors.length
          ? authors.length > 1
            ? `${authors[0]} et al.`
            : authors[0]
          : undefined,
      };
    })
    .filter((c): c is Candidate => c !== null);
}

async function fetchEntries(terms: string[], limit: number, ctx: ProviderContext) {
  const searchQuery = terms
    .map((t) => (t.includes(" ") ? `all:"${t}"` : `all:${t}`))
    .join(" AND ");
  const url = `https://export.arxiv.org/api/query?${new URLSearchParams({
    search_query: searchQuery,
    start: "0",
    max_results: String(limit),
    sortBy: "relevance",
  })}`;
  return getText(url, { signal: ctx.signal });
}
