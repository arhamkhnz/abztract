import type { DialConfig, ResolvedValues } from "dialkit";
import { DEFAULT_SETTINGS, FAMILIES, getFamily, OVERLAY_DETAIL_MAX, overlayFrequencyRange } from "./families";
import { MIN_RIBBON_STROKE } from "./geometry";
import { INITIAL_SEED } from "./seed";
import type { ShapeSettings, ShapeStyle } from "./types";

export const STYLE_OPTIONS: { value: ShapeStyle; label: string }[] = [
  { value: "outline", label: "Outline" },
  { value: "solid", label: "Solid" },
  { value: "double", label: "Double line" },
  { value: "woven", label: "Ribbon" },
  { value: "dashed", label: "Dashed" },
];

const familyOptions = FAMILIES.map(({ id, name }) => ({ value: id, label: name }));

export const DIAL_CONFIG = {
  seed: { type: "text", default: INITIAL_SEED, placeholder: "A word, name, or anything…" },
  keepFamily: true as boolean,
  shape: {
    family: {
      type: "select",
      options: familyOptions,
      default: DEFAULT_SETTINGS.family,
    },
    style: { type: "select", options: STYLE_OPTIONS, default: DEFAULT_SETTINGS.style },
    frequency: [DEFAULT_SETTINGS.frequency, 1, 16, 1],
    detail: [DEFAULT_SETTINGS.detail, 1, 12, 1],
    phase: [DEFAULT_SETTINGS.phase, 0, 360, 1],
    warp: [DEFAULT_SETTINGS.warp, 0, 0.8, 0.01],
    centerSize: [DEFAULT_SETTINGS.centerSize, 0.25, 0.9, 0.01],
    frameThickness: [DEFAULT_SETTINGS.frameThickness, 0.4, 1.5, 0.01],
  },
  finish: {
    stroke: [DEFAULT_SETTINGS.stroke, 0.5, 14, 0.1],
    color: { type: "color", default: DEFAULT_SETTINGS.color, allowGradient: false },
    background: { type: "color", default: DEFAULT_SETTINGS.background, allowGradient: false },
    lineEnds: { type: "select", options: ["round", "butt", "square"], default: DEFAULT_SETTINGS.cap },
  },
  composition: {
    layers: [DEFAULT_SETTINGS.layers, 1, 4, 1],
    spacing: [DEFAULT_SETTINGS.spacing, 0.05, 0.28, 0.01],
    copies: [DEFAULT_SETTINGS.copies, 1, 6, 1],
    rotation: [DEFAULT_SETTINGS.rotation, 0, 360, 1],
    aspect: [DEFAULT_SETTINGS.aspect, 0.4, 1.6, 0.01],
    overlay: {
      type: "select",
      options: [{ value: "none", label: "None" }, ...familyOptions],
      default: "none",
    },
    overlayScale: [DEFAULT_SETTINGS.overlayScale, 0.1, 1, 0.01],
    overlayRotation: [DEFAULT_SETTINGS.overlayRotation, 0, 360, 1],
  },
  export: {
    transparent: true as boolean,
    pngSize: { type: "select", options: ["1024", "2048", "4096"], default: "2048" },
  },
} satisfies DialConfig;

export type GeneratorValues = ResolvedValues<typeof DIAL_CONFIG>;

// Only limit the displayed controls. Keep the original URL values when an overlay is toggled.
function shapeControl(familyId: string, overlay: string, key: "frequency" | "detail") {
  const family = getFamily(familyId);
  const index = key === "frequency" ? 0 : 1;
  const field = key === "frequency" ? "frequencyRange" : "detailRange";
  const [, min, max] = DIAL_CONFIG.shape[key];
  const range = family[field] ?? [min, max];
  if (overlay !== "none") {
    const other = getFamily(overlay);
    const otherRange = other[field] ?? [min, max];
    if (otherRange) {
      const [low, high] = key === "frequency" ? overlayFrequencyRange(other.id) : [1, OVERLAY_DETAIL_MAX];
      const start = Math.max(otherRange[0], low);
      const end = Math.min(otherRange[1], high);
      if (start < end) {
        if (!range) return { label: other.labels[index], min: start, max: end };
        return {
          label: key === "frequency" ? "Frequency" : "Detail",
          min: Math.min(range[0], start),
          max: Math.max(range[1], end),
        };
      }
    }
  }
  return range ? { label: family.labels[index], min: range[0], max: range[1] } : null;
}

function visibleControls(visible: boolean, controls: DialConfig): DialConfig {
  return visible ? controls : {};
}

export function panelConfig(family: string, style: string, overlay: string, layered: boolean) {
  const { shape, finish, composition } = DIAL_CONFIG;
  const badge = family === "badge" || overlay === "badge";
  const ribbon = style === "woven" && overlay === "none";
  const [stroke, min, max, step] = finish.stroke;
  const strokeMin = ribbon ? MIN_RIBBON_STROKE : min;

  // DialKit uses the key as the slider label. Shared URLs always use frequency and detail.
  const geometry: DialConfig = {};
  const labels: Partial<Record<"frequency" | "detail", string>> = {};
  for (const key of ["frequency", "detail"] as const) {
    const control = shapeControl(family, overlay, key);
    if (!control) continue;
    labels[key] = control.label;
    const initial = Math.max(control.min, Math.min(control.max, shape[key][0]));
    geometry[control.label] = [initial, control.min, control.max, 1];
  }

  const config = {
    randomize: { type: "action" },
    reset: { type: "action" },
    seed: DIAL_CONFIG.seed,
    keepFamily: DIAL_CONFIG.keepFamily,
    shape: {
      family: shape.family,
      style: shape.style,
      ...geometry,
      phase: shape.phase,
      warp: shape.warp,
      ...visibleControls(badge, { centerSize: shape.centerSize, frameThickness: shape.frameThickness }),
    },
    finish: {
      ...finish,
      stroke: [Math.max(stroke, strokeMin), strokeMin, max, step],
    },
    composition: {
      _collapsed: true,
      layers: composition.layers,
      ...visibleControls(layered, { spacing: composition.spacing }),
      copies: composition.copies,
      rotation: composition.rotation,
      aspect: composition.aspect,
      overlay: composition.overlay,
      ...visibleControls(overlay !== "none", {
        overlayScale: composition.overlayScale,
        overlayRotation: composition.overlayRotation,
      }),
    },
    export: {
      ...DIAL_CONFIG.export,
      copyLink: { type: "action", label: "Copy link" },
      copySVG: { type: "action", label: "Copy SVG" },
      downloadSVG: { type: "action", label: "Download SVG" },
      downloadPNG: { type: "action", label: "Download PNG" },
    },
  } satisfies DialConfig;

  return { config, labels };
}

export function toShapeSettings(values: GeneratorValues): ShapeSettings {
  const cap = values.finish.lineEnds;
  return {
    family: getFamily(values.shape.family).id,
    style: STYLE_OPTIONS.find(({ value }) => value === values.shape.style)?.value ?? "outline",
    frequency: Math.round(values.shape.frequency),
    detail: Math.round(values.shape.detail),
    phase: values.shape.phase,
    warp: values.shape.warp,
    centerSize: values.shape.centerSize,
    frameThickness: values.shape.frameThickness,
    stroke: values.finish.stroke,
    aspect: values.composition.aspect,
    layers: Math.round(values.composition.layers),
    spacing: values.composition.spacing,
    copies: Math.round(values.composition.copies),
    rotation: values.composition.rotation,
    overlay: values.composition.overlay === "none" ? "none" : getFamily(values.composition.overlay).id,
    overlayScale: values.composition.overlayScale,
    overlayRotation: values.composition.overlayRotation,
    cap: cap === "butt" || cap === "square" ? cap : "round",
    color: values.finish.color,
    background: values.finish.background,
  };
}
