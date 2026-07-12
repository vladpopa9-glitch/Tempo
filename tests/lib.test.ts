import { describe, expect, it } from 'vitest';
import { e1rm } from '@/lib/e1rm';
import { plateBreakdown } from '@/lib/plates';
import { isValidTempo } from '@/lib/validate';
import { toCsv } from '@/lib/csv';

describe('e1RM (Epley)', () => {
  it('returns the weight itself for singles', () => {
    expect(e1rm(140, 1)).toBe(140);
  });
  it('computes Epley for rep sets', () => {
    expect(e1rm(100, 10)).toBeCloseTo(133.3, 1);
    expect(e1rm(100, 12)).toBeCloseTo(140, 1);
  });
  it('guards invalid input', () => {
    expect(e1rm(0, 5)).toBe(0);
    expect(e1rm(100, 0)).toBe(0);
  });
});

describe('plate calculator', () => {
  it('breaks down per side for a 20kg bar (greedy, heaviest first)', () => {
    expect(plateBreakdown(100, 20).perSide).toEqual([25, 15]);
    expect(plateBreakdown(102.5, 20).perSide).toEqual([25, 15, 1.25]);
    expect(plateBreakdown(147.5, 20).perSide).toEqual([25, 25, 10, 2.5, 1.25]);
    expect(plateBreakdown(60, 20).perSide).toEqual([20]);
  });
  it('reports unloadable remainders', () => {
    const r = plateBreakdown(100.6, 20); // 0.3/side cannot be loaded
    expect(r.perSide).toEqual([25, 15]);
    expect(r.remainderKg).toBeCloseTo(0.6, 3);
  });
  it('bar-only and below-bar loads produce no plates', () => {
    expect(plateBreakdown(20, 20).perSide).toEqual([]);
    expect(plateBreakdown(10, 20).perSide).toEqual([]);
  });
});

describe('tempo notation', () => {
  it('accepts 4-digit, X-in-position, pure X and slash-joined variants', () => {
    expect(isValidTempo('4010')).toBe(true);
    expect(isValidTempo('30X0')).toBe(true);
    expect(isValidTempo('X')).toBe(true);
    expect(isValidTempo('4010/3010/2010')).toBe(true);
  });
  it('rejects malformed strings', () => {
    expect(isValidTempo('40')).toBe(false);
    expect(isValidTempo('fast')).toBe(false);
    expect(isValidTempo('40100')).toBe(false);
  });
});

describe('csv', () => {
  it('escapes commas and quotes', () => {
    expect(toCsv(['a', 'b'], [['x,y', 'he said "hi"']])).toBe('a,b\n"x,y","he said ""hi"""');
  });
});
