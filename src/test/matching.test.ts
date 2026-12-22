import { describe, expect, it } from "vitest";

import { placeInvoice } from "@/lib/nvoice/edits";
import { formatDay, formatMoney, formatSignedMoney } from "@/lib/nvoice/format";
import { computeSummary, normalizeOrder } from "@/lib/nvoice/matching";
import { createSampleData } from "@/lib/nvoice/sample";
import type { Invoice } from "@/lib/nvoice/types";

const invoice = (over: Partial<Invoice>): Invoice => ({
  id: "x",
  invoiceNumber: "INV-X",
  order: "PO-2001",
  customer: "Acme Co",
  email: null,
  amount: 100,
  invoiceDate: "2026-12-20",
  due: "2027-01-08",
  received: "2026-12-20",
  reviewed: false,
  ...over,
});

describe("sample data checks from the brief", () => {
  const summary = computeSummary(createSampleData());

  it("reads 15 invoices with a 67% match rate", () => {
    expect(summary.invoicesRead).toBe(15);
    expect(Math.round((summary.matchRate ?? 0) * 100)).toBe(67);
  });

  it("has 5 open alerts and $3,215 at risk", () => {
    expect(summary.openAlerts).toBe(5);
    expect(summary.amountAtRisk).toBe(3215);
  });

  it("totals expected $64,750, billed $64,765, over $1,615, under $1,600", () => {
    expect(summary.totals).toEqual({
      expected: 64750,
      billed: 64765,
      over: 1615,
      under: 1600,
      atRisk: 3215,
    });
  });

  it("keeps billed = expected + over - under in every month", () => {
    for (const month of summary.months) {
      expect(month.billed).toBe(month.expected + month.over - month.under);
    }
  });
});

describe("matching rules", () => {
  it("matches order numbers ignoring case, spaces and punctuation", () => {
    expect(normalizeOrder(" po 2001. ")).toBe(normalizeOrder("PO-2001"));
    const data = createSampleData();
    data.invoices = [invoice({ order: "po 2001", amount: 6400 })];
    expect(computeSummary(data).invoiceResults[0]?.issues).toEqual([]);
  });

  it("flags a missing order number and an order with no expected entry", () => {
    const data = createSampleData();
    data.invoices = [invoice({ id: "a", order: null }), invoice({ id: "b", order: "PO-9999" })];
    const [a, b] = computeSummary(data).invoiceResults;
    expect(a?.issues.map((issue) => issue.type)).toEqual(["missing_order"]);
    expect(b?.issues.map((issue) => issue.type)).toEqual(["no_expected"]);
    expect(b?.difference).toBe(100);
  });

  it("flags customer and due date differences", () => {
    const data = createSampleData();
    data.invoices = [invoice({ amount: 6400, customer: "Acme Corp", due: "2027-02-01" })];
    expect(computeSummary(data).invoiceResults[0]?.issues.map((issue) => issue.type)).toEqual([
      "customer",
      "due",
    ]);
  });

  it("ignores the due date when the expected entry has none", () => {
    const data = createSampleData();
    data.expected = data.expected.map((entry) => ({ ...entry, due: null }));
    data.invoices = [invoice({ amount: 6400, due: "2027-02-01" })];
    expect(computeSummary(data).invoiceResults[0]?.issues).toEqual([]);
  });

  it("applies the expected amount only to the first invoice on an order", () => {
    const data = createSampleData();
    data.invoices = [invoice({ id: "a", amount: 6400 }), invoice({ id: "b", amount: 6400 })];
    const [first, second] = computeSummary(data).invoiceResults;
    expect(first?.difference).toBe(0);
    expect(second?.issues.map((issue) => issue.type)).toEqual(["duplicate"]);
    expect(second?.appliedExpected).toBe(0);
    expect(second?.difference).toBe(6400);
  });

  it("counts an expected order with no invoice as under, at risk and an open alert", () => {
    const data = createSampleData();
    data.invoices = data.invoices.filter((row) => row.order !== "PO-2001");
    const summary = computeSummary(data);
    expect(summary.openAlerts).toBe(6);
    expect(summary.amountAtRisk).toBe(3215 + 6400);
    expect(summary.totals.under).toBe(1600 + 6400);
    expect(summary.alerts.some((alert) => alert.invoiceLabel === "No invoice")).toBe(true);
  });

  it("removes a reviewed invoice from at risk but keeps its over/under history", () => {
    const data = createSampleData();
    data.invoices = data.invoices.map((row) =>
      row.invoiceNumber === "INV-102" ? { ...row, reviewed: true } : row,
    );
    const summary = computeSummary(data);
    expect(summary.amountAtRisk).toBe(3215 - 325);
    expect(summary.openAlerts).toBe(4);
    expect(summary.totals.over).toBe(1615);
  });
});

describe("a new invoice for an order that already has one", () => {
  it("replaces the current invoice and updates the status", () => {
    const data = createSampleData();
    const before = computeSummary(data);
    const old = before.invoiceResults.find((row) => row.invoice.invoiceNumber === "INV-102");
    expect(old?.status).toBe("flagged");
    const expected = old?.expected;
    if (!old || !expected) throw new Error("sample data changed");

    const placed = placeInvoice(
      data.invoices,
      invoice({
        id: "new",
        invoiceNumber: "INV-900",
        order: expected.order.toLowerCase(),
        customer: expected.customer,
        amount: expected.amount,
        due: expected.due,
      }),
    );
    expect(placed.replaced.map((row) => row.invoiceNumber)).toEqual(["INV-102"]);
    expect(placed.invoices).toHaveLength(data.invoices.length);

    const after = computeSummary({ ...data, invoices: placed.invoices });
    expect(after.invoiceResults.some((row) => row.invoice.invoiceNumber === "INV-102")).toBe(false);
    expect(after.invoiceResults.find((row) => row.invoice.id === "new")?.status).toBe("matched");
    expect(after.openAlerts).toBe(before.openAlerts - 1);
    expect(after.amountAtRisk).toBe(3215 - 325);
  });

  it("adds an invoice with no order number without replacing anything", () => {
    const data = createSampleData();
    const placed = placeInvoice(data.invoices, invoice({ id: "new", order: null }));
    expect(placed.replaced).toEqual([]);
    expect(placed.invoices).toHaveLength(data.invoices.length + 1);
  });
});

describe("formatting", () => {
  it("shows USD with cents only when needed, and dates like Dec 10, 2026", () => {
    expect(formatMoney(3215)).toBe("$3,215");
    expect(formatMoney(980.5)).toBe("$980.50");
    expect(formatSignedMoney(-500)).toBe("-$500");
    expect(formatSignedMoney(325)).toBe("+$325");
    expect(formatDay("2026-12-10")).toBe("Dec 10, 2026");
  });
});
