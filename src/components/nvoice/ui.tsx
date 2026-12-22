import type { ReactNode } from "react";

import { formatSignedMoney } from "@/lib/nvoice/format";
import type { InvoiceStatus } from "@/lib/nvoice/matching";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("rounded-xl border bg-card text-card-foreground shadow-card", className)}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

/** Wraps a wide table so it scrolls sideways inside its card instead of the page. */
export function TableFrame({ children }: { children: ReactNode }) {
  return <div className="-mx-5 -mb-5 overflow-hidden rounded-b-xl border-t">{children}</div>;
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-8 text-center text-sm text-muted-foreground">
        {children}
      </td>
    </tr>
  );
}

export function Difference({ value }: { value: number }) {
  return (
    <span
      className={cn(
        "font-medium tabular-nums",
        value > 0 && "text-primary",
        value < 0 && "text-destructive",
        value === 0 && "text-muted-foreground",
      )}
    >
      {formatSignedMoney(value)}
    </span>
  );
}

const STATUS: Record<InvoiceStatus, { label: string; className: string }> = {
  matched: { label: "Matched", className: "bg-success/12 text-success" },
  flagged: { label: "Flagged", className: "bg-destructive/12 text-destructive" },
  reviewed: { label: "Reviewed", className: "bg-muted text-muted-foreground" },
};

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const { label, className } = STATUS[status];
  return <Pill className={className}>{label}</Pill>;
}

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Notice({
  tone,
  children,
  onDismiss,
}: {
  tone: "success" | "alert" | "error" | "info";
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      role={tone === "error" || tone === "alert" ? "alert" : "status"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm",
        tone === "success" && "border-success/30 bg-success/10 text-success",
        tone === "alert" && "border-destructive/30 bg-destructive/10 text-destructive",
        tone === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
        tone === "info" && "border-border bg-muted text-foreground",
      )}
    >
      <div className="min-w-0">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 cursor-pointer text-xs font-semibold underline-offset-2 hover:underline"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
