import { describe, expect, it } from "vitest";
import { assignSibshipTracks, type SibshipInterval } from "@/features/pedigree-editor/canvas/sibship-tracks";

// The original scan: for each bar it checks every other bar. Kept here only as the reference
// that the faster implementation must match.
function assignTracksByFullScan(intervals: SibshipInterval[]) {
  const ordered = [...intervals].sort((a, b) => a.minX - b.minX || (a.maxX - a.minX) - (b.maxX - b.minX));
  const trackMap = new Map<string, number>();
  for (const item of ordered) {
    let track = 0;
    while (ordered.some((other) => trackMap.get(other.key) === track
      && Math.max(item.minX, other.minX) <= Math.min(item.maxX, other.maxX) + 5)) track++;
    trackMap.set(item.key, track);
  }
  let maxTrack = 0;
  for (const t of trackMap.values()) maxTrack = Math.max(maxTrack, t);
  return { tracks: trackMap, maxTrack };
}

// Small seeded pseudo-random generator, so the random cases are the same on every run.
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

// Whole-number spans, so that bars often end exactly 5 apart, right at the overlap limit.
function randomIntervals(seed: number): SibshipInterval[] {
  const random = seededRandom(seed);
  const count = Math.floor(random() * 80);
  return Array.from({ length: count }, (_, i) => {
    const minX = Math.floor(random() * 300);
    return { key: `family-${i}`, minX, maxX: minX + Math.floor(random() * 90) };
  });
}

describe("assignSibshipTracks", () => {
  it("puts overlapping bars on different tracks", () => {
    const { tracks, maxTrack } = assignSibshipTracks([
      { key: "a", minX: 0, maxX: 100 },
      { key: "b", minX: 50, maxX: 150 },
    ]);
    expect(tracks.get("a")).toBe(0);
    expect(tracks.get("b")).toBe(1);
    expect(maxTrack).toBe(1);
  });

  it("lets two bars share a track when they are 6 apart, but not 5 apart", () => {
    expect(assignSibshipTracks([{ key: "a", minX: 0, maxX: 100 }, { key: "b", minX: 105, maxX: 200 }]).tracks.get("b")).toBe(1);
    expect(assignSibshipTracks([{ key: "a", minX: 0, maxX: 100 }, { key: "b", minX: 106, maxX: 200 }]).tracks.get("b")).toBe(0);
  });

  it("matches the full scan for many random sets of bars", () => {
    for (let seed = 1; seed <= 400; seed++) {
      const intervals = randomIntervals(seed);
      expect(assignSibshipTracks(intervals), `seed ${seed}`).toEqual(assignTracksByFullScan(intervals));
    }
  });

  it("matches the full scan when every bar is a single point", () => {
    const points = Array.from({ length: 30 }, (_, i) => ({ key: `p${i}`, minX: (i * 7) % 40, maxX: (i * 7) % 40 }));
    expect(assignSibshipTracks(points)).toEqual(assignTracksByFullScan(points));
  });
});
