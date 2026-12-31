export function formatSGD(value: number, compact = false): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}S$${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}S$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${sign}S$${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}S$${Math.round(abs).toLocaleString('en-SG')}`;
}

export function formatSGDExact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  return `${sign}S$${abs.toLocaleString('en-SG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatSignedSGD(value: number, compact = false): string {
  if (value === 0) return 'S$0';
  return value > 0 ? `+${formatSGD(value, compact)}` : formatSGD(value, compact);
}

export function formatPct(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function parseSafeNumber(raw: string, fallback = 0): number {
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}
