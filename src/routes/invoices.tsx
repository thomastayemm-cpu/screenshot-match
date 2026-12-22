import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FileUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";

import { ConfirmButton } from "@/components/nvoice/confirm-button";
import {
  Difference,
  EmptyRow,
  Notice,
  PageIntro,
  Panel,
  StatusBadge,
  TableFrame,
} from "@/components/nvoice/ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { readInvoicePdf } from "@/lib/invoice-extract.functions";
import { formatDay, formatMoney } from "@/lib/nvoice/format";
import { useNvoice } from "@/lib/nvoice/store";

export const Route = createFileRoute("/invoices")({
  head: () => ({
    meta: [
      { title: "Invoices — nVoice" },
      {
        name: "description",
        content:
          "Upload invoice PDFs for AI to read, and see each invoice matched against the expected amount.",
      },
      { property: "og:title", content: "Invoices — nVoice" },
      {
        property: "og:description",
        content:
          "Upload invoice PDFs for AI to read, and see each invoice matched against the expected amount.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Invoices,
});

const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface UploadMessage {
  id: number;
  tone: "success" | "alert" | "error";
  title: string;
  details: string[];
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(file);
  });
}

function Invoices() {
  const { summary, addInvoice, deleteInvoice } = useNvoice();
  const readPdf = useServerFn(readInvoicePdf);
  const read = useMutation({ mutationFn: (pdfBase64: string) => readPdf({ data: { pdfBase64 } }) });
  const [messages, setMessages] = useState<UploadMessage[]>([]);
  const [reading, setReading] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(1);
  // Latest addInvoice, so several files uploaded together each see the previous one.
  const addRef = useRef(addInvoice);
  addRef.current = addInvoice;

  const push = (message: Omit<UploadMessage, "id">) =>
    setMessages((current) => [{ ...message, id: nextId.current++ }, ...current].slice(0, 6));

  const handleFiles = async (files: File[]) => {
    for (const file of files) {
      const fail = (detail: string) =>
        push({ tone: "error", title: `${file.name} wasn't added`, details: [detail] });
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        fail("Only PDF files can be uploaded.");
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        fail("This PDF is larger than 5 MB. Please upload a smaller file.");
        continue;
      }
      if (file.size === 0) {
        fail("This file is empty.");
        continue;
      }
      setReading(file.name);
      try {
        const result = await read.mutateAsync(await fileToBase64(file));
        if (!result.ok) {
          fail(result.error);
          continue;
        }
        const { amount, ...fields } = result.invoice;
        if (amount === null) {
          fail(
            "We couldn't find a total due on this PDF, so it wasn't added. Please check it's an invoice.",
          );
          continue;
        }
        const { invoice, summary: after, replaced } = addRef.current({ ...fields, amount });
        // Let React commit the new invoice before the next file is matched.
        await new Promise((resolve) => setTimeout(resolve, 0));
        const row = after.invoiceResults.find((candidate) => candidate.invoice.id === invoice.id);
        const name = invoice.invoiceNumber ?? file.name;
        const replacedNote =
          replaced.length > 0
            ? [
                `Replaced the earlier ${replaced.length === 1 ? "invoice" : "invoices"} for ${invoice.order ?? "this order"} (${replaced.map((old) => old.invoiceNumber ?? "no number").join(", ")}).`,
              ]
            : [];
        if (!row || row.issues.length === 0) {
          push({
            tone: "success",
            title: `${name} matched ${invoice.order ?? "its order"} — ${formatMoney(invoice.amount)}, no issues.`,
            details: replacedNote,
          });
        } else {
          push({
            tone: "alert",
            title: `${name} was flagged — ${row.issues.length} ${row.issues.length === 1 ? "issue" : "issues"} found.`,
            details: [
              ...row.issues.map(
                (issue) => `${issue.label}: expected ${issue.expected}, got ${issue.actual}`,
              ),
              ...replacedNote,
            ],
          });
        }
      } catch (error) {
        console.error(error);
        fail("Something went wrong while reading this PDF. Please try again.");
      }
    }
    setReading(null);
  };

  return (
    <>
      <PageIntro title="Invoices">
        Every invoice AI has read, compared with what accounting expected for its order.
      </PageIntro>

      <Panel
        title="Upload an invoice PDF"
        description="AI reads the invoice number, order number, customer, email, total due and due date. Anything it can't find is left blank, never guessed. Uploads are dated today. An invoice for an order that already has one replaces it."
      >
        <label
          htmlFor="invoice-upload"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (!reading) void handleFiles([...event.dataTransfer.files]);
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-ring ${reading ? "cursor-progress bg-muted" : "cursor-pointer hover:border-primary hover:bg-accent"}`}
        >
          {reading ? (
            <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <FileUp className="size-6 text-primary" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold" aria-live="polite">
            {reading ? `AI is reading ${reading}…` : "Choose a PDF or drop it here"}
          </span>
          <span className="text-xs text-muted-foreground">PDF only, up to 5 MB each</span>
          <input
            ref={inputRef}
            id="invoice-upload"
            type="file"
            accept="application/pdf,.pdf"
            multiple
            disabled={reading !== null}
            className="sr-only"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              if (files.length > 0) void handleFiles(files);
            }}
          />
        </label>

        {messages.length > 0 && (
          <div className="mt-4 space-y-2">
            {messages.map((message) => (
              <Notice
                key={message.id}
                tone={message.tone}
                onDismiss={() =>
                  setMessages((current) => current.filter((row) => row.id !== message.id))
                }
              >
                <p className="font-semibold">{message.title}</p>
                {message.details.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {message.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                )}
              </Notice>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="All invoices">
        <TableFrame>
          <Table className="min-w-[1180px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Invoice</TableHead>
                <TableHead>Invoice date</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead className="text-right">Expected</TableHead>
                <TableHead className="text-right">Billed</TableHead>
                <TableHead className="text-right">Difference</TableHead>
                <TableHead>Result</TableHead>
                <TableHead className="pr-5 text-right">Delete</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.invoiceResults.length === 0 && (
                <EmptyRow colSpan={11}>No invoices yet. Upload a PDF above to add one.</EmptyRow>
              )}
              {summary.invoiceResults.map((row) => (
                <TableRow key={row.invoice.id}>
                  <TableCell className="pl-5 font-medium whitespace-nowrap">
                    {row.invoice.invoiceNumber ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDay(row.invoice.invoiceDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDay(row.invoice.due)}</TableCell>
                  <TableCell className="whitespace-nowrap">{row.invoice.order ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{row.invoice.customer ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {row.invoice.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(row.appliedExpected)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(row.invoice.amount)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Difference value={row.difference} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                  </TableCell>
                  <TableCell className="pr-5 text-right">
                    <ConfirmButton
                      size="sm"
                      variant="ghost"
                      onConfirm={() => deleteInvoice(row.invoice.id)}
                      aria-label={`Delete invoice ${row.invoice.invoiceNumber ?? ""}`}
                    >
                      Delete
                    </ConfirmButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableFrame>
      </Panel>
    </>
  );
}
