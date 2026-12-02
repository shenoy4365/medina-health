"use client";

import {
  Compass,
  Home,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Waypoints,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Session } from "@/lib/chat/schemas";
import { LogoMark, Wordmark } from "./logo";
import { ThemeToggle } from "./theme-toggle";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  sessions: Session[];
  currentSessionId: string;
  isHome: boolean;
  view: "chat" | "how";
  onHowItWorks: () => void;
  /** "⌘K" on Mac, "Ctrl K" elsewhere */
  shortcutLabel: string;
  onSelectSession: (id: string) => void;
  onNewThread: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onMobileClose,
  sessions,
  currentSessionId,
  isHome,
  view,
  onHowItWorks,
  shortcutLabel,
  onSelectSession,
  onNewThread,
}: SidebarProps) {
  const threads = sessions
    .filter((s) => s.messages.length > 0)
    .toReversed();

  // On mobile the drawer is always shown expanded.
  const isCollapsed = collapsed && !mobileOpen;

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] transition-opacity md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onMobileClose}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh flex-col border-r bg-sidebar transition-[width,transform] duration-300 ease-out md:sticky md:top-0 md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          isCollapsed ? "w-[68px]" : "w-[min(18rem,85vw)] md:w-64",
          "pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
        )}
      >
        {/* Brand */}
        <div
          className={cn(
            "flex h-14 items-center",
            isCollapsed ? "justify-center" : "justify-between px-4"
          )}
        >
          <button
            type="button"
            onClick={onNewThread}
            className="flex items-center gap-2.5"
            title="Medina Health home"
          >
            <LogoMark className="h-7 w-7" />
            {!isCollapsed && <Wordmark />}
          </button>
          {!isCollapsed && (
            <>
              <button
                type="button"
                onClick={onToggleCollapsed}
                className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground md:flex"
                title="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onMobileClose}
                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary md:hidden"
                title="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* New thread */}
        <div className={cn("pb-3 pt-1", isCollapsed ? "px-3" : "px-3")}>
          <button
            type="button"
            onClick={onNewThread}
            title="New thread"
            className={cn(
              "group flex items-center rounded-full border bg-card text-sm font-medium shadow-sm transition-colors hover:border-primary/40 hover:text-primary",
              isCollapsed
                ? "h-10 w-10 justify-center mx-auto"
                : "h-10 w-full gap-2 px-4"
            )}
          >
            <Plus className="h-4 w-4" />
            {!isCollapsed && (
              <>
                <span className="flex-1 text-left">New thread</span>
                <kbd className="hidden rounded border bg-secondary px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground md:inline">
                  {shortcutLabel}
                </kbd>
              </>
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-0.5 px-3">
          <NavItem
            icon={Home}
            label="Home"
            active={view === "chat" && isHome}
            collapsed={isCollapsed}
            onClick={onNewThread}
          />
          <NavItem
            icon={Waypoints}
            label="How Medina works"
            active={view === "how"}
            collapsed={isCollapsed}
            onClick={onHowItWorks}
          />
          <NavItem
            icon={Compass}
            label="Discover"
            collapsed={isCollapsed}
            badge="Soon"
            disabled
          />
          <NavItem
            icon={Library}
            label="Library"
            collapsed={isCollapsed}
            active={view === "chat" && !isHome}
            onClick={isCollapsed ? onToggleCollapsed : undefined}
          />
        </nav>

        {/* Thread history */}
        {!isCollapsed && (
          <div className="scrollbar-thin mt-1 flex-1 overflow-y-auto px-3 pb-4">
            {threads.length === 0 ? (
              <p className="ml-9 mt-1 border-l pl-3 text-xs leading-relaxed text-muted-foreground">
                Your health questions will appear here.
              </p>
            ) : (
              <ul className="ml-[18px] flex flex-col gap-0.5 border-l pl-2">
                {threads.map((session) => (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSession(session.id)}
                      title={session.title}
                      className={cn(
                        "w-full truncate rounded-md px-2 py-2.5 text-left text-sm transition-colors hover:bg-secondary md:py-1.5 md:text-[13px]",
                        session.id === currentSessionId
                          ? "bg-secondary font-medium text-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      {session.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {isCollapsed && <div className="flex-1" />}

        {/* Footer */}
        <div
          className={cn(
            "flex flex-col gap-1 border-t p-3",
            isCollapsed && "items-center"
          )}
        >
          <ThemeToggle collapsed={isCollapsed} />
          {isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground md:flex"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          {!isCollapsed && (
            <p className="px-3 pt-1 text-[11px] leading-snug text-muted-foreground">
              Information, not diagnosis. Always consult a qualified clinician.
            </p>
          )}
        </div>
      </aside>
    </>
  );
}

function NavItem({
  icon: Icon,
  label,
  active,
  collapsed,
  onClick,
  badge,
  disabled,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  collapsed: boolean;
  onClick?: () => void;
  badge?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "flex h-11 items-center rounded-lg text-[15px] transition-colors md:h-9 md:text-sm",
        collapsed ? "w-10 justify-center mx-auto" : "w-full gap-3 px-3",
        active
          ? "font-medium text-foreground"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
        active && collapsed && "bg-secondary",
        disabled && "cursor-default opacity-60 hover:bg-transparent hover:text-muted-foreground"
      )}
    >
      <Icon className={cn("h-[18px] w-[18px]", active && "text-primary")} />
      {!collapsed && <span className="flex-1 text-left">{label}</span>}
      {!collapsed && badge && (
        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          {badge}
        </span>
      )}
    </button>
  );
}
