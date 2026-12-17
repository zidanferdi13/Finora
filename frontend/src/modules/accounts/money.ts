/** Formats a decimal string without float arithmetic (string-only, so no precision loss). */
export function formatMoney(value: string, currency: string): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
  if (!m) return value;
  const [, sign, int = '0', frac = ''] = m;
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimals = frac.replace(/0+$/, '');
  return `${sign ? '−' : ''}${currency} ${grouped}${decimals ? `,${decimals}` : ''}`;
}

export const isMoney = (v: string): boolean => /^-?\d{1,18}(\.\d{1,2})?$/.test(v.trim());

/** a − b for decimal strings (up to 2 fraction digits), exact via integer cents. Result always has 2 fraction digits. */
export function diffMoney(a: string, b: string): string {
  const cents = (v: string): bigint => {
    const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(v.trim());
    if (!m) throw new Error(`Not a money string: ${v}`);
    const n = BigInt(m[2]! + (m[3] ?? '').padEnd(2, '0'));
    return m[1] ? -n : n;
  };
  const d = cents(a) - cents(b);
  const abs = d < 0n ? -d : d;
  return `${d < 0n ? '-' : ''}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`;
}
