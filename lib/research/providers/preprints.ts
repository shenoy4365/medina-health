// Europe PMC REST API (free, no key). Two uses:
//  - searchPreprints: bioRxiv / medRxiv preprints. The bioRxiv API itself has
//    no keyword search, so we query Europe PMC, which indexes both servers.
//  - searchEuropePmc: peer-reviewed papers (PubMed + PMC + more), ranked by
//    relevance, with citation counts.
import { cleanText, getJson, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";

interface EuropePmcResult {
  id: string;
  source?: string;
  pmid?: string;
  title?: string;
  abstractText?: string;
  doi?: string;
  authorString?: string;
  journalTitle?: string;
  journalInfo?: { journal?: { isoabbreviation?: string; title?: string } };
  pubYear?: string;
  firstPublicationDate?: string;
  citedByCount?: number;
  pubTypeList?: { pubType?: string[] };
  bookOrReportDetails?: { publisher?: string };
}

async function search(query: string, pageSize: number, ctx: ProviderContext) {
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${new URLSearchParams(
    { query, resultType: "core", pageSize: String(pageSize), format: "json" }
  )}`;
  const data = await getJson<{ resultList?: { result?: EuropePmcResult[] } }>(
    url,
    { signal: ctx.signal, timeoutMs: 15_000 }
  );
  return (data.resultList?.result ?? []).filter((r) => r.title && r.abstractText);
}

function firstAuthor(r: EuropePmcResult) {
  const first = r.authorString?.split(",")[0]?.trim();
  if (!first) return undefined;
  return r.authorString!.includes(",") ? `${first} et al.` : first.replace(/\.$/, "");
}

/** Quoted keywords joined with AND: fast on Europe PMC (free text can take 20s+). */
function keywordQuery(keywords: string[]): string {
  return keywords
    .map((k) => k.replace(/["()]/g, "").trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((k) => (k.includes(" ") ? `"${k}"` : k))
    .join(" AND ");
}

export async function searchPreprints(
  keywords: string[],
  ctx: ProviderContext,
  limit = 3
): Promise<Candidate[]> {
  const q = keywordQuery(keywords);
  if (!q) return [];
  const results = await search(
    `${q} AND SRC:PPR AND (PUBLISHER:"bioRxiv" OR PUBLISHER:"medRxiv")`,
    limit,
    ctx
  );
  return results.map((r) => {
    const abstract = cleanText(r.abstractText!);
    const publisher = r.bookOrReportDetails?.publisher ?? "Preprint";
    return {
      url: r.doi ? `https://doi.org/${r.doi}` : `https://europepmc.org/article/PPR/${r.id}`,
      title: cleanText(r.title!).replace(/\.$/, ""),
      provider: "bioRxiv / medRxiv" as const,
      kind: "preprint" as const,
      content: truncate(abstract, 3000),
      summary: truncate(abstract, 500),
      journal: `${publisher} (preprint)`,
      year: r.firstPublicationDate?.slice(0, 4),
      publicationTypes: ["Preprint — not peer reviewed"],
      authors: firstAuthor(r),
      doi: r.doi,
    };
  });
}

export async function searchEuropePmc(
  keywords: string[],
  ctx: ProviderContext,
  limit = 4
): Promise<Candidate[]> {
  // MEDLINE only, with abstracts.
  const q = keywordQuery(keywords);
  if (!q) return [];
  const results = await search(
    `${q} AND SRC:MED AND HAS_ABSTRACT:y`,
    limit,
    ctx
  );
  return results.map((r) => {
    const abstract = cleanText(r.abstractText!);
    const types = (r.pubTypeList?.pubType ?? []).filter(
      (t) => !/^(journal article|research-article|research support)/i.test(t)
    );
    if (r.citedByCount) types.push(`${r.citedByCount.toLocaleString()} citations`);
    return {
      url: r.pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`
        : r.doi
        ? `https://doi.org/${r.doi}`
        : `https://europepmc.org/article/${r.source ?? "MED"}/${r.id}`,
      title: cleanText(r.title!).replace(/\.$/, ""),
      provider: "Europe PMC" as const,
      kind: "research" as const,
      content: truncate(abstract, 3000),
      summary: truncate(abstract, 500),
      journal: r.journalInfo?.journal?.isoabbreviation ?? r.journalInfo?.journal?.title ?? r.journalTitle,
      year: r.pubYear,
      publicationTypes: types,
      authors: firstAuthor(r),
      doi: r.doi,
      pmid: r.pmid,
    };
  });
}
