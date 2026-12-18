import { PETAL_COUNT, petals } from '@/components/falling-petals';

describe('petals', () => {
  it('are the same on every launch', () => {
    expect(petals()).toEqual(petals());
    expect(petals()).toHaveLength(PETAL_COUNT);
  });

  it('spread across the screen with varied size, speed and start', () => {
    const list = petals();
    for (const p of list) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(1);
      expect(p.size).toBeGreaterThanOrEqual(8);
      expect(p.duration).toBeGreaterThanOrEqual(9000);
    }
    const xs = list.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.5);
    expect(new Set(list.map((p) => Math.round(p.delay / 1000))).size).toBeGreaterThan(3);
  });
});
