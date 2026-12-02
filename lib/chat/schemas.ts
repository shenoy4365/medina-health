import type {
  ImageScrapeStatus,
  ProviderStatus,
  WebScrapeStatus,
} from "@/lib/research/types";

export interface UserMessage {
  content: string;
}

export interface AssistantMessage {
  // Planning
  searchQueries?: string[];
  isDoneGeneratingSearchQueries?: boolean;
  emergency?: boolean;

  // Searching
  providers?: ProviderStatus[];
  isDonePerformingSearch?: boolean;
  processedSearchResults?: WebScrapeStatus[];

  // Reading
  isDoneProcessingSearchResults?: boolean;

  // Images
  processedImageSearchResults?: ImageScrapeStatus[];

  // Answer
  finalAnswer?: string;
  isDoneGeneratingFinalAnswer?: boolean;

  // Follow-ups
  followUpSearchQueries?: string[];

  error?: string;
  stopped?: boolean;
}

export interface Message {
  userMessage: UserMessage;
  assistantMessage: AssistantMessage;
}

export interface Session {
  id: string;
  messages: Message[];
  title: string;
  hasTitleBeenSet: boolean;
}
