// PubMed via NCBI E-utilities (free; NCBI_API_KEY optional for 10 req/s).
// Also surfaces Cochrane reviews, practice guidelines and top journals
// (NEJM, The Lancet, JAMA, BMJ) through PubMed's journal/type filters.
import {
  allTags,
  cleanText,
  firstTag,
  getJson,
  getText,
  sleep,
  truncate,
} from "../http";
import type { Candidate, ProviderContext } from "./types";

const BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

const ncbiKey = () => process.env.NCBI_API_KEY ?? process.env.PUBMED_KEY;

function params(extra: Record<string, string>) {
  const p = new URLSearchParams({ tool: "medina-health", ...extra });
  const key = ncbiKey();
  if (key) p.set("api_key", key);
  return p.toString();
}

async function esearch(term: string, retmax: number, ctx: ProviderContext) {
  const data = await getJson<{ esearchresult?: { idlist?: string[] } }>(
    `${BASE}/esearch.fcgi?${params({
      db: "pubmed",
      term,
      retmax: String(retmax),
      sort: "relevance",
      retmode: "json",
    })}`,
    { signal: ctx.signal }
  );
  return data.esearchresult?.idlist ?? [];
}

const JOURNAL_SHORT: Record<string, string> = {
  "the new england journal of medicine": "NEJM",
  "lancet (london, england)": "The Lancet",
  jama: "JAMA",
  "bmj (clinical research ed.)": "BMJ",
  "the cochrane database of systematic reviews": "Cochrane Review",
};

function parseArticle(xml: string): Candidate | null {
  const pmid = cleanText(firstTag(xml, "PMID") ?? "");
  const title = cleanText(firstTag(xml, "ArticleTitle") ?? "");
  if (!pmid || !title) return null;

  // Structured abstracts have labelled sections (BACKGROUND, RESULTS, ...)
  const abstractParts: string[] = [];
  const re = /<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const label = /Label="([^"]+)"/.exec(m[1])?.[1];
    const text = cleanText(m[2]);
    if (text) abstractParts.push(label ? `${label}: ${text}` : text);
  }
  const abstract = abstractParts.join("\n");
  if (!abstract) return null;

  const journalFull = cleanText(firstTag(xml, "Title") ?? "");
  const journal =
    JOURNAL_SHORT[journalFull.toLowerCase()] ??
    cleanText(firstTag(xml, "ISOAbbreviation") ?? journalFull);
  const pubDate = firstTag(xml, "PubDate") ?? "";
  const year =
    cleanText(firstTag(pubDate, "Year") ?? "") ||
    /\d{4}/.exec(cleanText(firstTag(pubDate, "MedlineDate") ?? ""))?.[0];
  const publicationTypes = allTags(xml, "PublicationType")
    .map(cleanText)
    .filter((t) => t && t !== "Journal Article" && !t.startsWith("Research Support"));
  const lastNames = allTags(xml, "LastName").map(cleanText);
  const authors =
    lastNames.length > 2
      ? `${lastNames[0]} et al.`
      : lastNames.join(" & ") || undefined;
  const doi = /<ArticleId IdType="doi">([^<]+)<\/ArticleId>/.exec(xml)?.[1];

  return {
    url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
    title,
    provider: "PubMed",
    kind: "research",
    content: truncate(abstract, 3000),
    summary: truncate(abstract.replace(/^[A-Z ]+: /gm, ""), 500),
    journal,
    year,
    publicationTypes,
    authors,
    doi,
    pmid,
  };
}

export async function searchPubMed(
  query: string,
  ctx: ProviderContext,
  opts: { general?: number; evidence?: number; topJournals?: number } = {}
): Promise<Candidate[]> {
  const { general = 5, evidence = 3, topJournals = 2 } = opts;
  const base = `(${query}) AND hasabstract AND english[la]`;
  const searches: [string, number][] = [
    // Systematic reviews, Cochrane reviews, meta-analyses and guidelines
    [
      `${base} AND (systematic[sb] OR "Cochrane Database Syst Rev"[ta] OR practice guideline[pt] OR guideline[pt])`,
      evidence,
    ],
    [base, general],
    [
      `${base} AND ("N Engl J Med"[ta] OR "Lancet"[ta] OR "JAMA"[ta] OR "BMJ"[ta])`,
      topJournals,
    ],
  ];

  // Without an API key NCBI allows 3 requests/second, so space them out.
  const spacing = ncbiKey() ? 120 : 350;
  const ids: string[] = [];
  for (const [term, retmax] of searches) {
    if (retmax <= 0) continue;
    try {
      for (const id of await esearch(term, retmax, ctx)) {
        if (!ids.includes(id)) ids.push(id);
      }
    } catch (e) {
      if (ctx.signal.aborted) throw e;
      console.warn("[pubmed] esearch failed:", (e as Error).message);
    }
    if (spacing) await sleep(spacing);
  }
  if (ids.length === 0) return [];

  const xml = await getText(
    `${BASE}/efetch.fcgi?${params({
      db: "pubmed",
      id: ids.join(","),
      retmode: "xml",
    })}`,
    { signal: ctx.signal, timeoutMs: 15_000 }
  );

  const articles = allTags(xml, "PubmedArticle")
    .map(parseArticle)
    .filter((a): a is Candidate => a !== null);
  // Keep the esearch ordering (evidence first, then relevance)
  return ids
    .map((id) => articles.find((a) => a.pmid === id))
    .filter((a): a is Candidate => Boolean(a));
}
