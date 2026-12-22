import { createFileRoute } from "@tanstack/react-router";
import { Paperclip, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { InvoicePreview } from "@/components/nvoice/invoice-preview";
import { EmptyRow, Notice, PageIntro, Pill } from "@/components/nvoice/ui";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDay } from "@/lib/nvoice/format";
import { useNvoice } from "@/lib/nvoice/store";

export const Route = createFileRoute("/inbox")({
  head: () => ({
    meta: [
      { title: "Inbox — nVoice" },
      {
        name: "description",
        content: "A simulated Outlook inbox: one email per invoice, each attachment read by AI.",
      },
      { property: "og:title", content: "Inbox — nVoice" },
      {
        property: "og:description",
        content: "A simulated Outlook inbox: one email per invoice, each attachment read by AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Inbox,
});

function Inbox() {
  const { data } = useNvoice();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    if (!syncing) return;
    const timer = window.setTimeout(() => {
      setSyncing(false);
      setSynced(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [syncing]);

  const emails = [...data.invoices].sort((a, b) => b.received.localeCompare(a.received));
  const preview = data.invoices.find((invoice) => invoice.id === previewId) ?? null;

  return (
    <>
      <PageIntro title="Inbox">
        Invoices arrive by email and AI reads each attachment. This inbox is a simulation — no real
        mailbox is connected.
      </PageIntro>

      <section className="rounded-xl border border-t-4 border-t-outlook bg-card shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight break-words">
              Outlook · invoices@yourcompany.com
            </h2>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
              <span className="size-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
              Connected (simulated)
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setSynced(false);
              setSyncing(true);
            }}
            disabled={syncing}
          >
            <RefreshCw className={syncing ? "animate-spin" : ""} />
            {syncing ? "Syncing…" : "Sync inbox (0 new)"}
          </Button>
        </div>
        {synced && (
          <div className="px-5 pb-5">
            <Notice tone="info" onDismiss={() => setSynced(false)}>
              Inbox is up to date — 0 new emails.
            </Notice>
          </div>
        )}
        <div className="overflow-hidden rounded-b-xl border-t">
          <Table className="min-w-[820px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Received</TableHead>
                <TableHead>From</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Attachment</TableHead>
                <TableHead className="pr-5">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {emails.length === 0 && <EmptyRow colSpan={5}>No emails yet.</EmptyRow>}
              {emails.map((invoice) => {
                const number = invoice.invoiceNumber ?? "Invoice";
                return (
                  <TableRow key={invoice.id}>
                    <TableCell className="pl-5 whitespace-nowrap">
                      {formatDay(invoice.received)}
                    </TableCell>
                    <TableCell>
                      <span className="block font-medium whitespace-nowrap">
                        {invoice.customer ?? "Unknown sender"}
                      </span>
                      <span className="block text-xs whitespace-nowrap text-muted-foreground">
                        {invoice.email ?? "No email address"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {invoice.order
                        ? `Invoice ${number} for ${invoice.order}`
                        : `Invoice ${number}`}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setPreviewId(invoice.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                      >
                        <Paperclip className="size-3.5" aria-hidden="true" />
                        {number}.pdf
                      </button>
                    </TableCell>
                    <TableCell className="pr-5">
                      <Pill className="bg-success/12 text-success">Read by AI</Pill>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>

      <InvoicePreview invoice={preview} onClose={() => setPreviewId(null)} />
    </>
  );
}
