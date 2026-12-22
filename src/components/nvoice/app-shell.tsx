import { Link } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { useNvoice } from "@/lib/nvoice/store";

const THEME_KEY = "nvoice-theme";

/** Runs before first paint so the saved (or system) theme never flashes. */
export const themeScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.classList.toggle('dark',t==='dark')}catch(e){}})()`;

function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // Theme still applies for this visit.
    }
    setDark(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-header-foreground/30 bg-header-foreground/10 px-3 text-sm font-medium text-header-foreground transition-colors hover:bg-header-foreground/20 focus-visible:ring-2 focus-visible:ring-header-foreground focus-visible:outline-hidden"
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      <span className="hidden sm:inline">{dark ? "Light" : "Dark"}</span>
    </button>
  );
}

const tabClass =
  "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";
const activeTabClass =
  "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground";

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, summary } = useNvoice();
  const active = { className: activeTabClass };
  const exact = { exact: true };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-header-gradient text-header-foreground">
        <div className="mx-auto grid max-w-[960px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-6 sm:px-6 sm:py-8">
          <div className="min-w-0">
            <p className="text-3xl font-extrabold tracking-tight sm:text-4xl">nVoice</p>
            <p className="mt-1 text-sm text-header-foreground/80">
              Invoice discrepancy tracker — expected vs billed, matched by order number.
            </p>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <nav
        aria-label="Sections"
        className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-[960px] gap-1 overflow-x-auto px-4 py-2 sm:px-6">
          <Link to="/" className={tabClass} activeProps={active} activeOptions={exact}>
            Dashboard
          </Link>
          <Link to="/inbox" className={tabClass} activeProps={active}>
            Inbox
          </Link>
          <Link to="/accounting" className={tabClass} activeProps={active}>
            Accounting
          </Link>
          <Link to="/invoices" className={tabClass} activeProps={active}>
            Invoices
          </Link>
          <Link to="/alerts" className={tabClass} activeProps={active}>
            Alerts
            {ready && (
              <span
                aria-label={`${summary.openAlerts} open alerts`}
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs leading-5 font-bold text-destructive-foreground"
              >
                {summary.openAlerts}
              </span>
            )}
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-[960px] space-y-5 px-4 py-6 sm:px-6">
        {ready ? (
          children
        ) : (
          <div aria-busy="true" aria-label="Loading your data" className="space-y-5">
            <div className="h-24 animate-pulse rounded-xl bg-muted" />
            <div className="h-72 animate-pulse rounded-xl bg-muted" />
          </div>
        )}
      </main>
    </div>
  );
}
