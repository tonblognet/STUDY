"use client";

import { useEffect, useState } from "react";
import type { BudgetOccupancy } from "@/lib/admissions/occupancy";
import { formatNumber, sourceHost } from "@/lib/ui/format";

const snapshotTime = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function OccupancyMeter({ data }: { data: BudgetOccupancy }) {
  const [expired, setExpired] = useState<number>();
  const { enrolled, total, expiresAt } = data;
  useEffect(() => {
    const expire = () => setExpired(expiresAt);
    const timer = setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt]);
  if (expired === expiresAt) return null;

  return (
    <div className="occupancy">
      <div className="occupancy__counts">
        <strong>
          Зачислено на бюджет — {formatNumber(enrolled)} из{" "}
          {formatNumber(total)}
        </strong>
        <span>Не занято — {formatNumber(total - enrolled)}</span>
      </div>
      <progress
        className="occupancy__meter"
        value={enrolled}
        max={total}
        aria-label="Заполнение бюджетных мест"
      />
      <p className="src">
        На{" "}
        <time dateTime={data.asOf}>
          {snapshotTime.format(Date.parse(data.asOf))} мск
        </time>
        {" · "}
        <a href={data.source} target="_blank" rel="noreferrer">
          {sourceHost(data.source)} · {data.section}
        </a>
      </p>
    </div>
  );
}
