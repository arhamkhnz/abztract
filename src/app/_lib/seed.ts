import { DEFAULT_SETTINGS, getFamily } from "./families";
import { greatestCommonDivisor } from "./geometry";
import type { FamilyId } from "./types";

export const INITIAL_SEED = "abztract";

// FNV-1a-style hashing of Unicode code points, kept stable for existing seeds.
function hashText(text: string): number {
  let hash = 2166136261;
  for (const character of text) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Mulberry32 keeps the random sequence repeatable for a given seed.
export function seededRandom(seed: string) {
  let value = hashText(seed);
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ (value >>> 15), 1 | value);
    result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function settingsFromSeed(seed: string, family: FamilyId) {
  if (seed === INITIAL_SEED && family === DEFAULT_SETTINGS.family) {
    const { frequency, detail, phase, warp } = DEFAULT_SETTINGS;
    return { frequency, detail, phase, warp };
  }

  // Only new Randomize seeds use the curated geometry. Older seeds keep their original sequence.
  const variation = /^abz-v1-[a-z0-9]{7}(?:-([1-4]))?$/.exec(seed);
  const random = seededRandom(`${family}:${seed}`);
  const ranges = getFamily(family).random;
  const integer = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const frequency = family === "layered" && variation?.[1] ? Number(variation[1]) : integer(...ranges.frequency);
  let details = Array.from({ length: ranges.detail[1] - ranges.detail[0] + 1 }, (_, index) => ranges.detail[0] + index);

  // Coprime rhythms avoid repeatedly tracing the same simpler curve.
  if (family === "lissajous" || family === "spiro" || family === "harmonograph") {
    details = details.filter((detail) => detail !== frequency && greatestCommonDivisor(frequency, detail) === 1);
  }

  return {
    frequency,
    detail: details[integer(0, details.length - 1)],
    phase: variation && ranges.phase !== undefined ? ranges.phase : integer(0, 359),
    warp: (variation && family === "spokes" ? integer(8, 38) : integer(0, 80)) / 100,
  };
}

export function newSeed(excludedConstruction?: number): string {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  const seed = `abz-v1-${values[0].toString(36).padStart(7, "0")}`;
  if (excludedConstruction === undefined) return seed;

  // Encode the chosen Layered construction so replay never depends on the previous artwork.
  const choices = [1, 2, 3, 4].filter((value) => value !== excludedConstruction);
  return `${seed}-${choices[values[0] % choices.length]}`;
}
