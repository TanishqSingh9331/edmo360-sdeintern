export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatEventDateTime(dateTimeStr: string): string {
  if (!dateTimeStr) return 'TBD';
  const parsed = new Date(dateTimeStr);
  if (Number.isNaN(parsed.getTime())) {
    return dateTimeStr;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function formatShortDate(dateTimeStr: string): string {
  if (!dateTimeStr) return 'TBD';
  const parsed = new Date(dateTimeStr);
  if (Number.isNaN(parsed.getTime())) {
    return dateTimeStr;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function formatTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

export function truncateClean(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen).trim();
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace > Math.floor(maxLen * 0.55)) {
    return sliced.slice(0, lastSpace).trim();
  }
  return sliced;
}

export function computeEstimatedRegistrations(
  budget: number,
  costPerRegistration: number
): number {
  if (costPerRegistration <= 0 || budget <= 0) return 0;
  return Math.floor(budget / costPerRegistration);
}
