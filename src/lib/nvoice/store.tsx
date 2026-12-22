import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { placeInvoice } from "./edits";
import { today } from "./format";
import { computeSummary, normalizeOrder, type Summary } from "./matching";
import { createSampleData } from "./sample";
import type { AppData, ExpectedEntry, Invoice } from "./types";

const STORAGE_KEY = "nvoice-data-v1";

export interface ExpectedInput {
  order: string;
  customer: string;
  amount: number;
  due: string | null;
  email: string | null;
}

export type NewInvoice = Pick<
  Invoice,
  "invoiceNumber" | "order" | "customer" | "email" | "amount" | "due"
>;

export type InvoiceEdit = NewInvoice;

interface Store {
  /** False until the browser's saved data has been loaded. */
  ready: boolean;
  data: AppData;
  summary: Summary;
  postExpected: (input: ExpectedInput) => "added" | "replaced";
  deleteExpected: (id: string) => void;
  /** An invoice for an order that already has one replaces it. */
  addInvoice: (input: NewInvoice) => { invoice: Invoice; summary: Summary; replaced: Invoice[] };
  /** Saves edits to an invoice, reopens it for matching and returns the new numbers. */
  updateInvoice: (id: string, input: InvoiceEdit) => Summary;
  /** Saves edits to an expected entry, reopens it and returns the new numbers. */
  updateExpected: (id: string, input: ExpectedInput) => Summary;
  deleteInvoice: (id: string) => void;
  setReviewed: (kind: "invoice" | "no_invoice", id: string, reviewed: boolean) => void;
  reset: () => void;
}

const StoreContext = createContext<Store | null>(null);

function isAppData(value: unknown): value is AppData {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { expected?: unknown; invoices?: unknown };
  return Array.isArray(candidate.expected) && Array.isArray(candidate.invoices);
}

export function NvoiceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(createSampleData);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (isAppData(parsed)) setData(parsed);
      }
    } catch {
      // Unreadable saved data: keep the sample data.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage is full or blocked: the app keeps working for this visit.
    }
  }, [data, ready]);

  const summary = useMemo(() => computeSummary(data), [data]);

  const postExpected = useCallback<Store["postExpected"]>(
    (input) => {
      const key = normalizeOrder(input.order);
      const exists = data.expected.some((entry) => normalizeOrder(entry.order) === key);
      const entry: ExpectedEntry = {
        id: crypto.randomUUID(),
        order: input.order.trim(),
        customer: input.customer.trim(),
        email: input.email,
        amount: input.amount,
        due: input.due,
        posted: today(),
        noInvoiceReviewed: false,
      };
      setData((current) => {
        const index = current.expected.findIndex((row) => normalizeOrder(row.order) === key);
        const expected =
          index === -1
            ? [...current.expected, entry]
            : current.expected.map((row, i) => (i === index ? entry : row));
        return { ...current, expected };
      });
      return exists ? "replaced" : "added";
    },
    [data.expected],
  );

  const deleteExpected = useCallback<Store["deleteExpected"]>((id) => {
    setData((current) => ({
      ...current,
      expected: current.expected.filter((row) => row.id !== id),
    }));
  }, []);

  const addInvoice = useCallback<Store["addInvoice"]>(
    (input) => {
      const day = today();
      const invoice: Invoice = {
        ...input,
        id: crypto.randomUUID(),
        invoiceDate: day,
        received: day,
        reviewed: false,
      };
      setData((current) => ({
        ...current,
        invoices: placeInvoice(current.invoices, invoice).invoices,
      }));
      const placed = placeInvoice(data.invoices, invoice);
      return {
        invoice,
        summary: computeSummary({ ...data, invoices: placed.invoices }),
        replaced: placed.replaced,
      };
    },
    [data],
  );

  const updateInvoice = useCallback<Store["updateInvoice"]>(
    (id, input) => {
      const apply = (current: AppData): AppData => ({
        ...current,
        invoices: current.invoices.map((row) =>
          row.id === id ? { ...row, ...input, reviewed: false } : row,
        ),
      });
      setData(apply);
      return computeSummary(apply(data));
    },
    [data],
  );

  const updateExpected = useCallback<Store["updateExpected"]>(
    (id, input) => {
      const apply = (current: AppData): AppData => ({
        ...current,
        expected: current.expected.map((row) =>
          row.id === id
            ? {
                ...row,
                order: input.order.trim(),
                customer: input.customer.trim(),
                email: input.email,
                amount: input.amount,
                due: input.due,
                noInvoiceReviewed: false,
              }
            : row,
        ),
      });
      setData(apply);
      return computeSummary(apply(data));
    },
    [data],
  );

  const deleteInvoice = useCallback<Store["deleteInvoice"]>((id) => {
    setData((current) => ({
      ...current,
      invoices: current.invoices.filter((row) => row.id !== id),
    }));
  }, []);

  const setReviewed = useCallback<Store["setReviewed"]>((kind, id, reviewed) => {
    setData((current) =>
      kind === "invoice"
        ? {
            ...current,
            invoices: current.invoices.map((row) => (row.id === id ? { ...row, reviewed } : row)),
          }
        : {
            ...current,
            expected: current.expected.map((row) =>
              row.id === id ? { ...row, noInvoiceReviewed: reviewed } : row,
            ),
          },
    );
  }, []);

  const reset = useCallback(() => setData(createSampleData()), []);

  const store = useMemo<Store>(
    () => ({
      ready,
      data,
      summary,
      postExpected,
      deleteExpected,
      addInvoice,
      updateInvoice,
      updateExpected,
      deleteInvoice,
      setReviewed,
      reset,
    }),
    [
      ready,
      data,
      summary,
      postExpected,
      deleteExpected,
      addInvoice,
      updateInvoice,
      updateExpected,
      deleteInvoice,
      setReviewed,
      reset,
    ],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useNvoice(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useNvoice must be used inside NvoiceProvider");
  return store;
}
