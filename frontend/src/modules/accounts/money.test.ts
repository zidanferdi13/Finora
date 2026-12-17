import { describe, expect, it } from 'vitest';
import { diffMoney, formatMoney, isMoney } from './money';

describe('money', () => {
  it('formats decimal strings without float math', () => {
    expect(formatMoney('5000000.00', 'IDR')).toBe('IDR 5.000.000');
    expect(formatMoney('1234.50', 'IDR')).toBe('IDR 1.234,5');
    expect(formatMoney('-999.99', 'IDR')).toBe('−IDR 999,99');
    expect(formatMoney('12345678901234567.89', 'IDR')).toBe('IDR 12.345.678.901.234.567,89');
  });
  it('validates input', () => {
    for (const ok of ['0', '10', '10.5', '10.55', '-3']) expect(isMoney(ok)).toBe(true);
    for (const bad of ['', 'abc', '1.234', '1,5', '1e3', '.5']) expect(isMoney(bad)).toBe(false);
  });
  it('subtracts exactly in cents', () => {
    expect(diffMoney('1250000.50', '1000000.00')).toBe('250000.50');
    expect(diffMoney('999000.25', '1000000')).toBe('-999.75');
    expect(diffMoney('0.30', '0.10')).toBe('0.20'); // 0.3 - 0.1 is not 0.2 in floats
    expect(diffMoney('-50', '1000000.00')).toBe('-1000050.00');
    expect(diffMoney('5', '5.00')).toBe('0.00');
    expect(diffMoney('12345678901234567.89', '0.01')).toBe('12345678901234567.88');
  });
});
