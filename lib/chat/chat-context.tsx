"use client";

import type { SourceGroup } from "@/lib/research/source-groups";
import {
  createContext,
  useContext,
  ReactNode,
  useState,
  Dispatch,
  SetStateAction,
  useEffect,
  useRef,
} from "react";
import { v4 as uuidv4 } from "uuid";
import { AssistantMessage, Message, Session } from "./schemas";
import type {
  HistoryTurn,
  ResearchEvent,
  ResearchRequest,
  SearchFocus,
} from "@/lib/research/types";

interface ChatContextType {
  sessions: Session[];
  setSessions: Dispatch<SetStateAction<Session[]>>;
  currentSessionId: string;
  setCurrentSessionId: Dispatch<SetStateAction<string>>;
  currentSessionTitle: string;
  setCurrentSessionTitle: Dispatch<SetStateAction<string>>;
  currentMessages: Message[];
  setCurrentMessages: Dispatch<SetStateAction<Message[]>>;
  createNewSession: (setAsCurrentSession: boolean) => void;
  clearMessages: () => void;
  generateAssistantResponse: (
    query: string,
    signal: AbortSignal,
    focus?: SearchFocus,
    excludedSources?: SourceGroup[]
  ) => Promise<void>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const STORAGE_KEY = "medina-threads-v1";
const MAX_SAVED_THREADS = 50;

function loadSavedSessions(): Session[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Session[];
    if (!Array.isArray(parsed)) return [];
    // A search interrupted by closing the tab can't resume; mark it stopped.
    return parsed.map((s) => ({
      ...s,
      messages: s.messages.map((m) => {
        const a = m.assistantMessage;
        const finished = a.followUpSearchQueries || a.error || a.stopped || a.isDoneGeneratingFinalAnswer;
        return finished
          ? m
          : {
              ...m,
              assistantMessage: {
                ...a,
                stopped: true,
                error: a.finalAnswer ? undefined : "Search stopped.",
                providers: a.providers?.map((p) =>
                  p.status === "searching" ? { ...p, status: "skipped" as const, note: "Stopped" } : p
                ),
              },
            };
      }),
    }));
  } catch {
    return [];
  }
}

function saveSessions(sessions: Session[]) {
  try {
    const keep = sessions.filter((s) => s.messages.length > 0).slice(-MAX_SAVED_THREADS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keep));
  } catch {
    // Storage full or unavailable (private mode); history just won't persist.
  }
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>("");
  const [currentSessionTitle, setCurrentSessionTitle] = useState<string>("");
  const [currentMessages, setCurrentMessages] = useState<Message[]>([]);
  // Latest messages for async callbacks that outlive a render
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = currentMessages;

  const createNewSession = (setAsCurrentSession: boolean = true) => {
    const newSession: Session = {
      id: uuidv4(),
      messages: [],
      title: "New thread",
      hasTitleBeenSet: false,
    };
    setSessions((prev) => [...prev, newSession]);
    if (setAsCurrentSession) {
      setCurrentSessionId(newSession.id);
    }
  };

  // Restore saved threads (this browser only), then start on a fresh thread.
  useEffect(() => {
    const saved = loadSavedSessions();
    if (saved.length) setSessions(saved);
    setCurrentSessionId(uuidv4());
  }, []);

  // Persist threads that have at least one question (debounced while streaming).
  useEffect(() => {
    const timer = setTimeout(() => saveSessions(sessions), 500);
    return () => clearTimeout(timer);
  }, [sessions]);

  // Load a session's data when switching to it
  useEffect(() => {
    if (currentSessionId) {
      const session = sessions.find((s) => s.id === currentSessionId);
      if (session) {
        setCurrentSessionTitle(session.title);
        setCurrentMessages(session.messages);
      } else {
        createNewSession(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSessionId]);

  // Mirror the current thread back into the sessions list
  useEffect(() => {
    setSessions((prev) =>
      prev.map((session) =>
        session.id === currentSessionId
          ? {
              id: currentSessionId,
              messages: currentMessages,
              title: currentSessionTitle,
              hasTitleBeenSet: currentMessages.length > 0,
            }
          : session
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMessages, currentSessionTitle]);

  const updateLatestAssistantMessage = (
    update:
      | Partial<AssistantMessage>
      | ((prev: AssistantMessage) => Partial<AssistantMessage>)
  ) => {
    setCurrentMessages((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = { ...next[next.length - 1] };
      const patch = typeof update === "function" ? update(last.assistantMessage) : update;
      last.assistantMessage = { ...last.assistantMessage, ...patch };
      next[next.length - 1] = last;
      return next;
    });
  };

  const clearMessages = () => setCurrentMessages([]);

  const applyEvent = (event: ResearchEvent) => {
    switch (event.type) {
      case "plan":
        if (event.title) setCurrentSessionTitle(event.title);
        updateLatestAssistantMessage({
          isDoneGeneratingSearchQueries: true,
          searchQueries: event.queries,
          emergency: event.emergency,
        });
        break;
      case "providers":
        updateLatestAssistantMessage({ providers: event.providers });
        break;
      case "sources":
        updateLatestAssistantMessage({
          processedSearchResults: event.sources,
          ...(event.done ? { isDonePerformingSearch: true } : {}),
        });
        break;
      case "reading_done":
        updateLatestAssistantMessage({
          isDonePerformingSearch: true,
          isDoneProcessingSearchResults: true,
        });
        break;
      case "images":
        updateLatestAssistantMessage({ processedImageSearchResults: event.images });
        break;
      case "answer_delta":
        updateLatestAssistantMessage((prev) => ({
          finalAnswer: (prev.finalAnswer ?? "") + event.text,
        }));
        break;
      case "answer_done":
        updateLatestAssistantMessage({ isDoneGeneratingFinalAnswer: true });
        break;
      case "followups":
        updateLatestAssistantMessage({ followUpSearchQueries: event.queries });
        break;
      case "error":
        updateLatestAssistantMessage({
          error: event.message,
          isDoneGeneratingSearchQueries: true,
          isDonePerformingSearch: true,
          isDoneProcessingSearchResults: true,
        });
        break;
    }
  };

  const generateAssistantResponse = async (
    query: string,
    signal: AbortSignal,
    focus: SearchFocus = "all",
    excludedSources: SourceGroup[] = []
  ) => {
    const previous = messagesRef.current;
    const history: HistoryTurn[] = previous
      .filter((m) => m.assistantMessage.finalAnswer)
      .slice(-3)
      .map((m) => ({
        question: m.userMessage.content,
        answer: m.assistantMessage.finalAnswer ?? "",
      }));
    const isFirst = previous.length === 0;

    setCurrentMessages((prev) => [
      ...prev,
      {
        userMessage: { content: query },
        assistantMessage: { isDoneGeneratingSearchQueries: false },
      },
    ]);
    if (isFirst) setCurrentSessionTitle(query.length > 60 ? `${query.slice(0, 57)}…` : query);

    const body: ResearchRequest = {
      query,
      focus,
      excludedSources,
      history,
      wantTitle: isFirst,
    };

    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });
      if (!res.ok || !res.body) {
        throw new Error(`Research request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline: number;
        while ((newline = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (line) applyEvent(JSON.parse(line) as ResearchEvent);
        }
      }
      if (buffer.trim()) applyEvent(JSON.parse(buffer) as ResearchEvent);
    } catch (error) {
      if (signal.aborted) {
        updateLatestAssistantMessage((prev) => ({
          stopped: true,
          isDoneGeneratingFinalAnswer: true,
          finalAnswer: prev.finalAnswer || undefined,
          error: prev.finalAnswer ? undefined : "Search stopped.",
          providers: prev.providers?.map((p) =>
            p.status === "searching" ? { ...p, status: "skipped", note: "Stopped" } : p
          ),
        }));
        return;
      }
      console.error("Error during generation:", error);
      applyEvent({
        type: "error",
        message: "Couldn't reach Medina's research service. Please try again.",
      });
    }
  };

  return (
    <ChatContext.Provider
      value={{
        sessions,
        setSessions,
        currentSessionId,
        setCurrentSessionId,
        currentSessionTitle,
        setCurrentSessionTitle,
        currentMessages,
        setCurrentMessages,
        createNewSession,
        clearMessages,
        generateAssistantResponse,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
}
