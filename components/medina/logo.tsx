import { cn } from "@/lib/utils";

/** Rounded medical cross with a small "insight" spark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("h-8 w-8 shrink-0", className)}
    >
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        d="M13.25 8.5h5.5v4.75h4.75v5.5h-4.75v4.75h-5.5v-4.75H8.5v-5.5h4.75z"
        className="fill-primary-foreground"
        strokeLinejoin="round"
      />
      <circle cx="24.5" cy="7.5" r="2" className="fill-primary-foreground/80" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-serif text-[1.35rem] leading-none tracking-tight text-foreground",
        className
      )}
    >
      medina <span className="italic text-primary">health</span>
    </span>
  );
}
