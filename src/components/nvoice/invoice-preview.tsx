import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDay, formatMoney } from "@/lib/nvoice/format";
import type { Invoice } from "@/lib/nvoice/types";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{value}</dd>
    </div>
  );
}

export function InvoicePreview({
  invoice,
  onClose,
}: {
  invoice: Invoice | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={invoice !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {invoice && (
          <>
            <DialogHeader>
              <DialogTitle>{invoice.invoiceNumber ?? "Invoice"}.pdf</DialogTitle>
              <DialogDescription>Invoice preview, as read by AI.</DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border bg-background p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-4">
                <p className="text-lg font-bold tracking-tight">INVOICE</p>
                <p className="text-sm font-semibold text-primary">
                  {invoice.invoiceNumber ?? "No number"}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 py-4">
                <Field label="Invoice number" value={invoice.invoiceNumber ?? "—"} />
                <Field label="Order number" value={invoice.order ?? "—"} />
                <Field label="Invoice date" value={formatDay(invoice.invoiceDate)} />
                <Field label="Due date" value={formatDay(invoice.due)} />
                <Field label="Bill to" value={invoice.customer ?? "—"} />
                <Field label="Contact" value={invoice.email ?? "—"} />
              </dl>
              <table className="w-full border-t text-sm">
                <thead>
                  <tr className="text-left text-xs tracking-wide text-muted-foreground uppercase">
                    <th className="py-2 font-semibold">Line item</th>
                    <th className="py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t">
                    <td className="py-2.5">Services for order {invoice.order ?? "—"}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {formatMoney(invoice.amount)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-foreground/20">
                    <td className="pt-3 font-semibold">Total due</td>
                    <td className="pt-3 text-right text-lg font-bold tabular-nums">
                      {formatMoney(invoice.amount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
