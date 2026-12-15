import { describe, expect, it } from 'vitest';
import { formatMoney, isMoney } from './money';

describe('money', () => {
  it('formats decimal strings without float math', () => {
    expect(formatMoney('5000000.00', 'IDR')).toBe('IDR 5.000.000');
    expect(formatMoney('1234.50', 'IDR')).toBe('IDR 1.234,5');
    expect(formatMoney('-999.99', 'IDR')).toBe('-IDR 999,99');
    expect(formatMoney('12345678901234567.89', 'IDR')).toBe('IDR 12.345.678.901.234.567,89');
  });
  it('validates input', () => {
    for (const ok of ['0', '10', '10.5', '10.55', '-3']) expect(isMoney(ok)).toBe(true);
    for (const bad of ['', 'abc', '1.234', '1,5', '1e3', '.5']) expect(isMoney(bad)).toBe(false);
  });
});
