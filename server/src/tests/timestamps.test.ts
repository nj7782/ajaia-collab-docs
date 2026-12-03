import { describe, it, expect } from 'vitest';
import { toIsoUtc } from '../time.js';

describe('toIsoUtc', () => {
  it('appends Z to SQLite CURRENT_TIMESTAMP-style values', () => {
    expect(toIsoUtc('2026-12-03 11:50:00')).toBe('2026-12-03T11:50:00.000Z');
  });

  it('preserves already-ISO UTC strings', () => {
    expect(toIsoUtc('2026-12-03T11:50:00.000Z')).toBe('2026-12-03T11:50:00.000Z');
  });

  it('treats SQLite wall-clock values as UTC (fixes IST "5h ago" bug)', () => {
    const iso = toIsoUtc('2026-12-03 06:00:00');
    expect(iso).toBe('2026-12-03T06:00:00.000Z');
    // Absolute UTC epoch — independent of the host timezone.
    expect(Date.parse(iso)).toBe(Date.UTC(2026, 11, 3, 6, 0, 0));
    // In IST (+05:30) this instant displays as 11:30 local. Without the Z,
    // browsers in IST would parse "2026-12-03 06:00:00" as 06:00 IST (= 00:30 UTC)
    // and show a ~5.5h skew for brand-new documents.
    const mistakenAsIstLocalMs = Date.UTC(2026, 11, 3, 6, 0, 0) - 5.5 * 60 * 60 * 1000;
    expect(Date.parse(iso)).toBe(mistakenAsIstLocalMs + 5.5 * 60 * 60 * 1000);
  });
});

