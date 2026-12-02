// Helpers for presenting sources in a health context (shared client/server).
import type { SourceKind, WebSource } from "./research/types";

export type { SourceKind };

const RESEARCH_DOMAINS = [
  "pubmed.ncbi.nlm.nih.gov",
  "pmc.ncbi.nlm.nih.gov",
  "ncbi.nlm.nih.gov",
  "nejm.org",
  "thelancet.com",
  "jamanetwork.com",
  "bmj.com",
  "nature.com",
  "science.org",
  "cell.com",
  "cochranelibrary.com",
  "cochrane.org",
  "sciencedirect.com",
  "springer.com",
  "wiley.com",
  "plos.org",
  "frontiersin.org",
  "mdpi.com",
  "academic.oup.com",
  "ahajournals.org",
  "annals.org",
  "tandfonline.com",
  "sagepub.com",
  "karger.com",
  "semanticscholar.org",
  "doi.org",
];

const PREPRINT_DOMAINS = ["biorxiv.org", "medrxiv.org", "arxiv.org"];

const CLINICAL_DOMAINS = [
  "mayoclinic.org",
  "clevelandclinic.org",
  "hopkinsmedicine.org",
  "health.harvard.edu",
  "msdmanuals.com",
  "merckmanuals.com",
  "uptodate.com",
  "mountsinai.org",
  "stanfordhealthcare.org",
  "ucsfhealth.org",
  "heart.org",
  "cancer.org",
  "diabetes.org",
  "aafp.org",
  "acog.org",
  "aap.org",
  "drugs.com",
];

const GOVERNMENT_DOMAINS = ["who.int", "nhs.uk", "europa.eu", "canada.ca"];

function matches(hostname: string, domain: string) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function getSourceKind(url: string): SourceKind {
  const host = getHostname(url);
  if (matches(host, "dailymed.nlm.nih.gov")) return "drug-label";
  if (matches(host, "reddit.com")) return "community";
  if (PREPRINT_DOMAINS.some((d) => matches(host, d))) return "preprint";
  if (RESEARCH_DOMAINS.some((d) => matches(host, d))) return "research";
  if (
    host.endsWith(".gov") ||
    host.includes(".gov.") ||
    GOVERNMENT_DOMAINS.some((d) => matches(host, d))
  )
    return "government";
  if (CLINICAL_DOMAINS.some((d) => matches(host, d))) return "clinical";
  if (host.endsWith(".edu") || host.includes(".ac.")) return "academic";
  return "web";
}

export function kindOf(source: Pick<WebSource, "url" | "kind">): SourceKind {
  return source.kind ?? getSourceKind(source.url);
}

export const SOURCE_KIND_META: Record<
  SourceKind,
  { label: string; className: string }
> = {
  research: {
    label: "Peer-reviewed",
    className:
      "bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-500/20",
  },
  preprint: {
    label: "Preprint",
    className:
      "bg-orange-500/10 text-orange-700 dark:text-orange-300 ring-orange-500/20",
  },
  government: {
    label: "Public health",
    className: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-500/20",
  },
  clinical: {
    label: "Clinical",
    className:
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20",
  },
  academic: {
    label: "Academic",
    className:
      "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-500/20",
  },
  "drug-label": {
    label: "FDA label",
    className: "bg-teal-500/10 text-teal-700 dark:text-teal-300 ring-teal-500/20",
  },
  community: {
    label: "Community",
    className: "bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-500/20",
  },
  web: {
    label: "Web",
    className: "bg-muted text-muted-foreground ring-border",
  },
};

/** e.g. "NEJM · 2021 · Randomized Controlled Trial" */
export function sourceMetaLine(source: WebSource): string {
  return [source.journal, source.year, source.publicationTypes?.[0]]
    .filter(Boolean)
    .join(" · ");
}
