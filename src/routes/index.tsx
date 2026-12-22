import { createFileRoute } from "@tanstack/react-router";

import { ConfirmButton } from "@/components/nvoice/confirm-button";
import { MonthChart } from "@/components/nvoice/month-chart";
import { PageIntro, Panel, TableFrame } from "@/components/nvoice/ui";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, formatMonth } from "@/lib/nvoice/format";
import { useNvoice } from "@/lib/nvoice/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — nVoice invoice discrepancy tracker" },
      {
        name: "description",
        content:
          "See invoices read, match rate, open alerts and amount at risk, with expected vs billed by month.",
      },
      { property: "og:title", content: "Dashboard — nVoice invoice discrepancy tracker" },
      {
        property: "og:description",
        content:
          "See invoices read, match rate, open alerts and amount at risk, with expected vs billed by month.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "alert";
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p
        className={`mt-2 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${tone === "alert" ? "text-destructive" : ""}`}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Dashboard() {
  const { summary, reset } = useNvoice();
  const { months, totals, openIssueCounts } = summary;
  const maxCount = Math.max(1, ...openIssueCounts.map((row) => row.count));
  const clean = summary.invoiceResults.filter((row) => row.issues.length === 0).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageIntro title="Dashboard">
          How this year's invoices compare with what accounting expected.
        </PageIntro>
        <ConfirmButton onConfirm={reset} size="sm" confirmLabel="Click again to reset">
          Reset demo
        </ConfirmButton>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Invoices read"
          value={String(summary.invoicesRead)}
          hint="Read by AI from the inbox and uploads"
        />
        <Stat
          label="Match rate"
          value={summary.matchRate === null ? "—" : `${Math.round(summary.matchRate * 100)}%`}
          hint={`${clean} of ${summary.invoicesRead} invoices with no issues`}
        />
        <Stat
          label="Open alerts"
          value={String(summary.openAlerts)}
          hint="Unreviewed flags and orders with no invoice"
          {...(summary.openAlerts > 0 ? { tone: "alert" as const } : {})}
        />
        <Stat
          label="Amount at risk"
          value={formatMoney(summary.amountAtRisk)}
          hint="Across all open alerts"
          {...(summary.amountAtRisk > 0 ? { tone: "alert" as const } : {})}
        />
      </div>

      <Panel
        title="Expected vs billed by month"
        description="Each invoice counts in the month of the expected entry it matched."
      >
        {months.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nothing to chart yet. Post an expected receivable or upload an invoice to get started.
          </p>
        ) : (
          <>
            <MonthChart months={months} />
            <div className="mt-5">
              <TableFrame>
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Month</TableHead>
                      <TableHead className="text-right">Expected</TableHead>
                      <TableHead className="text-right">Billed</TableHead>
                      <TableHead className="text-right">Over</TableHead>
                      <TableHead className="text-right">Under</TableHead>
                      <TableHead className="pr-5 text-right">At risk</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {months.map((month) => (
                      <TableRow key={month.monthKey}>
                        <TableCell className="pl-5 font-medium whitespace-nowrap">
                          {formatMonth(month.monthKey)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(month.expected)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(month.billed)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(month.over)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(month.under)}
                        </TableCell>
                        <TableCell
                          className={`pr-5 text-right tabular-nums ${month.atRisk > 0 ? "font-semibold text-destructive" : ""}`}
                        >
                          {formatMoney(month.atRisk)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow data-testid="month-total">
                      <TableCell className="pl-5 font-bold">Total</TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatMoney(totals.expected)}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatMoney(totals.billed)}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatMoney(totals.over)}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatMoney(totals.under)}
                      </TableCell>
                      <TableCell className="pr-5 text-right font-bold tabular-nums">
                        {formatMoney(totals.atRisk)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </TableFrame>
            </div>
          </>
        )}
      </Panel>

      <Panel
        title="Open issues by type"
        description="What the open alerts are about. One invoice can have more than one issue."
      >
        {openIssueCounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No open issues — everything is matched or reviewed.
          </p>
        ) : (
          <ul className="space-y-3">
            {openIssueCounts.map((row) => (
              <li
                key={row.type}
                className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm"
              >
                <span className="truncate font-medium">{row.label}</span>
                <span className="h-3 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${(row.count / maxCount) * 100}%` }}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
