import type { SourceKind, SourceProvider } from "../types";

/** A retrieved source before numbering. `content` stays on the server. */
export interface Candidate {
  url: string;
  title: string;
  provider: SourceProvider;
  kind: SourceKind;
  /** Full text given to Claude (abstract, label sections, page text). */
  content: string;
  /** Short excerpt shown in the UI. */
  summary?: string;
  journal?: string;
  year?: string;
  publicationTypes?: string[];
  authors?: string;
  doi?: string;
  pmid?: string;
  /** Web pages whose full text still needs to be fetched. */
  needsFetch?: boolean;
}

export interface ProviderContext {
  signal: AbortSignal;
}
