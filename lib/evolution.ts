import type { ClinicalRecord } from '../types';

export interface EvolutionPoint {
  label: string;
  rawDate: string;
  value: number;
}

export interface EvolutionSeriesBundle {
  weight: EvolutionPoint[];
  waist: EvolutionPoint[];
  fatPercent: EvolutionPoint[];
}

export interface SeriesDelta {
  first: number;
  latest: number;
  delta: number;
  count: number;
}

function formatShortLabel(dateStr?: string): string {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '--';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

function sortChronological(records: ClinicalRecord[]): ClinicalRecord[] {
  return [...records].sort((a, b) => {
    const ta = a.record_date ? new Date(a.record_date).getTime() : 0;
    const tb = b.record_date ? new Date(b.record_date).getTime() : 0;
    return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
  });
}

function pickMetricSeries(
  sorted: ClinicalRecord[],
  picker: (r: ClinicalRecord) => number | undefined | null,
  maxPoints: number
): EvolutionPoint[] {
  const valid = sorted
    .map((r) => {
      const val = picker(r);
      if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return null;
      return {
        label: formatShortLabel(r.record_date),
        rawDate: r.record_date || '',
        value: Math.round(val * 10) / 10,
      };
    })
    .filter((pt): pt is EvolutionPoint => pt !== null);

  return valid.slice(-maxPoints);
}

export function extractEvolutionSeries(records: ClinicalRecord[], maxPoints = 8): EvolutionSeriesBundle {
  const sorted = sortChronological(records || []);
  return {
    weight: pickMetricSeries(sorted, (r) => r.weight_kg, maxPoints),
    waist: pickMetricSeries(sorted, (r) => r.waist_cm, maxPoints),
    fatPercent: pickMetricSeries(sorted, (r) => r.fat_percent, maxPoints),
  };
}

export function computeSeriesDelta(series: EvolutionPoint[]): SeriesDelta | null {
  if (!series || series.length < 2) return null;
  const first = series[0].value;
  const latest = series[series.length - 1].value;
  const delta = Math.round((latest - first) * 10) / 10;
  return { first, latest, delta, count: series.length };
}
