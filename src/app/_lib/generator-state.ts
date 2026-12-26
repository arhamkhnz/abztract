import { toShapeSettings, type GeneratorValues } from "./dial-config";
import { FAMILIES, getFamily } from "./families";
import { randomVariation } from "./random-variation";
import { seededRandom, settingsFromSeed } from "./seed";

// A seed edit and a family selection each apply the derived geometry in the same update.
export function selectShape(values: GeneratorValues, seed: string, familyId?: string): GeneratorValues {
  if (seed === values.seed && (familyId === undefined || familyId === values.shape.family)) return values;

  const family =
    familyId !== undefined || values.keepFamily
      ? getFamily(familyId ?? values.shape.family)
      : FAMILIES[Math.floor(seededRandom(seed)() * FAMILIES.length)];
  const shape = { ...values.shape, ...settingsFromSeed(seed, family.id) };
  if (family.id === values.shape.family) return { ...values, seed, shape };

  return {
    ...values,
    seed,
    shape: { ...shape, family: family.id, style: family.style },
    finish: { ...values.finish, stroke: family.stroke },
    composition: { ...values.composition, layers: 1, copies: 1, rotation: 0, aspect: 1, overlay: "none" },
  };
}

export function randomize(values: GeneratorValues): GeneratorValues {
  const { seed, settings } = randomVariation(toShapeSettings(values), values.keepFamily);
  const { family, style, frequency, detail, phase, warp, centerSize, frameThickness } = settings;
  const { layers, spacing, copies, rotation, aspect, overlay, overlayScale, overlayRotation } = settings;
  return {
    ...values,
    seed,
    shape: { family, style, frequency, detail, phase, warp, centerSize, frameThickness },
    finish: { ...values.finish, stroke: settings.stroke },
    composition: { layers, spacing, copies, rotation, aspect, overlay, overlayScale, overlayRotation },
  };
}
