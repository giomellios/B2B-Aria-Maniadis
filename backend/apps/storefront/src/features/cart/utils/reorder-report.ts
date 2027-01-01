/** What "Order again" did: how many pieces reached the cart and which lines did not, fully. */
export interface ReorderReport {
  /** The cart the pieces went to, so the message disappears together with that cart. */
  cartCode: string | null;
  added: number;
  asked: number;
  problems: { lineId: string; label: string; message: string }[];
}

const STORAGE_KEY = "reorder-report";
const listeners = new Set<() => void>();

/** Keeps the report for <ReorderNotice> on the cart page, also over a reload; null removes it. */
export function keepReorderReport(report: ReorderReport | null) {
  try {
    if (report) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(report));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the cart opens without the message.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToReorderReport(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The stored report as text: a stable value to read while rendering. */
export function readReorderReport(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function problemText({ label, message }: ReorderReport["problems"][number]): string {
  return `${label}: ${message}`;
}
