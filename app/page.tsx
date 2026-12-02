"use client";

import { useChat } from "@/lib/chat/chat-context";
import { Check, Menu, Pencil, Plus, X } from "lucide-react";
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
import { LogoMark } from "@/components/medina/logo";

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
  const abortControllerRef = useRef<AbortController | null>(null);
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(
    null
  );
  const [editingMessageContent, setEditingMessageContent] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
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
      await generateAssistantResponse(query, signal, focus);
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
    createNewSession(true);
    setIsMobileSidebarOpen(false);
  }, [createNewSession]);

  // ⌘K / Ctrl+K starts a new thread
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        startNewThread();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [startNewThread]);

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
        onSelectSession={(id) => {
          setCurrentSessionId(id);
          setIsMobileSidebarOpen(false);
        }}
        onNewThread={startNewThread}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        {isHome ? (
          <>
            {/* Mobile top bar */}
            <div className="flex h-14 items-center gap-2 px-3 md:hidden">
              <IconButton
                title="Open menu"
                onClick={() => setIsMobileSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </IconButton>
            </div>
            <HomeView
              input={input}
              onInputChange={setInput}
              onSubmit={handleSubmit}
              focus={focus}
              onFocusChange={setFocus}
            />
          </>
        ) : (
          <>
            {/* Thread header */}
            <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-5">
              <IconButton
                title="Open menu"
                className="md:hidden"
                onClick={() => setIsMobileSidebarOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </IconButton>
              <LogoMark className="h-6 w-6 rounded-md md:hidden" />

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

              <IconButton title="New thread (⌘K)" onClick={startNewThread}>
                <Plus className="h-5 w-5" />
              </IconButton>
            </header>

            {/* Messages */}
            <div ref={scrollRef} className="scrollbar-thin flex-1 overflow-y-auto">
              <div className="mx-auto w-full max-w-3xl px-4 pb-44 sm:px-6">
                {messages.map((message, idx) => (
                  <article
                    key={idx}
                    data-message-index={idx}
                    className={cn(
                      "flex scroll-mt-16 flex-col gap-5 pt-8",
                      idx < messages.length - 1 && "border-b pb-10"
                    )}
                  >
                    {editingMessageIndex === idx ? (
                      <div className="flex flex-col gap-2 rounded-2xl border bg-card p-3 focus-within:border-primary/50">
                        <TextareaAutosize
                          autoFocus
                          className="w-full resize-none bg-transparent px-1 text-2xl font-semibold tracking-tight focus:outline-none"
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
                        <h2 className="flex-1 text-[1.75rem] font-semibold leading-tight tracking-tight sm:text-3xl">
                          {message.userMessage.content}
                        </h2>
                        <Pencil className="mt-2 h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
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
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-4 pt-12 sm:px-6">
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
                />
                <p className="mt-2 text-center text-[11px] text-muted-foreground">
                  Medina can make mistakes. Check the cited sources and talk to a
                  clinician before making health decisions.
                </p>
              </div>
            </div>
          </>
        )}
      </main>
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
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
        className
      )}
      {...props}
    />
  );
}
