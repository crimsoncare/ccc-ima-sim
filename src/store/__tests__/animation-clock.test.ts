import { describe, it, expect, beforeEach } from 'vitest';
import { MINUTES_PER_SECOND, useAnimationClock } from '../animation-clock';

const clock = () => useAnimationClock.getState();

describe('animation clock', () => {
  beforeEach(() => {
    clock().close();
    clock().setSpeed(1);
  });

  it('plays from the start of the range', () => {
    clock().open([10, 100]);
    expect(clock()).toMatchObject({ active: true, playing: true, time: 10 });
    clock().tick(2);
    expect(clock().time).toBe(10 + 2 * MINUTES_PER_SECOND);
  });

  it('scales with speed and ignores ticks while paused', () => {
    clock().open([0, 100]);
    clock().setSpeed(4);
    clock().tick(1);
    expect(clock().time).toBe(4 * MINUTES_PER_SECOND);
    clock().toggle();
    clock().tick(1);
    expect(clock().time).toBe(4 * MINUTES_PER_SECOND);
  });

  it('stops at the end and restarts from the beginning on play', () => {
    clock().open([0, 10]);
    clock().tick(60);
    expect(clock()).toMatchObject({ time: 10, playing: false });
    clock().toggle();
    expect(clock()).toMatchObject({ time: 0, playing: true });
  });

  it('keeps the position inside a changed range', () => {
    clock().open([0, 100]);
    clock().seek(80);
    clock().setRange([0, 50]);
    expect(clock().time).toBe(50);
  });
});
