import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { extractInvoiceFromPdf } from "./invoice-extract.server";

// 5 MB of PDF is about 6.7 MB of base64.
const MAX_BASE64_LENGTH = 7_000_000;

export const readInvoicePdf = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        pdfBase64: z
          .string()
          .min(1)
          .max(MAX_BASE64_LENGTH)
          .regex(/^[A-Za-z0-9+/=]+$/),
      })
      .parse(data),
  )
  .handler(async ({ data }) => extractInvoiceFromPdf(data.pdfBase64));
