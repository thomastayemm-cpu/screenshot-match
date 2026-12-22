/**
 * The one shared calculation behind every screen: Dashboard, Inbox, Accounting,
 * Invoices and Alerts all read from computeSummary() so their numbers always agree.
 */
import { formatDay, formatMoney, monthKeyOf } from "./format";
import type { AppData, ExpectedEntry, Invoice } from "./types";

export type IssueType =
  "missing_order" | "no_expected" | "amount" | "customer" | "due" | "duplicate" | "no_invoice";

export const ISSUE_LABELS: Record<IssueType, string> = {
  missing_order: "Missing order number",
  no_expected: "No expected entry",
  amount: "Amount differs",
  customer: "Customer name differs",
  due: "Due date differs",
  duplicate: "Possible duplicate",
  no_invoice: "No invoice",
};

export const ISSUE_ORDER: IssueType[] = [
  "amount",
  "no_expected",
  "missing_order",
  "customer",
  "due",
  "duplicate",
  "no_invoice",
];

export interface Issue {
  type: IssueType;
  label: string;
  /** What accounting expected, already formatted for display. */
  expected: string;
  /** What actually arrived, already formatted for display. */
  actual: string;
}

export type InvoiceStatus = "matched" | "flagged" | "reviewed";

export interface InvoiceResult {
  invoice: Invoice;
  expected: ExpectedEntry | null;
  issues: Issue[];
  appliedExpected: number;
  difference: number;
  status: InvoiceStatus;
  atRisk: number;
  monthKey: string;
}

export interface OrderResult {
  entry: ExpectedEntry;
  invoices: InvoiceResult[];
  billed: number;
  difference: number;
  hasInvoice: boolean;
  /** The full expected amount when no invoice arrived and nobody reviewed it yet. */
  atRisk: number;
}

export interface AlertRow {
  key: string;
  kind: "invoice" | "no_invoice";
  /** Invoice id or expected-entry id, depending on kind. */
  targetId: string;
  invoiceLabel: string;
  order: string;
  issues: Issue[];
  atRisk: number;
  reviewed: boolean;
}

export interface MonthRow {
  monthKey: string;
  expected: number;
  billed: number;
  over: number;
  under: number;
  atRisk: number;
}

export interface Summary {
  invoiceResults: InvoiceResult[];
  orderResults: OrderResult[];
  /** Invoices with no expected entry behind them (including a missing order number). */
  unexpectedInvoices: InvoiceResult[];
  alerts: AlertRow[];
  invoicesRead: number;
  /** Invoices with no issues / all invoices; null when there are no invoices. */
  matchRate: number | null;
  openAlerts: number;
  amountAtRisk: number;
  months: MonthRow[];
  totals: Omit<MonthRow, "monthKey">;
  openIssueCounts: { type: IssueType; label: string; count: number }[];
}

/** Order numbers match ignoring case, spaces and punctuation. */
export function normalizeOrder(order: string | null | undefined): string {
  return (order ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeName(name: string | null | undefined): string {
  return (name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

const cents = (value: number) => Math.round(value * 100);
const round2 = (value: number) => Math.round(value * 100) / 100;

export function computeSummary(data: AppData): Summary {
  const expectedByOrder = new Map<string, ExpectedEntry>();
  for (const entry of data.expected) {
    const key = normalizeOrder(entry.order);
    if (key) expectedByOrder.set(key, entry);
  }

  const seenOrders = new Set<string>();
  const invoicesByOrder = new Map<string, InvoiceResult[]>();

  const invoiceResults: InvoiceResult[] = data.invoices.map((invoice) => {
    const key = normalizeOrder(invoice.order);
    const expected = key ? (expectedByOrder.get(key) ?? null) : null;
    const isFirstOnOrder = key !== "" && !seenOrders.has(key);
    const issues: Issue[] = [];
    const add = (type: IssueType, expectedText: string, actualText: string) =>
      issues.push({ type, label: ISSUE_LABELS[type], expected: expectedText, actual: actualText });

    if (!key) {
      add("missing_order", "An order number", "None on the invoice");
    } else {
      if (!expected) add("no_expected", "No entry posted", formatMoney(invoice.amount));
      if (!isFirstOnOrder) {
        add("duplicate", "One invoice per order", `${invoice.order ?? ""} already has an invoice`);
      }
    }

    if (expected) {
      if (isFirstOnOrder && cents(invoice.amount) !== cents(expected.amount)) {
        add("amount", formatMoney(expected.amount), formatMoney(invoice.amount));
      }
      if (normalizeName(invoice.customer) !== normalizeName(expected.customer)) {
        add("customer", expected.customer, invoice.customer ?? "None on the invoice");
      }
      if (expected.due && invoice.due !== expected.due) {
        add(
          "due",
          formatDay(expected.due),
          invoice.due ? formatDay(invoice.due) : "None on the invoice",
        );
      }
    }

    // Only the first invoice on an order is measured against the expected amount.
    const appliedExpected = expected && isFirstOnOrder ? expected.amount : 0;
    const difference = round2(invoice.amount - appliedExpected);
    const status: InvoiceStatus =
      issues.length === 0 ? "matched" : invoice.reviewed ? "reviewed" : "flagged";

    const result: InvoiceResult = {
      invoice,
      expected,
      issues,
      appliedExpected,
      difference,
      status,
      atRisk: status === "flagged" ? Math.abs(difference) : 0,
      // An invoice counts in the month of its matched expected entry, else its own month.
      monthKey: monthKeyOf(expected ? expected.posted : invoice.invoiceDate),
    };

    if (key) {
      seenOrders.add(key);
      const list = invoicesByOrder.get(key);
      if (list) list.push(result);
      else invoicesByOrder.set(key, [result]);
    }
    return result;
  });

  const orderResults: OrderResult[] = data.expected.map((entry) => {
    const invoices = invoicesByOrder.get(normalizeOrder(entry.order)) ?? [];
    const billed = round2(invoices.reduce((sum, row) => sum + row.invoice.amount, 0));
    const hasInvoice = invoices.length > 0;
    return {
      entry,
      invoices,
      billed,
      difference: round2(billed - entry.amount),
      hasInvoice,
      atRisk: !hasInvoice && !entry.noInvoiceReviewed ? entry.amount : 0,
    };
  });

  const alerts: AlertRow[] = [];
  for (const row of invoiceResults) {
    if (row.issues.length === 0) continue;
    alerts.push({
      key: `invoice-${row.invoice.id}`,
      kind: "invoice",
      targetId: row.invoice.id,
      invoiceLabel: row.invoice.invoiceNumber ?? "No number",
      order: row.invoice.order ?? "",
      issues: row.issues,
      atRisk: row.atRisk,
      reviewed: row.invoice.reviewed,
    });
  }
  for (const row of orderResults) {
    if (row.hasInvoice) continue;
    alerts.push({
      key: `order-${row.entry.id}`,
      kind: "no_invoice",
      targetId: row.entry.id,
      invoiceLabel: "No invoice",
      order: row.entry.order,
      issues: [
        {
          type: "no_invoice",
          label: ISSUE_LABELS.no_invoice,
          expected: formatMoney(row.entry.amount),
          actual: `${formatMoney(0)} billed`,
        },
      ],
      atRisk: row.atRisk,
      reviewed: row.entry.noInvoiceReviewed,
    });
  }

  const monthMap = new Map<string, MonthRow>();
  const monthRow = (monthKey: string) => {
    let row = monthMap.get(monthKey);
    if (!row) {
      row = { monthKey, expected: 0, billed: 0, over: 0, under: 0, atRisk: 0 };
      monthMap.set(monthKey, row);
    }
    return row;
  };
  for (const row of orderResults) {
    const month = monthRow(monthKeyOf(row.entry.posted));
    month.expected += row.entry.amount;
    if (!row.hasInvoice) {
      // An expected order with no invoice counts as billed $0, so all of it is under.
      month.under += row.entry.amount;
      month.atRisk += row.atRisk;
    }
  }
  for (const row of invoiceResults) {
    const month = monthRow(row.monthKey);
    if (row.difference > 0) month.over += row.difference;
    else month.under += -row.difference;
    month.atRisk += row.atRisk;
  }
  const months = [...monthMap.values()]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((row) => {
      const expected = round2(row.expected);
      const over = round2(row.over);
      const under = round2(row.under);
      return {
        monthKey: row.monthKey,
        expected,
        over,
        under,
        billed: round2(expected + over - under),
        atRisk: round2(row.atRisk),
      };
    });
  const totals = months.reduce(
    (sum, row) => ({
      expected: round2(sum.expected + row.expected),
      billed: round2(sum.billed + row.billed),
      over: round2(sum.over + row.over),
      under: round2(sum.under + row.under),
      atRisk: round2(sum.atRisk + row.atRisk),
    }),
    { expected: 0, billed: 0, over: 0, under: 0, atRisk: 0 },
  );

  const openAlertRows = alerts.filter((alert) => !alert.reviewed);
  const counts = new Map<IssueType, number>();
  for (const alert of openAlertRows) {
    for (const issue of alert.issues) counts.set(issue.type, (counts.get(issue.type) ?? 0) + 1);
  }

  const clean = invoiceResults.filter((row) => row.issues.length === 0).length;

  return {
    invoiceResults,
    orderResults,
    unexpectedInvoices: invoiceResults.filter((row) => row.expected === null),
    alerts,
    invoicesRead: invoiceResults.length,
    matchRate: invoiceResults.length === 0 ? null : clean / invoiceResults.length,
    openAlerts: openAlertRows.length,
    amountAtRisk: round2(alerts.reduce((sum, alert) => sum + alert.atRisk, 0)),
    months,
    totals,
    openIssueCounts: ISSUE_ORDER.map((type) => ({
      type,
      label: ISSUE_LABELS[type],
      count: counts.get(type) ?? 0,
    })).filter((row) => row.count > 0),
  };
}
