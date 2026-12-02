// Tavily Search API (TAVILY_API_KEY; free plan: 1,000 credits/month, 1 credit
// per basic search). Used for:
//  - trusted public-health & clinical sites (CDC, WHO, NIH, Mayo Clinic, ...)
//  - Reddit threads, as clearly-labelled community experiences
//  - images (returned alongside the trusted-site search, no extra credit)
// Tavily returns each page's full text, so these pages don't need re-fetching.
import { cleanText, fetchWithTimeout, ProviderError, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";
import type { ImageScrapeStatus } from "../types";

export const TRUSTED_SITES = [
  "cdc.gov",
  "who.int",
  "nih.gov",
  "mayoclinic.org",
  "clevelandclinic.org",
  "hopkinsmedicine.org",
  "health.harvard.edu",
  "cochrane.org",
  "nejm.org",
  "thelancet.com",
  "nhs.uk",
  "heart.org",
];

export function hasTavilyKey() {
  return Boolean(process.env.TAVILY_API_KEY);
}

interface TavilyResult {
  url: string;
  title: string;
  content?: string;
  raw_content?: string | null;
  score?: number;
}

interface TavilyImage {
  url: string;
  title?: string;
  description?: string;
}

interface TavilyResponse {
  results?: TavilyResult[];
  images?: (TavilyImage | string)[];
}

async function tavilySearch(
  body: Record<string, unknown>,
  ctx: ProviderContext
): Promise<TavilyResponse> {
  const res = await fetchWithTimeout("https://api.tavily.com/search", {
    method: "POST",
    signal: ctx.signal,
    timeoutMs: 20_000,
    headers: {
      Authorization: `Bearer ${process.env.TAVILY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ search_depth: "basic", safe_search: true, ...body }),
  });
  if (!res.ok) {
    const hint =
      res.status === 432 ? " (monthly credit limit reached)" : res.status === 401 ? " (invalid key)" : "";
    throw new ProviderError(`${res.status}${hint}`);
  }
  return (await res.json()) as TavilyResponse;
}

/** Strip page chrome Tavily leaves in raw markdown and cap the length. */
function cleanRaw(raw: string, max = 6000): string {
  // Cut first: some pages are 100k+ chars and the regexes below are not linear.
  return truncate(
    raw
      .slice(0, max * 2)
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    max
  );
}

export async function searchTrustedWeb(
  query: string,
  ctx: ProviderContext,
  limit = 5,
  withImages = false
): Promise<{ candidates: Candidate[]; images: ImageScrapeStatus[] }> {
  const data = await tavilySearch(
    {
      query,
      max_results: limit,
      include_domains: TRUSTED_SITES,
      include_raw_content: "markdown",
      include_images: withImages,
      include_image_descriptions: withImages,
    },
    ctx
  );

  const candidates: Candidate[] = (data.results ?? []).map((r) => {
    const snippet = cleanText(r.content ?? "");
    const raw = r.raw_content ? cleanRaw(r.raw_content) : "";
    return {
      url: r.url,
      title: cleanText(r.title),
      provider: "Web",
      kind: "web", // refined from the domain in the route
      content: raw.length > snippet.length ? raw : snippet,
      summary: truncate(snippet, 400),
      // Only fetch ourselves if Tavily couldn't extract the page.
      needsFetch: raw.length < 200,
    };
  });

  const images: ImageScrapeStatus[] = (data.images ?? [])
    .map((img) => (typeof img === "string" ? { url: img } : img))
    .filter((img) => img.url)
    .slice(0, 6)
    .map((img, i) => ({
      scrapeStatus: "success" as const,
      source: {
        title: cleanText(img.title || img.description || "Related image"),
        imgUrl: img.url,
        thumbnailUrl: img.url,
        webUrl: img.url,
        summary: img.description ? cleanText(img.description) : "",
        sourceNumber: i + 1,
      },
    }));

  return { candidates, images };
}

export async function searchReddit(
  query: string,
  ctx: ProviderContext,
  limit = 3
): Promise<Candidate[]> {
  const data = await tavilySearch(
    { query, max_results: limit + 2, include_domains: ["reddit.com"] },
    ctx
  );
  return (data.results ?? [])
    .filter((r) => /reddit\.com\/r\/[^/]+\/comments\//.test(r.url))
    .slice(0, limit)
    .map((r) => {
      const snippet = cleanText(r.content ?? "");
      const sub = /reddit\.com\/(r\/[^/]+)/.exec(r.url)?.[1];
      return {
        url: r.url,
        title: cleanText(r.title).replace(/\s*:\s*r\/\w+$/, ""),
        provider: "Reddit" as const,
        kind: "community" as const,
        content: `Community discussion (anecdotal, not medical evidence): ${snippet}`,
        summary: truncate(snippet, 400),
        journal: sub ?? "Reddit",
        publicationTypes: ["Personal experiences — not medical evidence"],
      };
    });
}
