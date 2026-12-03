"use client";

import { useChat } from "@/lib/chat/chat-context";
import { Check, Menu, Pencil, Plus, Waypoints, X } from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { AiResponseView } from "@/components/ui/chat/ai-response-view";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/medina/sidebar";
import { HomeView } from "@/components/medina/home-view";
import {
  SearchComposer,
  SearchFocus,
} from "@/components/medina/search-composer";
import {
  sanitizeExcluded,
  type SourceGroup,
} from "@/lib/research/source-groups";

const SOURCES_STORAGE_KEY = "medina-sources-v1";
import { LogoMark, Wordmark } from "@/components/medina/logo";
import { HowItWorks } from "@/components/medina/how-it-works";

export default function Home() {
  const {
    currentMessages: messages,
    setCurrentMessages: setMessages,
    generateAssistantResponse,
    currentSessionTitle,
    sessions,
    setCurrentSessionId,
    currentSessionId,
    setCurrentSessionTitle,
    createNewSession,
  } = useChat();

  const [isGenerating, setIsGenerating] = useState(false);
  const [input, setInput] = useState("");
  // Which databases the research pipeline searches (see app/api/research).
  const [focus, setFocus] = useState<SearchFocus>("all");
  // Source groups switched off with the Sources dial (remembered per browser).
  const [excludedSources, setExcludedSources] = useState<SourceGroup[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(
    null
  );
  const [editingMessageContent, setEditingMessageContent] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const [view, setView] = useState<"chat" | "how">("chat");
  // Bumped to move the cursor into the home search box (⌘K, "Ask a question").
  const [focusToken, setFocusToken] = useState(0);
  const [shortcutLabel, setShortcutLabel] = useState("⌘K");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    if (!isMac) setShortcutLabel("Ctrl K");
  }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SOURCES_STORAGE_KEY);
      if (saved) setExcludedSources(sanitizeExcluded(JSON.parse(saved)));
    } catch {
      // ignore unreadable preference
    }
  }, []);

  const updateExcludedSources = (next: SourceGroup[]) => {
    setExcludedSources(next);
    try {
      localStorage.setItem(SOURCES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage unavailable (private mode) — keep it for this visit only
    }
  };
  const prevMessageCount = useRef(messages.length);

  // Reset local state when changing sessions
  useEffect(() => {
    setInput("");
    setEditingMessageIndex(null);
    setIsEditingTitle(false);
  }, [currentSessionId]);

  // Scroll the newest question into view when one is added
  useEffect(() => {
    if (messages.length > prevMessageCount.current) {
      requestAnimationFrame(() => {
        const nodes = document.querySelectorAll("[data-message-index]");
        nodes[nodes.length - 1]?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
    prevMessageCount.current = messages.length;
  }, [messages.length]);

  const cancelGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (query: string) => {
    if (!query.trim()) return;
    cancelGeneration();
    setInput("");

    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    try {
      setIsGenerating(true);
      await generateAssistantResponse(query, signal, focus, excludedSources);
    } catch (error) {
      console.log(error);
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleEditMessage = (index: number, newContent: string) => {
    if (!newContent.trim()) return;
    cancelGeneration();
    setMessages(messages.slice(0, index));
    setEditingMessageIndex(null);
    setEditingMessageContent("");
    handleSubmit(newContent);
  };

  const handleTitleEdit = () => {
    if (editedTitle.trim()) {
      setCurrentSessionTitle(editedTitle.trim());
    }
    setIsEditingTitle(false);
  };

  const startNewThread = useCallback(() => {
    cancelGeneration();
    // Already on an empty thread? Reuse it instead of piling up blank threads.
    if (messages.length > 0) createNewSession(true);
    setView("chat");
    setIsMobileSidebarOpen(false);
    setFocusToken((t) => t + 1);
  }, [createNewSession, messages.length]);

  // ⌘K (Mac) / Ctrl+K (Windows, Linux) starts a new thread from anywhere,
  // including while typing. Capture phase so inner handlers can't swallow it;
  // e.code so it works on non-QWERTY layouts.
  const startNewThreadRef = useRef(startNewThread);
  startNewThreadRef.current = startNewThread;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey &&
        (e.code === "KeyK" || e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        e.stopPropagation();
        startNewThreadRef.current();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, []);

  const isHome = !messages || messages.length === 0;

  return (
    <div className="flex h-dvh bg-background">
      <Sidebar
        collapsed={isSidebarCollapsed}
        onToggleCollapsed={() => setIsSidebarCollapsed((c) => !c)}
        mobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
        sessions={sessions}
        currentSessionId={currentSessionId}
        isHome={isHome}
        view={view}
        shortcutLabel={shortcutLabel}
        onHowItWorks={() => {
          setView("how");
          setIsMobileSidebarOpen(false);
        }}
        onSelectSession={(id) => {
          setCurrentSessionId(id);
          setView("chat");
          setIsMobileSidebarOpen(false);
        }}
        onNewThread={startNewThread}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        {view === "how" ? (
          <>
            <MobileTopBar
              onMenu={() => setIsMobileSidebarOpen(true)}
              right={
                <IconButton title={`New thread (${shortcutLabel})`} onClick={startNewThread}>
                  <Plus className="h-5 w-5" />
                </IconButton>
              }
            />
            <HowItWorks onTryIt={startNewThread} />
          </>
        ) : isHome ? (
          <>
            <MobileTopBar
              onMenu={() => setIsMobileSidebarOpen(true)}
              right={
                <IconButton title="How Medina works" onClick={() => setView("how")}>
                  <Waypoints className="h-5 w-5" />
                </IconButton>
              }
            />
            <HomeView
              input={input}
              onInputChange={setInput}
              onSubmit={handleSubmit}
              focus={focus}
              onFocusChange={setFocus}
              excludedSources={excludedSources}
              onExcludedSourcesChange={updateExcludedSources}
              focusToken={focusToken}
            />
          </>
        ) : (
          <>
            {/* Thread header */}
            <header className="sticky top-0 z-20 flex shrink-0 items-center gap-1 border-b bg-background/85 px-2 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:gap-2 sm:px-5 min-h-14">
              <IconButton
                title="Open menu"
                className="md:hidden"
                onClick={() => setIsMobileSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </IconButton>
              <LogoMark className="hidden h-6 w-6 rounded-md sm:block md:hidden" />

              <div className="flex min-w-0 flex-1 justify-center">
                {isEditingTitle ? (
                  <div className="flex w-full max-w-md items-center gap-1">
                    <input
                      value={editedTitle}
                      onChange={(e) => setEditedTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleTitleEdit();
                        else if (e.key === "Escape") setIsEditingTitle(false);
                      }}
                      onBlur={handleTitleEdit}
                      autoFocus
                      className="h-8 w-full rounded-md border bg-card px-2.5 text-sm focus:border-primary/50 focus:outline-none"
                    />
                    <IconButton title="Cancel" onMouseDown={(e) => { e.preventDefault(); setIsEditingTitle(false); }}>
                      <X className="h-4 w-4" />
                    </IconButton>
                    <IconButton title="Save" onClick={handleTitleEdit}>
                      <Check className="h-4 w-4" />
                    </IconButton>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditedTitle(currentSessionTitle);
                      setIsEditingTitle(true);
                    }}
                    className="group flex min-w-0 items-center gap-2 rounded-md px-2 py-1 text-sm font-medium hover:bg-secondary"
                    title="Rename thread"
                  >
                    <span className="truncate">{currentSessionTitle}</span>
                    <Pencil className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                )}
              </div>

              <IconButton title={`New thread (${shortcutLabel})`} onClick={startNewThread}>
                <Plus className="h-5 w-5" />
              </IconButton>
            </header>

            {/* Messages */}
            <div ref={scrollRef} className="scrollbar-thin flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(10rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-44">
                {messages.map((message, idx) => (
                  <article
                    key={idx}
                    data-message-index={idx}
                    className={cn(
                      "flex scroll-mt-16 flex-col gap-4 pt-6 sm:gap-5 sm:pt-8",
                      idx < messages.length - 1 && "border-b pb-10"
                    )}
                  >
                    {editingMessageIndex === idx ? (
                      <div className="flex flex-col gap-2 rounded-2xl border bg-card p-3 focus-within:border-primary/50">
                        <TextareaAutosize
                          autoFocus
                          className="w-full resize-none bg-transparent px-1 text-xl font-semibold tracking-tight focus:outline-none sm:text-2xl"
                          value={editingMessageContent}
                          onChange={(e) =>
                            setEditingMessageContent(e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleEditMessage(idx, editingMessageContent);
                            } else if (e.key === "Escape") {
                              setEditingMessageIndex(null);
                            }
                          }}
                          minRows={1}
                          maxRows={6}
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMessageIndex(null);
                              setEditingMessageContent("");
                            }}
                            className="h-8 rounded-full px-3 text-sm text-muted-foreground hover:bg-secondary"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleEditMessage(idx, editingMessageContent)
                            }
                            className="h-8 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
                          >
                            Search again
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="group flex w-full items-start gap-3 text-left"
                        onClick={() => {
                          setEditingMessageIndex(idx);
                          setEditingMessageContent(message.userMessage.content);
                        }}
                        title="Edit question"
                      >
                        <h2 className="flex-1 text-[1.45rem] font-semibold leading-tight tracking-tight sm:text-3xl">
                          {message.userMessage.content}
                        </h2>
                        <Pencil className="mt-1.5 h-4 w-4 shrink-0 text-muted-foreground opacity-40 transition-opacity group-hover:opacity-100 md:mt-2 md:opacity-0" />
                      </button>
                    )}

                    <AiResponseView
                      assistantMessage={message.assistantMessage}
                      isGenerating={isGenerating && idx === messages.length - 1}
                      submitFollowUpSearchQueryCallback={handleSubmit}
                    />
                  </article>
                ))}
              </div>
            </div>

            {/* Follow-up composer */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/95 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 sm:px-6 sm:pb-4 sm:pt-12">
              <div className="pointer-events-auto mx-auto w-full max-w-3xl">
                <SearchComposer
                  variant="followup"
                  value={input}
                  onChange={setInput}
                  onSubmit={handleSubmit}
                  onStop={cancelGeneration}
                  isGenerating={isGenerating}
                  focus={focus}
                  onFocusChange={setFocus}
                  excludedSources={excludedSources}
                  onExcludedSourcesChange={updateExcludedSources}
                />
                <p className="mt-2 text-center text-[11px] leading-snug text-muted-foreground">
                  Medina can make mistakes.
                  <span className="hidden sm:inline">
                    {" "}Check the cited sources and talk to a clinician before making health
                    decisions.
                  </span>
                  <span className="sm:hidden"> Check sources and see a clinician.</span>
                </p>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function MobileTopBar({ onMenu, right }: { onMenu: () => void; right?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 px-2 pt-[env(safe-area-inset-top)] md:hidden min-h-14">
      <IconButton title="Open menu" onClick={onMenu}>
        <Menu className="h-5 w-5" />
      </IconButton>
      <span className="flex items-center gap-2">
        <LogoMark className="h-6 w-6 rounded-md" />
        <Wordmark className="text-[1.2rem]" />
      </span>
      {right ?? <span className="w-10" />}
    </div>
  );
}

function IconButton({
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:h-9 md:w-9",
        className
      )}
      {...props}
    />
  );
}
