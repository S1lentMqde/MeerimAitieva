"use client";

import { useState } from "react";
import { formatKgs } from "@/lib/money";

type Point = { label: string; value: number; detail: string };

/**
 * Единица измерения передаётся строкой, а не функцией форматирования:
 * компонент клиентский, а функции нельзя передавать из Server Components.
 */
export type BarChartUnit = "count" | "kgs";

const formatters: Record<BarChartUnit, (v: number) => string> = {
  count: (v) => String(v),
  kgs: formatKgs,
};

/**
 * Столбчатая диаграмма одной серии (один цвет, без легенды — серию называет
 * заголовок). Тонкие столбцы со скруглённым верхом от нулевой линии, зазор
 * между столбцами, подсказка при наведении/фокусе, табличное представление
 * для доступности. Две разные величины — два отдельных графика, без второй оси.
 */
export function BarChart({ title, points, unit = "count" }: { title: string; points: Point[]; unit?: BarChartUnit }) {
  const format = formatters[unit];
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value));
  const height = 140;
  const total = points.reduce((s, p) => s + p.value, 0);

  return (
    <figure className="space-y-3">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-muted-foreground">{title}</span>
        <span className="font-display text-2xl text-foreground">{format(total)}</span>
      </figcaption>
      <div className="relative">
        <div className="flex items-end gap-[2px] border-b border-border" style={{ height }} role="img" aria-label={`${title}: всего ${format(total)}`}>
          {points.map((p, i) => {
            const h = p.value === 0 ? 0 : Math.max(3, (p.value / max) * (height - 8));
            return (
              <button
                key={p.label}
                type="button"
                className="group relative flex h-full flex-1 items-end justify-center focus-visible:outline-none"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${p.detail}: ${format(p.value)}`}
              >
                <span
                  className="block w-full max-w-5 rounded-t-[4px] bg-gold transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  style={{ height: h, opacity: active === null || active === i ? 1 : 0.45 }}
                />
              </button>
            );
          })}
        </div>
        {active !== null && (
          <div
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg"
            style={{ left: `${((active + 0.5) / points.length) * 100}%` }}
          >
            <span className="text-muted-foreground">{points[active].detail}</span>{" "}
            <span className="text-foreground">{format(points[active].value)}</span>
          </div>
        )}
        <div className="mt-1.5 flex justify-between text-[0.65rem] text-muted-foreground">
          <span>{points[0]?.label}</span>
          <span>{points.at(-1)?.label}</span>
        </div>
      </div>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer hover:text-foreground">Показать таблицей</summary>
        <table className="mt-2 w-full">
          <tbody>
            {points.map((p) => (
              <tr key={p.label} className="border-b border-border/50">
                <td className="py-1">{p.detail}</td>
                <td className="py-1 text-right text-foreground tabular-nums">{format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
