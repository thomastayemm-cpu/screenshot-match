import { addDays } from "./format";
import type { AppData, ExpectedEntry, Invoice } from "./types";

// order, month, customer, invoice, expected (null = no expected entry), billed
const ROWS: [string, number, string, string, number | null, number][] = [
  ["PO-0901", 7, "Acme Co", "INV-51", 4200, 4200],
  ["PO-0902", 7, "Globex", "INV-52", 3600, 3600],
  ["PO-0903", 8, "Initech", "INV-53", 5100, 5100],
  ["PO-0904", 8, "Hooli", "INV-54", 4100, 4100],
  ["PO-0905", 9, "Umbrella", "INV-55", 6300, 5800],
  ["PO-0906", 9, "Acme Co", "INV-56", 2300, 2300],
  ["PO-0907", 10, "Soylent Corp", "INV-57", 7400, 7400],
  ["PO-0908", 10, "Globex", "INV-58", 4000, 4000],
  ["PO-0909", 11, "Initech", "INV-59", 5900, 5300],
  ["PO-0910", 11, "Hooli", "INV-60", 4300, 4300],
  ["PO-2001", 12, "Acme Co", "INV-101", 6400, 6400],
  ["PO-2002", 12, "Globex", "INV-102", 2150, 2475],
  ["PO-2003", 12, "Initech", "INV-103", 3800, 3800],
  ["PO-2004", 12, "Soylent Corp", "INV-104", null, 1290],
  ["PO-2005", 12, "Hooli", "INV-105", 5200, 4700],
];

const pad = (value: number) => String(value).padStart(2, "0");

/** A fresh copy of the demo data, so resetting never shares objects with live state. */
export function createSampleData(): AppData {
  const expected: ExpectedEntry[] = [];
  const invoices: Invoice[] = [];

  for (const [order, month, customer, invoiceNumber, expectedAmount, billed] of ROWS) {
    const n = Number(order.slice(-1));
    const email = `ap@${(customer.split(" ")[0] ?? customer).toLowerCase()}.example.com`;
    const invoiceDate = `2026-${pad(month)}-${pad(8 + n)}`;
    const due = addDays(invoiceDate, 30);

    if (expectedAmount !== null) {
      expected.push({
        id: `exp-${order}`,
        order,
        customer,
        email,
        amount: expectedAmount,
        due,
        posted: `2026-${pad(month)}-${pad(1 + (n % 5))}`,
        noInvoiceReviewed: false,
      });
    }

    invoices.push({
      id: `inv-${invoiceNumber}`,
      invoiceNumber,
      order,
      customer,
      email,
      amount: billed,
      invoiceDate,
      due,
      received: invoiceDate,
      reviewed: false,
    });
  }

  return { expected, invoices };
}
