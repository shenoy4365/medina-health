# Medina Health

**AI health search that answers your questions with citations from real research and trusted medical sources, in plain language.**

Ask something like *"Do GLP-1 receptor agonists reduce cardiovascular events in people without diabetes?"* or *"Does vitamin D supplementation reduce fracture risk in healthy adults?"* Medina searches PubMed, Europe PMC, preprint servers, FDA drug labels, public-health sites such as the CDC, WHO, NIH and Mayo Clinic, and (when it helps) Reddit. It ranks what it finds by strength of evidence and writes a short answer where every claim links to its source.

> Medina Health provides information, not diagnosis. It is not a substitute for a qualified clinician.

![A cited Medina Health answer on whether semaglutide reduces cardiovascular events in people without diabetes](docs/screenshots/desktop-answer.png)

---

## Screenshots

### On your phone

Medina is designed mobile-first.

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/mobile-home.png" alt="Home screen on a phone" /><br /><sub><b>Home</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile-answer.png" alt="A cited answer on a phone" /><br /><sub><b>Cited answer</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile-answer-dark.png" alt="The same answer in dark mode" /><br /><sub><b>Dark mode</b></sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/mobile-menu.png" alt="The slide-out menu with saved threads" /><br /><sub><b>Menu and saved threads</b></sub></td>
  </tr>
</table>

### On the web

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/desktop-home.png" alt="Home screen with suggested questions" /><br /><sub><b>Home:</b> ask anything, or start from a suggestion</sub></td>
    <td width="33%"><img src="docs/screenshots/desktop-researching.png" alt="Live research steps while Medina searches" /><br /><sub><b>Live research:</b> watch each database get searched</sub></td>
    <td width="33%"><img src="docs/screenshots/desktop-sources-dial.png" alt="The Sources dial with switches for each kind of source" /><br /><sub><b>Sources dial:</b> switch off journals, Reddit and more</sub></td>
  </tr>
</table>

New to Medina? Open **How Medina works** in the sidebar (or the top-right icon on a phone). It walks through the whole pipeline visually: how Claude plans the search, which databases it checks, how sources are ranked by strength of evidence, and how the cited answer is written.

---

## Features

- **Cited answers.** Every claim carries a numbered citation. Hover or tap a citation to preview the source, and open the Sources tab to see all of them.
- **Evidence-aware.** Clinical guidelines and systematic reviews rank above single studies, and single studies rank above preprints and anecdotes. Every source is labeled with what it is (*Peer-reviewed*, *Preprint*, *FDA label*, *Public health*, *Community*, and so on).
- **Live research steps.** While Medina works you can watch it plan, search each database (with per-source result counts), read pages, and write the answer.
- **Focus modes:**

  | Mode | What it searches |
  |---|---|
  | **All** | A balanced mix of every source |
  | **Research** | PubMed, Europe PMC, MediSearch, bioRxiv/medRxiv, arXiv |
  | **Guidelines** | Systematic reviews, MedlinePlus, MediSearch guidelines, trusted health sites |
  | **Medications** | FDA drug labels first, then MedlinePlus, PubMed and trusted sites |

- **Sources dial.** Switch off whole kinds of sources (Journals, Preprints, Health sites, FDA drug labels, Reddit) from the search box. The choice is remembered in your browser and applies on top of the focus mode. Web results are filtered by what they actually are too, so a PMC article from the web search disappears when Journals is off. At least one kind always stays on.
- **Follow-up questions.** Follow-ups use the previous turns as context, and each answer ends with suggested next questions.
- **Safety first.** Medina detects possible emergencies and shows an emergency banner with tap-to-call links for 911 and 988. Answers include a *"When to see a doctor"* section where relevant.
- **Threads.** Your questions are saved as threads in your browser (localStorage). Nothing is stored on a server.
- **Built mobile-first.** Includes a drawer navigation, safe-area support for notched phones, 16px inputs so iOS doesn't zoom, large touch targets, and home-screen install.
- **Extras.** Light and dark mode, ⌘K / Ctrl K for a new thread, and an in-app **"How Medina works"** page that explains the pipeline visually.

---

## How it works

Every question goes through one streaming API route, `POST /api/research`. The route sends progress back to the browser as [NDJSON](https://github.com/ndjson/ndjson-spec) events, so the UI updates live.

![Medina Health architecture: the client sends a question to /api/research; Claude plans the search; journals, preprints, health sites, FDA drug labels and Reddit are searched in parallel; results are deduped, ranked and read; Claude streams a cited answer and follow-ups back to the client as NDJSON](docs/architecture.png)

### The six steps

1. **Plan.** Claude rewrites the question so it stands on its own (using conversation history), checks for emergencies, and produces separate queries for the web, for literature databases, and for drug labels. A structured-output schema validated with Zod guarantees the shape of the plan.
2. **Search.** The focus mode decides which providers run (see `planJobs` in `app/api/research/route.ts`), minus any source groups the user switched off with the Sources dial (`lib/research/source-groups.ts`). If that leaves a focus mode with nothing to search, Medina falls back to the user's remaining sources. All of them run in parallel. Each has a 15-second deadline, so one slow API can't stall the answer. The UI shows a live status chip for each provider.
3. **Dedupe and rank.** Results are merged by URL, normalized title, PMID and DOI. They are then ordered by source type (drug labels and peer-reviewed literature first, community posts last) and capped at 16.
4. **Read.** Abstracts and TL;DRs come straight from the APIs. Sources that only return a link are fetched and converted to markdown so Claude can read the actual content.
5. **Answer.** Claude streams the answer token by token. The system prompt requires inline `[n](url)` citations, prefers stronger evidence, flags preprints and anecdotes as such, and adds a "When to see a doctor" section when relevant.
6. **Follow-ups.** A quick final call suggests related questions.

### Event stream

`/api/research` streams one JSON object per line:

| Event | Meaning |
|---|---|
| `plan` | Thread title, emergency flag, the rewritten question |
| `providers` | Which databases are being searched and their status |
| `sources` | Ranked sources, sent progressively as they arrive |
| `reading_done` | Page fetching finished |
| `images` | Related images (from Tavily) |
| `answer_delta` / `answer_done` | The streamed answer |
| `followups` | Suggested next questions |
| `error` | Something failed (shown inline, never as a blank screen) |

The client (`lib/chat/chat-context.tsx`) parses these events and updates the thread as they arrive. Pressing Stop aborts the request and freezes the research panel.

---

## Data sources

| Source | What it adds | Key |
|---|---|---|
| **PubMed** (NCBI E-utilities) | Peer-reviewed biomedical literature, with filters for Cochrane reviews, guidelines, RCTs and top journals | Optional (raises rate limit) |
| **Europe PMC** | More peer-reviewed papers with abstracts | None |
| **bioRxiv / medRxiv** (via Europe PMC) | Recent preprints, labeled as not yet peer-reviewed | None |
| **arXiv** | Quantitative and computational biology preprints | None |
| **MedlinePlus** (NIH) | Plain-language consumer health pages | None |
| **openFDA** | Official FDA drug labels (links to DailyMed) | Optional |
| **MediSearch** | Curated papers and guidelines with TL;DRs | Yes |
| **Tavily** | Search limited to trusted health sites (CDC, WHO, NIH, Mayo Clinic, Cleveland Clinic, NHS…), plus Reddit and images | Yes |
| **Semantic Scholar** | Extra academic coverage, used only when a key is set | Optional |

Every provider is optional apart from Claude. If a key is missing, that source is skipped and the UI shows why.

---

## Tech stack

- **Framework:** [Next.js 15](https://nextjs.org) (App Router) and React 19, written in TypeScript
- **AI:** [Claude](https://docs.anthropic.com) via `@anthropic-ai/sdk`, defaulting to `claude-opus-5-5`
  - Planning uses structured outputs (`messages.parse` with Zod schemas)
  - The answer is streamed, with server-side model fallback
  - Planning and follow-ups run at a lower effort setting than the answer
- **UI:** Tailwind CSS with shadcn/ui-style components (Radix primitives) and lucide-react icons; DM Sans and Instrument Serif fonts
- **Markdown:** `react-markdown` with GFM and KaTeX math
- **Parsing:** `node-html-markdown` and `node-html-parser` for reading web pages

---

## Project structure

```
app/
├── api/research/route.ts     # The research pipeline: plan → search → rank → read → answer → follow-ups
├── page.tsx                  # Main client page: home, thread view, ⌘K, mobile top bar
├── layout.tsx                # Fonts, metadata, viewport/safe-area, theme bootstrapping
└── globals.css               # Theme tokens (light/dark), mobile rules, animations

components/
├── medina/
│   ├── home-view.tsx         # Hero, suggestions, trusted-sources footer
│   ├── search-composer.tsx   # Search box + focus mode picker
│   ├── sidebar.tsx           # Navigation, thread history, mobile drawer
│   ├── how-it-works.tsx      # "How Medina works" visual explainer
│   ├── logo.tsx              # Logo mark + wordmark
│   └── theme-toggle.tsx      # Light/dark toggle
└── ui/
    ├── chat/ai-response-view.tsx  # Answer, sources, images, citations, research steps
    └── …                          # shadcn-style primitives (button, dialog, hover-card…)

lib/
├── chat/
│   ├── chat-context.tsx      # Client state, NDJSON stream handling, localStorage threads
│   └── schemas.ts            # Message / session types
├── research/
│   ├── claude.ts             # Claude calls: planResearch, streamAnswer, generateFollowUps + prompts
│   ├── fetch-page.ts         # Fetch a URL → clean markdown
│   ├── http.ts               # fetch with timeouts, errors, text helpers
│   ├── types.ts              # Shared types + the ResearchEvent stream union
│   ├── source-groups.ts      # Sources dial groups → providers (client + server)
│   └── providers/            # One file per data source
│       ├── pubmed.ts  preprints.ts  arxiv.ts  medlineplus.ts
│       ├── openfda.ts  medisearch.ts  tavily.ts  semantic-scholar.ts
│       └── types.ts          # The Candidate shape every provider returns
└── sources.ts                # Source-kind classification and labels
```

### Adding a new source

1. Create `lib/research/providers/<name>.ts` exporting a function that returns `Promise<Candidate[]>`. Use `getJson` and `fetchWithTimeout` from `lib/research/http.ts`.
2. Add the provider name to `SourceProvider` in `lib/research/types.ts`.
3. Add it to a group in `SOURCE_GROUP_PROVIDERS` (`lib/research/source-groups.ts`) so the Sources dial can switch it off.
4. Give it a rank in `PROVIDER_RANK` and register it in `planJobs` for the focus modes that should use it (both in `app/api/research/route.ts`).

---

## Getting started

**Requirements:** Node.js 20+ and an [Anthropic API key](https://console.anthropic.com).

```bash
git clone <this repo>
cd medina-health
npm install --legacy-peer-deps
cp .env.example .env     # then fill in your keys
npm run dev              # http://localhost:3000
```

### Environment variables

| Variable | Required | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | **Yes** | Claude. `ANTHROPIC_KEY` also works. |
| `TAVILY_API_KEY` | Recommended | Trusted sites, Reddit, images. Free plan: 1,000 credits/month. |
| `MEDISEARCH_API_KEY` | Recommended | First 1,000 requests free. |
| `NCBI_API_KEY` | Optional | PubMed rate limit rises from 3 to 10 requests/sec. `PUBMED_KEY` also works. |
| `OPENFDA_API_KEY` | Optional | Higher daily limit. `OPEN_FDA_API_KEY` also works. |
| `SEMANTIC_SCHOLAR_API_KEY` | Optional | Semantic Scholar is searched only when this is set. |
| `MEDINA_MODEL` | Optional | Overrides the Claude model (default `claude-opus-5-5`). |

`.env.example` has sign-up links for each key. `.env` is gitignored, so never commit real keys.

### Scripts

```bash
npm run dev     # development server
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint
```

---

## Privacy

- Threads live only in your browser's localStorage. There are no accounts and no server-side database.
- Questions are sent to Claude and to the search providers listed above in order to answer them.
- API keys stay on the server. The browser only talks to `/api/research`.

## Roadmap

- **Discover** feed of health news and new research
- Accounts with synced threads
- Better source quality scoring (study size, recency, retractions)
