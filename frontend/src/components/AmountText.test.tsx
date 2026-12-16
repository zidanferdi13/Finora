import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AmountText } from './AmountText';

describe('AmountText', () => {
  it('renders EXPENSE with minus sign in one text node', () => {
    render(<AmountText value="125000.50" currency="IDR" kind="EXPENSE" />);
    expect(screen.getByText('−IDR 125.000,5')).toBeInTheDocument();
  });
  it('renders INCOME with plus sign', () => {
    render(<AmountText value="1000.00" currency="IDR" kind="INCOME" />);
    expect(screen.getByText('+IDR 1.000')).toBeInTheDocument();
  });
  it('renders negative neutral value with a single minus sign', () => {
    render(<AmountText value="-500.00" currency="IDR" />);
    expect(screen.getByText('−IDR 500')).toBeInTheDocument();
  });
  it('renders positive neutral value without sign', () => {
    render(<AmountText value="500.00" currency="IDR" kind="NEUTRAL" />);
    expect(screen.getByText('IDR 500')).toBeInTheDocument();
  });
});
