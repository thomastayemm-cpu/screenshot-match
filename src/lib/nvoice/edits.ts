import { normalizeOrder } from "./matching";
import type { Invoice } from "./types";

/**
 * Adds a new invoice. An invoice for an order that already has one replaces it
 * (in the same position), so each order keeps only its latest invoice.
 * Invoices with no order number are always added.
 */
export function placeInvoice(
  invoices: Invoice[],
  invoice: Invoice,
): { invoices: Invoice[]; replaced: Invoice[] } {
  const key = normalizeOrder(invoice.order);
  if (!key) return { invoices: [...invoices, invoice], replaced: [] };
  const replaced = invoices.filter((row) => normalizeOrder(row.order) === key);
  if (replaced.length === 0) return { invoices: [...invoices, invoice], replaced };
  const first = replaced[0];
  const next: Invoice[] = [];
  for (const row of invoices) {
    if (row === first) next.push(invoice);
    else if (!replaced.includes(row)) next.push(row);
  }
  return { invoices: next, replaced };
}
