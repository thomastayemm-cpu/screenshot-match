import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { ConfirmButton } from "@/components/nvoice/confirm-button";
import { Difference, EmptyRow, Notice, PageIntro, Panel, TableFrame } from "@/components/nvoice/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDay, formatMoney, isValidDay } from "@/lib/nvoice/format";
import { normalizeOrder } from "@/lib/nvoice/matching";
import { useNvoice } from "@/lib/nvoice/store";

export const Route = createFileRoute("/accounting")({
  head: () => ({
    meta: [
      { title: "Accounting — nVoice" },
      {
        name: "description",
        content:
          "Post the receivables you expect by order number and see what was billed against each one.",
      },
      { property: "og:title", content: "Accounting — nVoice" },
      {
        property: "og:description",
        content:
          "Post the receivables you expect by order number and see what was billed against each one.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Accounting,
});

const formSchema = z.object({
  order: z
    .string()
    .trim()
    .max(60, "Keep the order number under 60 characters.")
    .refine((value) => normalizeOrder(value) !== "", "Enter an order number."),
  customer: z
    .string()
    .trim()
    .min(1, "Enter the customer name.")
    .max(120, "Keep the name under 120 characters."),
  amount: z
    .string()
    .trim()
    .min(1, "Enter the expected amount.")
    .transform((value) => Number(value.replace(/[$,\s]/g, "")))
    .refine((value) => Number.isFinite(value) && value > 0, "Enter an amount greater than $0.")
    .refine((value) => value <= 1_000_000_000, "That amount is too large."),
  due: z
    .string()
    .trim()
    .refine((value) => value === "" || isValidDay(value), "Enter a valid due date."),
  email: z
    .string()
    .trim()
    .max(200, "Keep the email under 200 characters.")
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "Enter a valid email address.",
    ),
});

type Fields = "order" | "customer" | "amount" | "due" | "email";
const EMPTY: Record<Fields, string> = { order: "", customer: "", amount: "", due: "", email: "" };

function Accounting() {
  const { summary, postExpected, deleteExpected } = useNvoice();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [message, setMessage] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = formSchema.safeParse(values);
    if (!result.success) {
      const next: Partial<Record<Fields, string>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as Fields;
        next[field] ??= issue.message;
      }
      setErrors(next);
      setMessage(null);
      return;
    }
    const { order, customer, amount, due, email } = result.data;
    const outcome = postExpected({
      order,
      customer,
      amount: Math.round(amount * 100) / 100,
      due: due || null,
      email: email || null,
    });
    setErrors({});
    setValues(EMPTY);
    setMessage(
      outcome === "replaced"
        ? `Replaced the expected entry for ${order} with ${formatMoney(amount)}.`
        : `Posted ${order} for ${formatMoney(amount)}.`,
    );
  };

  const field = (
    name: Fields,
    label: string,
    props: React.ComponentProps<typeof Input>,
    optional = false,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`exp-${name}`}>
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </Label>
      <Input
        id={`exp-${name}`}
        value={values[name]}
        onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `exp-${name}-error` : undefined}
        {...props}
      />
      {errors[name] && (
        <p id={`exp-${name}-error`} className="text-xs font-medium text-destructive">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <>
      <PageIntro title="Accounting">
        Post the receivables you expect. Incoming invoices are matched to these by order number.
      </PageIntro>

      <Panel
        title="Post an expected receivable"
        description="Posting an order number that already exists replaces that entry. New entries are dated today."
      >
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {field("order", "Order number", { placeholder: "PO-2006", autoComplete: "off" })}
            {field("customer", "Customer", { placeholder: "Acme Co", autoComplete: "off" })}
            {field("amount", "Amount (USD)", {
              placeholder: "4,500",
              inputMode: "decimal",
              autoComplete: "off",
            })}
            {field("due", "Due date", { type: "date" }, true)}
            {field(
              "email",
              "Contact email",
              { type: "email", placeholder: "ap@acme.example.com", autoComplete: "off" },
              true,
            )}
          </div>
          <Button type="submit">Post expected</Button>
          {message && (
            <Notice tone="success" onDismiss={() => setMessage(null)}>
              {message}
            </Notice>
          )}
        </form>
      </Panel>

      <Panel
        title="Expected receivables"
        description="An order with no invoice counts as billed $0."
      >
        <TableFrame>
          <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead className="text-right">Expected</TableHead>
                <TableHead className="text-right">Billed</TableHead>
                <TableHead className="text-right">Difference</TableHead>
                <TableHead>Posted</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="pr-5 text-right">Delete</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.orderResults.length === 0 && (
                <EmptyRow colSpan={9}>
                  No expected receivables yet. Post one with the form above.
                </EmptyRow>
              )}
              {summary.orderResults.map((row) => (
                <TableRow key={row.entry.id}>
                  <TableCell className="pl-5 font-medium whitespace-nowrap">
                    {row.entry.order}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{row.entry.customer}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {row.entry.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(row.entry.amount)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(row.billed)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Difference value={row.difference} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDay(row.entry.posted)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDay(row.entry.due)}</TableCell>
                  <TableCell className="pr-5 text-right">
                    <ConfirmButton
                      size="sm"
                      variant="ghost"
                      onConfirm={() => deleteExpected(row.entry.id)}
                      aria-label={`Delete expected entry ${row.entry.order}`}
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

      <Panel
        title="Billed with no expected entry"
        description="Invoices that arrived for an order accounting never posted."
      >
        <TableFrame>
          <Table className="min-w-[520px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Invoice</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="pr-5 text-right">Billed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.unexpectedInvoices.length === 0 && (
                <EmptyRow colSpan={4}>Every invoice has an expected entry.</EmptyRow>
              )}
              {summary.unexpectedInvoices.map((row) => (
                <TableRow key={row.invoice.id}>
                  <TableCell className="pl-5 font-medium whitespace-nowrap">
                    {row.invoice.invoiceNumber ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{row.invoice.order ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{row.invoice.customer ?? "—"}</TableCell>
                  <TableCell className="pr-5 text-right tabular-nums">
                    {formatMoney(row.invoice.amount)}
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
