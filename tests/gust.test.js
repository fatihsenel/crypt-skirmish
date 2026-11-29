import { describe, it, expect, vi, afterEach } from 'vitest';
import { gust, push } from '../src/render/gust.js';
import { framing, keyOf } from '../src/render/portraits.js';

describe('a blast through the haze', () => {
  afterEach(() => vi.useRealTimers());

  it('pushes outward once its front arrives, then lets the air settle', () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    expect(push(5, 0)).toMatchObject({ dx: 0, dz: 0, clear: 0 });
    gust(0, 0, 3, 0.8);
    expect(push(5, 0).dx).toBe(0); // the front hasn't got there yet
    vi.advanceTimersByTime(800);
    const near = push(5, 0);
    expect(near.dx).toBeGreaterThan(0.05); // away from the blast
    expect(Math.abs(near.dz)).toBeLessThan(1e-9);
    expect(near.clear).toBeGreaterThan(0);
    expect(push(-2, 0).dx).toBeLessThan(0);
    expect(push(20, 0).dx).toBe(0); // out of its reach
    vi.advanceTimersByTime(8000);
    expect(push(5, 0)).toMatchObject({ dx: 0, dz: 0, clear: 0 }); // gone
  });
});

describe('turn-order portraits', () => {
  it('frames the tall from the chest up and the small and four-legged whole', () => {
    expect(framing(1.35, false)).toMatchObject({ whole: false });
    expect(framing(1.35, false).from).toBeGreaterThan(0.5);
    expect(framing(0.5, true)).toMatchObject({ from: 0, whole: true });
    expect(framing(0.85, false).whole).toBe(true);
  });

  it('keeps one picture per kind, the Risen apart', () => {
    expect(keyOf({ code: 'g', name: 'Goblin 2' })).toBe(keyOf({ code: 'g', name: 'Goblin 1' }));
    expect(keyOf({ code: 's', name: 'Risen Servant' })).not.toBe(keyOf({ code: 's', name: 'Skeleton 1' }));
  });
});
