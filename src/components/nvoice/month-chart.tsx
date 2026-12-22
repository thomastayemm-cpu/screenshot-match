import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMoney, formatMonth } from "@/lib/nvoice/format";
import type { MonthRow } from "@/lib/nvoice/matching";

const compact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function MonthChart({ months }: { months: MonthRow[] }) {
  const rows = months.map((month) => ({
    month: formatMonth(month.monthKey),
    Expected: month.expected,
    Billed: month.billed,
  }));

  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Line graph of expected versus billed amounts by month"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            padding={{ left: 16, right: 16 }}
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            tickFormatter={(value: number) => compact.format(value)}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <Tooltip
            formatter={(value: number) => formatMoney(value)}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              color: "var(--foreground)",
              fontSize: 13,
            }}
            labelStyle={{ fontWeight: 600 }}
          />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          {/* Expected: thick line with large dots, drawn first. */}
          <Line
            type="linear"
            dataKey="Expected"
            stroke="var(--primary)"
            strokeWidth={6}
            strokeOpacity={0.55}
            dot={{ r: 8, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 9 }}
            isAnimationActive={false}
          />
          {/* Billed: thin line with small dots on top, so equal values stay visible. */}
          <Line
            type="linear"
            dataKey="Billed"
            stroke="var(--secondary)"
            strokeWidth={2}
            dot={{ r: 3.5, fill: "var(--secondary)", stroke: "var(--card)", strokeWidth: 1 }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
