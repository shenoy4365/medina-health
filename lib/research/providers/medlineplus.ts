// MedlinePlus health topics from the U.S. National Library of Medicine / NIH
// (free web service, no key). Plain-language, clinician-reviewed summaries.
import { cleanText, getText, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";

/**
 * MedlinePlus matches every word, so try the planner's keywords first and
 * fall back to fewer of them if nothing matches.
 */
export async function searchMedlinePlus(
  keywords: string[],
  ctx: ProviderContext,
  limit = 2
): Promise<Candidate[]> {
  const terms = keywords.map((k) => k.trim()).filter(Boolean);
  const attempts = [terms.join(" "), terms.slice(0, 2).join(" "), terms[0]].filter(
    (q, i, arr): q is string => Boolean(q) && arr.indexOf(q) === i
  );
  for (const query of attempts) {
    const docs = await searchOnce(query, ctx, limit);
    if (docs.length > 0) return docs;
  }
  return [];
}

async function searchOnce(
  query: string,
  ctx: ProviderContext,
  limit: number
): Promise<Candidate[]> {
  const url = `https://wsearch.nlm.nih.gov/ws/query?${new URLSearchParams({
    db: "healthTopics",
    term: query,
    retmax: String(limit),
  })}`;
  const xml = await getText(url, { signal: ctx.signal });

  const docs: Candidate[] = [];
  const re = /<document[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const body = m[2];
    const field = (name: string) => {
      const fm = new RegExp(
        `<content name="${name}">([\\s\\S]*?)</content>`
      ).exec(body);
      return fm ? cleanText(fm[1]) : "";
    };
    const title = field("title");
    const summary = field("FullSummary") || field("snippet");
    if (!title || !summary) continue;
    docs.push({
      url: m[1],
      title: `${title} | MedlinePlus`,
      provider: "MedlinePlus",
      kind: "government",
      content: truncate(summary, 4000),
      summary: truncate(summary, 500),
      journal: "MedlinePlus (NIH)",
    });
  }
  return docs;
}
