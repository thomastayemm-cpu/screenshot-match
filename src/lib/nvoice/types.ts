/** Dates are plain calendar days stored as "YYYY-MM-DD". */
export type DayString = string;

/** A receivable that accounting expects to be billed. */
export interface ExpectedEntry {
  id: string;
  order: string;
  customer: string;
  email: string | null;
  amount: number;
  due: DayString | null;
  posted: DayString;
  /** True once someone reviewed the "No invoice" alert for this order. */
  noInvoiceReviewed: boolean;
}

/** An invoice the AI read from an email attachment or an uploaded PDF. */
export interface Invoice {
  id: string;
  invoiceNumber: string | null;
  order: string | null;
  customer: string | null;
  email: string | null;
  amount: number;
  invoiceDate: DayString;
  due: DayString | null;
  received: DayString;
  reviewed: boolean;
}

export interface AppData {
  expected: ExpectedEntry[];
  invoices: Invoice[];
}
