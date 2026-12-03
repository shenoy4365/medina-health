// Streams a full Medina Health research run as newline-delimited JSON:
// plan -> search sources in parallel -> read web pages -> cited answer -> follow-ups.
import {
  generateFollowUps,
  NumberedSource,
  planResearch,
  streamAnswer,
} from "@/lib/research/claude";
import { fetchPageText } from "@/lib/research/fetch-page";
import { faviconFor, truncate } from "@/lib/research/http";
import { searchArxiv } from "@/lib/research/providers/arxiv";
import {
  hasTavilyKey,
  searchReddit,
  searchTrustedWeb,
} from "@/lib/research/providers/tavily";
import { hasMediSearchKey, searchMediSearch } from "@/lib/research/providers/medisearch";
import { searchMedlinePlus } from "@/lib/research/providers/medlineplus";
import { searchDrugLabels } from "@/lib/research/providers/openfda";
import { searchEuropePmc, searchPreprints } from "@/lib/research/providers/preprints";
import { searchPubMed } from "@/lib/research/providers/pubmed";
import { searchSemanticScholar } from "@/lib/research/providers/semantic-scholar";
import type { Candidate, ProviderContext } from "@/lib/research/providers/types";
import type {
  ProviderStatus,
  ResearchEvent,
  ResearchRequest,
  SearchFocus,
  SourceKind,
  SourceProvider,
  ImageScrapeStatus,
  WebScrapeStatus,
} from "@/lib/research/types";
import { getSourceKind, SOURCE_KIND_META } from "@/lib/sources";
import {
  groupOfProvider,
  sanitizeExcluded,
  SOURCE_GROUP_IDS,
  type SourceGroup,
} from "@/lib/research/source-groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_SOURCES = 16;
// Don't let one slow database hold up the answer.
const PROVIDER_DEADLINE_MS = 15_000;

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timed out")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

// Web results whose *kind* belongs to a dial group (see the Sources dial).
const KIND_GROUP: Partial<Record<SourceKind, SourceGroup>> = {
  research: "journals",
  preprint: "preprints",
  community: "community",
};

// Lower rank = shown (and numbered) first.
const PROVIDER_RANK: Record<SourceProvider, number> = {
  openFDA: 0,
  PubMed: 1,
  MediSearch: 1,
  MedlinePlus: 2,
  Web: 3,
  "Europe PMC": 4,
  "Semantic Scholar": 4,
  "bioRxiv / medRxiv": 5,
  arXiv: 6,
  Reddit: 7,
};

interface ProviderJob {
  name: ProviderStatus["name"];
  run?: () => Promise<Candidate[]>;
  skipNote?: string;
}

function planJobs(
  focus: SearchFocus,
  plan: Awaited<ReturnType<typeof planResearch>>,
  ctx: ProviderContext,
  onImages: (images: ImageScrapeStatus[]) => void,
  excluded: Set<SourceGroup>
): ProviderJob[] {
  const tavily = hasTavilyKey();
  const noTavily = "Add TAVILY_API_KEY to enable";
  const s2 = Boolean(process.env.SEMANTIC_SCHOLAR_API_KEY);
  const ms = hasMediSearchKey();
  const q = plan.standaloneQuestion;
  const lit = plan.literatureQuery;
  const jobs: ProviderJob[] = [];
  const add = (
    name: ProviderJob["name"],
    run: (() => Promise<Candidate[]>) | null,
    skipNote?: string
  ) => jobs.push(run ? { name, run } : { name, skipNote });

  // Trusted sites via Tavily; images come back on the same request.
  const web = (limit: number, withImages = false) =>
    tavily
      ? async () => {
          const { candidates, images } = await searchTrustedWeb(
            plan.webQuery,
            ctx,
            limit,
            withImages
          );
          if (images.length) onImages(images);
          return candidates;
        }
      : null;

  const drugs = plan.drugNames.length > 0;
  // If Reddit is the only source left on, search it even when the planner
  // didn't think community experience was relevant.
  const remaining = SOURCE_GROUP_IDS.filter((g) => !excluded.has(g));
  const onlyGroup = remaining.length === 1 ? remaining[0] : null;
  const redditQuery = plan.communityQuery || (onlyGroup === "community" ? q : "");

  switch (focus) {
    case "research":
      add("PubMed", () => searchPubMed(lit, ctx, { general: 6, evidence: 4, topJournals: 3 }));
      add("Europe PMC", () => searchEuropePmc(plan.keywords, ctx, 4));
      if (ms) add("MediSearch", () => searchMediSearch(q, ctx, { sources: ["scientificArticles"], limit: 5 }));
      if (s2) add("Semantic Scholar", () => searchSemanticScholar(q, ctx, 4));
      add("bioRxiv / medRxiv", () => searchPreprints(plan.keywords, ctx, 3));
      add("arXiv", () => searchArxiv(plan.keywords, ctx, 3));
      break;
    case "guidelines":
      add("PubMed", () => searchPubMed(lit, ctx, { general: 2, evidence: 6, topJournals: 2 }));
      add("MedlinePlus", () => searchMedlinePlus(plan.keywords, ctx, 3));
      if (ms)
        add("MediSearch", () =>
          searchMediSearch(q, ctx, {
            sources: ["internationalHealthGuidelines", "medicineGuidelines", "scientificArticles"],
            articleTypes: ["metaAnalysis", "reviews", "other"],
            limit: 5,
          })
        );
      add("Web", web(6), noTavily);
      if (drugs) add("openFDA", () => searchDrugLabels(plan.drugNames, ctx, 2));
      break;
    case "medications":
      add(
        "openFDA",
        drugs ? () => searchDrugLabels(plan.drugNames, ctx, 3) : null,
        "No specific medication detected"
      );
      add("MedlinePlus", () => searchMedlinePlus(plan.keywords, ctx, 2));
      add("PubMed", () => searchPubMed(lit, ctx, { general: 3, evidence: 2, topJournals: 1 }));
      if (ms)
        add("MediSearch", () =>
          searchMediSearch(q, ctx, { sources: ["medicineGuidelines", "scientificArticles"], limit: 4 })
        );
      add("Web", web(4), noTavily);
      break;
    default:
      add("PubMed", () => searchPubMed(lit, ctx, { general: 4, evidence: 3, topJournals: 2 }));
      add("MedlinePlus", () => searchMedlinePlus(plan.keywords, ctx, 2));
      if (ms)
        add("MediSearch", () =>
          searchMediSearch(q, ctx, {
            sources: ["scientificArticles", "internationalHealthGuidelines", "medicineGuidelines"],
            limit: 4,
          })
        );
      add("Web", web(5, plan.wantsImages), noTavily);
      add("Europe PMC", () => searchEuropePmc(plan.keywords, ctx, 2));
      if (s2) add("Semantic Scholar", () => searchSemanticScholar(plan.standaloneQuestion, ctx, 3));
      add("bioRxiv / medRxiv", () => searchPreprints(plan.keywords, ctx, 2));
      add("arXiv", () => searchArxiv(plan.keywords, ctx, 2));
      if (drugs) add("openFDA", () => searchDrugLabels(plan.drugNames, ctx, 2));
      else if (onlyGroup === "drug-labels") add("openFDA", null, "No specific medication detected");
      if (redditQuery) {
        add("Reddit", tavily ? () => searchReddit(redditQuery, ctx, 3) : null, noTavily);
      }
  }
  // Drop anything the user switched off with the Sources dial.
  return jobs.filter((job) => !excluded.has(groupOfProvider(job.name)));
}

function normTitle(t: string) {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function dedupeKeyset(c: Candidate): string[] {
  const keys = [`url:${c.url}`, `title:${normTitle(c.title)}`];
  if (c.pmid) keys.push(`pmid:${c.pmid}`);
  if (c.doi) keys.push(`doi:${c.doi.toLowerCase()}`);
  return keys;
}

function labelFor(c: Candidate): string {
  const kind = SOURCE_KIND_META[c.kind].label;
  return [
    `${kind} (${c.provider})`,
    c.journal,
    c.year,
    ...(c.publicationTypes ?? []).slice(0, 2),
  ]
    .filter(Boolean)
    .join("; ");
}

export async function POST(req: Request) {
  let body: ResearchRequest;
  try {
    body = (await req.json()) as ResearchRequest;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const query = body.query?.trim();
  if (!query) return new Response("Missing query", { status: 400 });
  const focus: SearchFocus = body.focus ?? "all";
  const excluded = new Set(sanitizeExcluded(body.excludedSources));
  const history = Array.isArray(body.history) ? body.history.slice(-3) : [];
  const signal = req.signal;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ResearchEvent) => {
        if (signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // stream already closed
        }
      };

      try {
        // 1. Plan
        const plan = await planResearch(query, history, focus, signal);
        send({
          type: "plan",
          title: body.wantTitle ? plan.title : undefined,
          emergency: plan.emergency,
          queries: [plan.literatureQuery, plan.webQuery].filter(
            (q, i, arr) => q && arr.indexOf(q) === i
          ),
        });

        // 2. Search every provider in parallel
        const ctx: ProviderContext = { signal };
        const onImages = (images: ImageScrapeStatus[]) =>
          send({ type: "images", images });
        let jobs = planJobs(focus, plan, ctx, onImages, excluded);
        // e.g. "Research" focus with journals and preprints switched off:
        // fall back to whatever sources the user still has on.
        if (focus !== "all" && !jobs.some((j) => j.run)) {
          jobs = planJobs("all", plan, ctx, onImages, excluded);
        }
        const statuses: ProviderStatus[] = jobs.map((j) => ({
          name: j.name,
          status: j.run ? "searching" : "skipped",
          count: 0,
          note: j.skipNote,
        }));
        send({ type: "providers", providers: [...statuses] });

        const candidates: Candidate[] = [];
        const seen = new Set<string>();
        const fetchState = new Map<string, WebScrapeStatus["scrapeStatus"]>();

        const ordered = () =>
          [...candidates]
            .sort((a, b) => PROVIDER_RANK[a.provider] - PROVIDER_RANK[b.provider])
            .slice(0, MAX_SOURCES);

        const toStatuses = (list: Candidate[]): WebScrapeStatus[] =>
          list.map((c, i) => ({
            scrapeStatus: fetchState.get(c.url) ?? (c.needsFetch ? "not-started" : "success"),
            source: {
              sourceNumber: i + 1,
              url: c.url,
              title: c.title,
              summary: c.summary,
              favicon: faviconFor(c.url),
              provider: c.provider,
              kind: c.kind,
              journal: c.journal,
              year: c.year,
              publicationTypes: c.publicationTypes,
              authors: c.authors,
            },
          }));

        await Promise.all(
          jobs.map(async (job, idx) => {
            if (!job.run) return;
            try {
              const found = await withDeadline(job.run(), PROVIDER_DEADLINE_MS);
              let added = 0;
              for (const c of found) {
                const keys = dedupeKeyset(c);
                if (keys.some((k) => seen.has(k))) continue;
                keys.forEach((k) => seen.add(k));
                if (c.provider === "Web") {
                  c.kind = getSourceKind(c.url);
                  // Trusted-site search can surface journal articles (e.g. PMC,
                  // NEJM) or preprints; respect the Sources dial for those too.
                  const kindGroup = KIND_GROUP[c.kind];
                  if (kindGroup && excluded.has(kindGroup)) continue;
                }
                candidates.push(c);
                added++;
              }
              statuses[idx] = { ...statuses[idx], status: "done", count: added };
            } catch (error) {
              if (signal.aborted) throw error;
              console.warn(`[research] ${job.name} failed:`, (error as Error).message);
              statuses[idx] = {
                ...statuses[idx],
                status: "error",
                note: /429/.test((error as Error).message)
                  ? "Rate-limited — an API key raises the limit"
                  : /timed out|aborted/.test((error as Error).message)
                  ? "Too slow — skipped"
                  : "Unavailable right now",
              };
            }
            send({ type: "providers", providers: [...statuses] });
            send({ type: "sources", sources: toStatuses(ordered()), done: false });
          })
        );

        const finalList = ordered();
        send({ type: "sources", sources: toStatuses(finalList), done: true });

        // 3. Read full text of web pages (papers already come with abstracts)
        await Promise.all(
          finalList
            .filter((c) => c.needsFetch)
            .map(async (c) => {
              fetchState.set(c.url, "in-progress");
              send({ type: "sources", sources: toStatuses(finalList), done: true });
              try {
                const text = await fetchPageText(c.url, signal);
                if (text) {
                  c.content = text;
                  c.summary = c.summary || truncate(text, 400);
                }
                // Fall back to the search snippet if the page blocks us.
                fetchState.set(c.url, text || c.content ? "success" : "error");
              } catch (error) {
                if (signal.aborted) throw error;
                fetchState.set(c.url, c.content ? "success" : "error");
              }
              send({ type: "sources", sources: toStatuses(finalList), done: true });
            })
        );
        send({ type: "reading_done" });

        // 4. Stream the cited answer
        const usable: NumberedSource[] = finalList
          .map((c, i) => ({ c, number: i + 1 }))
          .filter(({ c }) => fetchState.get(c.url) !== "error" && c.content.length > 0)
          .map(({ c, number }) => ({
            number,
            url: c.url,
            title: c.title,
            label: labelFor(c),
            content: c.content,
          }));

        let answer = "";
        for await (const text of streamAnswer(
          plan.standaloneQuestion || query,
          history,
          usable,
          signal
        )) {
          answer += text;
          send({ type: "answer_delta", text });
        }
        send({ type: "answer_done" });

        // 5. Follow-ups
        const followUps = await generateFollowUps(query, answer, signal);
        if (followUps.length) send({ type: "followups", queries: followUps });
      } catch (error) {
        if (!signal.aborted) {
          console.error("[research] failed:", error);
          send({
            type: "error",
            message:
              error instanceof Error && /api[_ ]?key|authentication|401/i.test(error.message)
                ? "The Claude API key is missing or invalid. Check ANTHROPIC_API_KEY in your .env file."
                : "Something went wrong while researching this question. Please try again.",
          });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
