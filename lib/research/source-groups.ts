// Source groups the user can switch off with the "Sources" dial in the search box.
// Shared by the client (UI + saved preference) and the research route (filtering).
import type { SourceProvider } from "./types";

export type SourceGroup =
  | "journals"
  | "preprints"
  | "health-sites"
  | "drug-labels"
  | "community";

export const SOURCE_GROUP_IDS: SourceGroup[] = [
  "journals",
  "preprints",
  "health-sites",
  "drug-labels",
  "community",
];

export const SOURCE_GROUP_PROVIDERS: Record<SourceGroup, SourceProvider[]> = {
  journals: ["PubMed", "Europe PMC", "MediSearch", "Semantic Scholar"],
  preprints: ["bioRxiv / medRxiv", "arXiv"],
  "health-sites": ["MedlinePlus", "Web"],
  "drug-labels": ["openFDA"],
  community: ["Reddit"],
};

export function groupOfProvider(provider: SourceProvider): SourceGroup {
  for (const id of SOURCE_GROUP_IDS) {
    if (SOURCE_GROUP_PROVIDERS[id].includes(provider)) return id;
  }
  return "health-sites";
}

/** Drops unknown values and never lets every group be excluded. */
export function sanitizeExcluded(value: unknown): SourceGroup[] {
  if (!Array.isArray(value)) return [];
  const excluded = SOURCE_GROUP_IDS.filter((id) => value.includes(id));
  return excluded.length >= SOURCE_GROUP_IDS.length ? [] : excluded;
}
