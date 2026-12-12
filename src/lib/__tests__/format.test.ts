import { describe, it, expect } from 'vitest';
import { clockTime, duration, percent } from '../format';

describe('formatting', () => {
  it('renders minutes after opening as a clock time', () => {
    expect(clockTime(0)).toBe('5:00 PM');
    expect(clockTime(179.6)).toBe('8:00 PM');
    expect(clockTime(45)).toBe('5:45 PM');
    expect(clockTime(420)).toBe('12:00 AM');
  });

  it('never prints 60 minutes', () => {
    expect(duration(59.6)).toBe('1 h');
    expect(duration(84.7)).toBe('1 h 25 min');
    expect(duration(16.2)).toBe('16 min');
  });

  it('formats shares', () => {
    expect(percent(0.451)).toBe('45%');
    expect(percent(0.4567, 1)).toBe('45.7%');
  });
});
