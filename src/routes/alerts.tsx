import { createFileRoute } from "@tanstack/react-router";

import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, useState } from "react";

import { AlertEditor } from "@/components/nvoice/alert-editor";
import { EmptyRow, Notice, PageIntro, Panel, Pill } from "@/components/nvoice/ui";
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
import type { AlertRow, Summary } from "@/lib/nvoice/matching";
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
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ tone: "success" | "alert"; text: string } | null>(null);

  const afterSave = (alert: AlertRow, after: Summary) => {
    const name =
      alert.kind === "invoice" ? alert.invoiceLabel : `The expected entry for ${alert.order}`;
    const still = after.alerts.find((row) => row.key === alert.key);
    if (still) {
      const count = still.issues.length;
      setSaved({
        tone: "alert",
        text: `Changes saved. ${name} is still flagged — ${count} ${count === 1 ? "issue" : "issues"} left: ${still.issues.map((issue) => issue.label).join(", ")}.`,
      });
    } else {
      setSaved({
        tone: "success",
        text:
          alert.kind === "invoice"
            ? `Changes saved. ${name} now matches what was expected, so its alert is cleared.`
            : `Changes saved. ${name} now has an invoice, so its alert is cleared.`,
      });
      setOpenKey(null);
    }
  };

  return (
    <>
      <PageIntro title="Alerts">
        Flagged invoices and expected orders with no invoice. Click an alert to open it and make
        changes. Marking one reviewed takes it out of the amount at risk but keeps it in the over
        and under history.
      </PageIntro>

      <Panel title={`${summary.openAlerts} open ${summary.openAlerts === 1 ? "alert" : "alerts"}`}>
        {saved && (
          <div className="mb-4">
            <Notice tone={saved.tone} onDismiss={() => setSaved(null)}>
              {saved.text}
            </Notice>
          </div>
        )}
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
              {alerts.map((alert) => {
                const open = openKey === alert.key;
                const toggle = () => setOpenKey(open ? null : alert.key);
                return (
                  <Fragment key={alert.key}>
                    <TableRow
                      onClick={toggle}
                      className={`cursor-pointer ${alert.reviewed ? "text-muted-foreground" : ""} ${open ? "border-b-0 bg-muted/50" : ""}`}
                    >
                      <TableCell className="pl-5 align-top font-medium whitespace-nowrap">
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={`alert-panel-${alert.key}`}
                          aria-label={`${open ? "Close" : "Open"} alert for ${alert.kind === "no_invoice" ? `order ${alert.order}` : alert.invoiceLabel}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle();
                          }}
                          className="-ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-0.5 text-left font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                        >
                          {open ? (
                            <ChevronDown
                              className="size-4 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="size-4 shrink-0 text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                          {alert.kind === "no_invoice" ? (
                            <Pill className="bg-destructive/12 text-destructive">No invoice</Pill>
                          ) : (
                            alert.invoiceLabel
                          )}
                        </button>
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
                      <TableCell
                        className="pr-5 text-right align-top"
                        onClick={(event) => event.stopPropagation()}
                      >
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
                    {open && (
                      <TableRow
                        id={`alert-panel-${alert.key}`}
                        className="bg-muted/50 hover:bg-muted/50"
                      >
                        <TableCell colSpan={5} className="p-0">
                          <div className="sticky left-0 w-[min(100%,calc(100vw-2.5rem))] p-5 pt-2">
                            <AlertEditor
                              alert={alert}
                              onSaved={(after) => afterSave(alert, after)}
                              onCancel={() => setOpenKey(null)}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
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
