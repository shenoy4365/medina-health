// FDA drug labels via openFDA (free; OPENFDA_API_KEY optional for higher limits).
// Links point to the same label on DailyMed (NIH).
import { cleanText, getJson, truncate } from "../http";
import type { Candidate, ProviderContext } from "./types";

interface LabelResult {
  set_id?: string;
  effective_time?: string;
  openfda?: { generic_name?: string[]; brand_name?: string[] };
  [section: string]: unknown;
}

const SECTIONS: [string, string][] = [
  ["boxed_warning", "Boxed warning"],
  ["indications_and_usage", "Uses"],
  ["dosage_and_administration", "Dosage"],
  ["warnings", "Warnings"],
  ["warnings_and_cautions", "Warnings and precautions"],
  ["do_not_use", "Do not use"],
  ["ask_doctor", "Ask a doctor before use"],
  ["stop_use", "Stop use"],
  ["drug_interactions", "Drug interactions"],
  ["contraindications", "Contraindications"],
  ["adverse_reactions", "Side effects"],
  ["pregnancy_or_breast_feeding", "Pregnancy / breastfeeding"],
];

async function labelFor(drug: string, ctx: ProviderContext): Promise<Candidate | null> {
  const name = drug.replace(/"/g, "").trim().toLowerCase();
  if (!name) return null;
  const p = new URLSearchParams({
    search: `openfda.generic_name:"${name}"`,
    limit: "10",
  });
  const key = process.env.OPENFDA_API_KEY ?? process.env.OPEN_FDA_API_KEY;
  if (key) p.set("api_key", key);

  let data: { results?: LabelResult[] };
  try {
    data = await getJson(`https://api.fda.gov/drug/label.json?${p}`, {
      signal: ctx.signal,
    });
  } catch (e) {
    if (ctx.signal.aborted) throw e;
    return null; // 404 = no label for that name
  }
  // The search is fuzzy (e.g. "creatine" also matches multi-ingredient
  // homeopathic products), so keep only labels whose generic name is this
  // drug alone or a simple combination of 1-2 ingredients, preferring exact.
  const ingredientsOf = (l: LabelResult) =>
    (l.openfda?.generic_name?.[0] ?? "")
      .toLowerCase()
      .split(/,|\band\b|\//)
      .map((x) => x.trim())
      .filter(Boolean);
  const label = (data.results ?? [])
    .map((l) => ({ l, parts: ingredientsOf(l) }))
    .filter(({ parts }) => parts.length > 0 && parts.length <= 2)
    .filter(({ parts }) => parts.some((p) => p === name || p.startsWith(`${name} `)))
    .sort((a, b) => a.parts.length - b.parts.length)[0]?.l;
  if (!label) return null;

  const parts: string[] = [];
  for (const [key, heading] of SECTIONS) {
    const value = label[key];
    if (Array.isArray(value) && value.length) {
      parts.push(`${heading}: ${truncate(cleanText(String(value[0])), 900)}`);
    }
  }
  if (parts.length === 0) return null;

  const generic = label.openfda?.generic_name?.[0] ?? drug;
  const brand = label.openfda?.brand_name?.[0];
  const year = label.effective_time?.slice(0, 4);

  return {
    url: label.set_id
      ? `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${label.set_id}`
      : `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(name)}`,
    title: `${generic.toLowerCase()}${brand ? ` (${brand})` : ""} — FDA drug label`,
    provider: "openFDA",
    kind: "drug-label",
    content: truncate(parts.join("\n"), 5000),
    summary: truncate(parts.slice(0, 2).join(" "), 500),
    journal: "FDA label via DailyMed",
    year,
  };
}

export async function searchDrugLabels(
  drugs: string[],
  ctx: ProviderContext,
  limit = 3
): Promise<Candidate[]> {
  const results = await Promise.all(drugs.slice(0, limit).map((d) => labelFor(d, ctx)));
  return results.filter((r): r is Candidate => r !== null);
}
