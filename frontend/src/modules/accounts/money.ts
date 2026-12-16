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
