// All Claude calls for the research pipeline (server-only).
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import type { HistoryTurn, SearchFocus } from "./types";

export const MODEL = process.env.MEDINA_MODEL ?? "claude-opus-5-5";

let client: Anthropic | null = null;
export function getClaude(): Anthropic {
  if (!client) {
    // Accept the SDK's standard name or the ANTHROPIC_KEY name used in .env
    const apiKey = process.env.ANTHROPIC_API_KEY ?? process.env.ANTHROPIC_KEY;
    client = new Anthropic(apiKey ? { apiKey } : {});
  }
  return client;
}

function historyBlock(history: HistoryTurn[]): string {
  if (history.length === 0) return "";
  const turns = history
    .slice(-3)
    .map(
      (t, i) =>
        `<turn index="${i + 1}">\n<question>${t.question}</question>\n<answer>${t.answer.slice(0, 1500)}</answer>\n</turn>`
    )
    .join("\n");
  return `<conversation_so_far>\n${turns}\n</conversation_so_far>\n\n`;
}

// ---------------------------------------------------------------------------
// 1. Planning: turn the question into searches for each source type
// ---------------------------------------------------------------------------

const PlanSchema = z.object({
  title: z
    .string()
    .describe("Short thread title, at most 7 words, no trailing punctuation."),
  emergency: z
    .boolean()
    .describe(
      "True only if the question describes symptoms that may need emergency care right now (e.g. chest pain, stroke signs, trouble breathing, suicidal thoughts, overdose, severe bleeding)."
    ),
  standaloneQuestion: z
    .string()
    .describe("The question rewritten to stand alone, resolving references to earlier turns."),
  webQuery: z
    .string()
    .describe("A natural search-engine query for consumer health sites like CDC, NIH or Mayo Clinic."),
  literatureQuery: z
    .string()
    .describe(
      "A PubMed keyword query: 2-5 core concepts joined with AND, synonyms grouped with OR in parentheses. No field tags."
    ),
  keywords: z
    .array(z.string())
    .describe("2-4 core keywords or short phrases for preprint servers."),
  drugNames: z
    .array(z.string())
    .describe("Generic names of any medications the question is about, else empty."),
  communityQuery: z
    .string()
    .describe(
      "Query for finding patient experiences on Reddit, or empty string if personal experiences would not help."
    ),
  wantsImages: z
    .boolean()
    .describe("True if anatomy diagrams or illustrations would clearly help."),
});

export type ResearchPlan = z.infer<typeof PlanSchema>;

export async function planResearch(
  query: string,
  history: HistoryTurn[],
  focus: SearchFocus,
  signal: AbortSignal
): Promise<ResearchPlan> {
  const fallback: ResearchPlan = {
    title: query.slice(0, 60),
    emergency: false,
    standaloneQuestion: query,
    webQuery: query,
    literatureQuery: query,
    keywords: query.split(/\s+/).slice(0, 4),
    drugNames: [],
    communityQuery: "",
    wantsImages: false,
  };

  try {
    const response = await getClaude().messages.parse(
      {
        model: MODEL,
        max_tokens: 4000,
        output_config: { effort: "low", format: zodOutputFormat(PlanSchema) },
        system:
          "You plan literature and web searches for Medina Health, a health search engine that answers questions from credible medical sources. Produce search queries that will surface high-quality evidence: clinical guidelines, systematic reviews, trials, and reputable public-health pages.",
        messages: [
          {
            role: "user",
            content: `${historyBlock(history)}<search_focus>${focus}</search_focus>\n<question>${query}</question>`,
          },
        ],
      },
      { signal }
    );
    return response.parsed_output ?? fallback;
  } catch (error) {
    if (signal.aborted) throw error;
    console.error("[claude] planning failed, using fallback plan:", error);
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// 2. Answer: stream a plain-language, cited answer
// ---------------------------------------------------------------------------

const ANSWER_SYSTEM = `You are Medina Health, an AI health search engine. You answer health questions for the general public using only the numbered sources provided, explained in plain language with citations.

How to write the answer:
- Do not begin with a title or heading (the question is already displayed). Start with a direct 1-3 sentence answer to the question. Then add detail under short "##" headings or bullet points only where it helps. Aim for roughly 200-450 words unless the question needs more.
- Write for a curious adult with no medical training. Define medical terms the first time you use them. Prefer concrete numbers (doses, durations, risk changes) when the sources give them.
- Cite every factual claim with the source number as a markdown link immediately after the sentence, in the exact form [n](url), using that source's url. Multiple citations look like [1](url1)[3](url3). Never cite a source for something it does not say, and never invent sources, numbers or URLs. Do not add a reference list at the end.
- Weigh evidence by quality: clinical guidelines, systematic reviews and meta-analyses first; then randomized trials; then observational studies; then general health websites. When sources disagree, say so and explain which evidence is stronger.
- Preprints (bioRxiv, medRxiv, arXiv) are not peer reviewed. If you use one, say so in the sentence.
- Reddit sources are personal experiences only. Never use them to support a medical fact. You may mention them briefly as what some people report, clearly framed as anecdotal.
- Ignore sources that are not relevant to the question. If the sources do not answer the question well, say what is known, what is uncertain, and that the evidence found was limited.
- End with a short "## When to see a doctor" section when symptoms, medications or conditions are involved, listing specific warning signs.
- Do not diagnose the reader or give individualized treatment decisions. For medications, stick to what labels and guidelines say and suggest checking with a pharmacist or doctor about their situation.
- If the question suggests a possible emergency, begin the answer by telling the reader to call 911 (or their local emergency number) or go to the nearest emergency department now, and for thoughts of suicide, to call or text 988 in the US. Then give the information.`;

export interface NumberedSource {
  number: number;
  url: string;
  title: string;
  label: string;
  content: string;
}

function sourcesBlock(sources: NumberedSource[]): string {
  return sources
    .map(
      (s) =>
        `<source number="${s.number}" url="${s.url}">\n<title>${s.title}</title>\n<type>${s.label}</type>\n<content>\n${s.content}\n</content>\n</source>`
    )
    .join("\n\n");
}

export async function* streamAnswer(
  question: string,
  history: HistoryTurn[],
  sources: NumberedSource[],
  signal: AbortSignal
): AsyncGenerator<string> {
  const userContent = `${historyBlock(history)}<sources>\n${
    sources.length ? sourcesBlock(sources) : "(No sources were found.)"
  }\n</sources>\n\n<question>${question}</question>`;

  const stream = getClaude().beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      // If a safety classifier declines, the API retries on a fallback model.
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: ANSWER_SYSTEM,
      messages: [{ role: "user", content: userContent }],
    },
    { signal }
  );

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }

  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") {
    yield "\n\nI wasn't able to answer this question. Please talk to a doctor or pharmacist, who can look at your specific situation.";
  } else if (final.stop_reason === "max_tokens") {
    yield "\n\n*(Answer was cut short.)*";
  }
}

// ---------------------------------------------------------------------------
// 3. Follow-up questions
// ---------------------------------------------------------------------------

const FollowUpSchema = z.object({
  questions: z
    .array(z.string())
    .describe("3-4 short follow-up questions a curious reader might ask next."),
});

export async function generateFollowUps(
  question: string,
  answer: string,
  signal: AbortSignal
): Promise<string[]> {
  try {
    const response = await getClaude().messages.parse(
      {
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "low", format: zodOutputFormat(FollowUpSchema) },
        messages: [
          {
            role: "user",
            content: `A reader asked a health search engine:\n<question>${question}</question>\n\nThey got this answer:\n<answer>${answer.slice(0, 4000)}</answer>\n\nSuggest follow-up questions they might want to search next. Each should be under 12 words and phrased as the reader would type it.`,
          },
        ],
      },
      { signal }
    );
    return response.parsed_output?.questions.slice(0, 4) ?? [];
  } catch (error) {
    if (signal.aborted) throw error;
    console.error("[claude] follow-ups failed:", error);
    return [];
  }
}
