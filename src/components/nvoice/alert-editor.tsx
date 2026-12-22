import { useState, type ComponentProps, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidDay } from "@/lib/nvoice/format";
import { normalizeOrder, type AlertRow, type Summary } from "@/lib/nvoice/matching";
import { useNvoice } from "@/lib/nvoice/store";

type Fields = "invoiceNumber" | "order" | "customer" | "email" | "amount" | "due";

const text = (max: number, label: string) =>
  z.string().trim().max(max, `Keep the ${label} under ${max} characters.`);

const baseSchema = z.object({
  invoiceNumber: text(60, "invoice number"),
  order: text(60, "order number"),
  customer: text(120, "name"),
  email: text(200, "email").refine(
    (value) => value === "" || z.email().safeParse(value).success,
    "Enter a valid email address.",
  ),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount.")
    .transform((value) => Number(value.replace(/[$,\s]/g, "")))
    .refine((value) => Number.isFinite(value) && value >= 0, "Enter a valid amount.")
    .refine((value) => value <= 1_000_000_000, "That amount is too large."),
  due: z
    .string()
    .trim()
    .refine((value) => value === "" || isValidDay(value), "Enter a valid due date."),
});

/** The edit form shown when an alert row is expanded. */
export function AlertEditor({
  alert,
  onSaved,
  onCancel,
}: {
  alert: AlertRow;
  onSaved: (after: Summary) => void;
  onCancel: () => void;
}) {
  const { data, updateInvoice, updateExpected } = useNvoice();
  const invoice =
    alert.kind === "invoice" ? data.invoices.find((row) => row.id === alert.targetId) : undefined;
  const entry =
    alert.kind === "no_invoice"
      ? data.expected.find((row) => row.id === alert.targetId)
      : undefined;
  const source = invoice ?? entry;

  const [values, setValues] = useState<Record<Fields, string>>(() => ({
    invoiceNumber: invoice?.invoiceNumber ?? "",
    order: source?.order ?? "",
    customer: source?.customer ?? "",
    email: source?.email ?? "",
    amount: source ? String(source.amount) : "",
    due: source?.due ?? "",
  }));
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});

  if (!source) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = baseSchema.safeParse(values);
    const next: Partial<Record<Fields, string>> = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0] as Fields;
        next[field] ??= issue.message;
      }
    }
    if (entry) {
      // Expected entries need an order number, a customer and a real amount.
      const key = normalizeOrder(values.order);
      if (!key) next.order ??= "Enter an order number.";
      else if (
        data.expected.some((row) => row.id !== entry.id && normalizeOrder(row.order) === key)
      )
        next.order ??= "Another expected entry already uses this order number.";
      if (!values.customer.trim()) next.customer ??= "Enter the customer name.";
      if (result.success && result.data.amount <= 0)
        next.amount ??= "Enter an amount greater than $0.";
    }
    if (!result.success || Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    const { invoiceNumber, order, customer, email, due } = result.data;
    const amount = Math.round(result.data.amount * 100) / 100;
    setErrors({});
    if (invoice) {
      onSaved(
        updateInvoice(invoice.id, {
          invoiceNumber: invoiceNumber || null,
          order: order || null,
          customer: customer || null,
          email: email || null,
          amount,
          due: due || null,
        }),
      );
    } else if (entry) {
      onSaved(
        updateExpected(entry.id, {
          order,
          customer,
          amount,
          due: due || null,
          email: email || null,
        }),
      );
    }
  };

  const field = (name: Fields, label: string, props: ComponentProps<typeof Input> = {}) => {
    const id = `edit-${alert.key}-${name}`;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          value={values[name]}
          onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? `${id}-error` : undefined}
          autoComplete="off"
          className="bg-background"
          {...props}
        />
        {errors[name] && (
          <p id={`${id}-error`} className="text-xs font-medium text-destructive">
            {errors[name]}
          </p>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-foreground">
          {invoice ? "Edit this invoice" : "Edit this expected entry"}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {invoice
            ? "Correct what was read from the invoice. It is checked against the expected entry again when you save."
            : "No invoice has arrived for this order. Correct the expected entry here; it is checked again when you save."}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {invoice && field("invoiceNumber", "Invoice number")}
        {field("order", "Order number")}
        {field("customer", "Customer")}
        {field("amount", invoice ? "Total due (USD)" : "Expected amount (USD)", {
          inputMode: "decimal",
        })}
        {field("due", "Due date", { type: "date" })}
        {field("email", "Contact email", { type: "email" })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          Save changes
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
