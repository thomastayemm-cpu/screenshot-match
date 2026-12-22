import { createFileRoute } from "@tanstack/react-router";

import { EmptyRow, PageIntro, Panel, Pill } from "@/components/nvoice/ui";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/nvoice/format";
import { useNvoice } from "@/lib/nvoice/store";

export const Route = createFileRoute("/alerts")({
  head: () => ({
    meta: [
      { title: "Alerts — nVoice" },
      {
        name: "description",
        content:
          "Every flagged invoice and unbilled order, what's wrong with it and how much is at risk.",
      },
      { property: "og:title", content: "Alerts — nVoice" },
      {
        property: "og:description",
        content:
          "Every flagged invoice and unbilled order, what's wrong with it and how much is at risk.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Alerts,
});

function Alerts() {
  const { summary, setReviewed } = useNvoice();
  const alerts = [...summary.alerts].sort((a, b) => Number(a.reviewed) - Number(b.reviewed));

  return (
    <>
      <PageIntro title="Alerts">
        Flagged invoices and expected orders with no invoice. Marking one reviewed takes it out of
        the amount at risk but keeps it in the over and under history.
      </PageIntro>

      <Panel title={`${summary.openAlerts} open ${summary.openAlerts === 1 ? "alert" : "alerts"}`}>
        <div className="-mx-5 border-y">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Invoice</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>What's wrong</TableHead>
                <TableHead className="text-right">At risk</TableHead>
                <TableHead className="pr-5 text-right">Mark reviewed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alerts.length === 0 && (
                <EmptyRow colSpan={5}>
                  No alerts — every invoice matches what was expected.
                </EmptyRow>
              )}
              {alerts.map((alert) => (
                <TableRow key={alert.key} className={alert.reviewed ? "text-muted-foreground" : ""}>
                  <TableCell className="pl-5 align-top font-medium whitespace-nowrap">
                    {alert.kind === "no_invoice" ? (
                      <Pill className="bg-destructive/12 text-destructive">No invoice</Pill>
                    ) : (
                      alert.invoiceLabel
                    )}
                  </TableCell>
                  <TableCell className="align-top whitespace-nowrap">
                    {alert.order || "—"}
                  </TableCell>
                  <TableCell className="align-top">
                    <ul className="space-y-1.5">
                      {alert.issues.map((issue) => (
                        <li key={issue.type}>
                          <span className="block font-medium">{issue.label}</span>
                          <span className="block text-xs text-muted-foreground">
                            Expected: {issue.expected} · Actual: {issue.actual}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                  <TableCell
                    className={`text-right align-top tabular-nums ${alert.atRisk > 0 ? "font-semibold text-destructive" : ""}`}
                  >
                    {formatMoney(alert.atRisk)}
                  </TableCell>
                  <TableCell className="pr-5 text-right align-top">
                    {alert.reviewed ? (
                      <span className="inline-flex items-center gap-2">
                        <Pill className="bg-muted text-muted-foreground">Reviewed</Pill>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setReviewed(alert.kind, alert.targetId, false)}
                        >
                          Reopen
                        </Button>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReviewed(alert.kind, alert.targetId, true)}
                      >
                        Mark reviewed
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="-mx-5 -mb-5 flex items-center justify-between gap-4 rounded-b-xl border-t bg-muted/50 px-5 py-4">
          <span className="text-sm font-semibold">Total at risk</span>
          <span className="text-xl font-bold tabular-nums" data-testid="total-at-risk">
            {formatMoney(summary.amountAtRisk)}
          </span>
        </div>
      </Panel>
    </>
  );
}
