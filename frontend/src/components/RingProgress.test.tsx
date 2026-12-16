import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RingProgress } from './RingProgress';

describe('RingProgress', () => {
  it('clamps over-100 percent and exposes it as a progressbar', () => {
    render(<RingProgress percent="120.1" label="Motor 120.1%" />);
    expect(screen.getByRole('progressbar', { name: 'Motor 120.1%' })).toHaveAttribute('aria-valuenow', '100');
  });
  it('clamps negative/invalid input to 0', () => {
    render(<RingProgress percent="-5" label="x" />);
    expect(screen.getByRole('progressbar', { name: 'x' })).toHaveAttribute('aria-valuenow', '0');
  });
});
