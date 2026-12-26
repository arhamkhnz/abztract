import { DialRoot, useDialKitController } from "dialkit";
import { useEffect, useMemo, useRef, useState } from "react";
import { panelConfig, type GeneratorValues } from "../_lib/dial-config";
import { randomize, selectShape } from "../_lib/generator-state";
import { readGeneratorQuery } from "../_lib/url-state";

interface ControlsProps {
  values: GeneratorValues;
  onChange: (values: GeneratorValues) => void;
  onCopy: (type: "link" | "svg") => void;
  onDownload: (format: "svg" | "png") => void;
}

// Only the picker needs a conversion. Keep the original CSS color in the artwork and share URL.
function pickerColor(value: string) {
  if (!/^(?:lab|lch|oklab|color)\(/i.test(value) || /^color\(display-p3 /i.test(value)) return value;

  const probe = document.createElement("span");
  probe.hidden = true;
  probe.style.color = `oklch(from ${value} l c h / alpha)`;
  if (!probe.style.color) probe.style.color = `color-mix(in oklch, ${value}, ${value})`;
  if (!probe.style.color) return value;

  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  // Achromatic colors can have a missing hue. DialKit requires numeric channels.
  return color.startsWith("oklch(") ? color.replace(/\bnone\b/g, "0") : value;
}

// Keep hidden fields and original URL values when DialKit adjusts a displayed control.
function applyEdits<T extends Record<string, string | number | boolean>>(
  current: T,
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
  labels: Partial<Record<keyof T, string>> = {},
): T {
  const result = { ...current };
  for (const key in current) {
    const name = labels[key] ?? key;
    const value = next[name];
    if (value !== previous[name] && typeof value === typeof current[key]) {
      result[key] = value as T[typeof key];
    }
  }
  return result;
}

export function GeneratorControls({ values, onChange, onCopy, onDownload }: ControlsProps) {
  const [ready, setReady] = useState(false);
  const { family, style } = values.shape;
  const { overlay, layers } = values.composition;
  const layered = layers > 1;
  const { config, labels } = useMemo(
    () => panelConfig(family, style, overlay, layered),
    [family, style, overlay, layered],
  );
  const {
    values: controls,
    getValues,
    setValues,
  } = useDialKitController("Abztract", config, {
    onAction(path) {
      switch (path) {
        case "randomize":
          return onChange(randomize(values));
        case "reset":
          return onChange(readGeneratorQuery(new URLSearchParams()));
        case "export.copyLink":
          return onCopy("link");
        case "export.copySVG":
          return onCopy("svg");
        case "export.downloadSVG":
          return onDownload("svg");
        case "export.downloadPNG":
          return onDownload("png");
      }
    },
  });
  const synced = useRef<{
    source: GeneratorValues;
    config: typeof config;
    controls: typeof controls;
  } | null>(null);

  useEffect(() => {
    const last = synced.current;
    // Navigation, generator actions and changes to visible controls need a fresh snapshot.
    if (last?.source === values && last.config === config) return;
    const shape = {
      ...values.shape,
      ...(labels.frequency && { [labels.frequency]: values.shape.frequency }),
      ...(labels.detail && { [labels.detail]: values.shape.detail }),
    };
    const finish = {
      ...values.finish,
      color: pickerColor(values.finish.color),
      background: pickerColor(values.finish.background),
    };
    setValues({ ...values, shape, finish });
    synced.current = { source: values, config, controls: getValues() };
    if (!last) setReady(true);
  }, [config, getValues, labels, setValues, values]);

  useEffect(() => {
    const last = synced.current;
    if (!last || controls === last.controls || controls !== getValues()) return;
    const { source, controls: previous } = last;
    const familyChanged = controls.shape.family !== previous.shape.family;
    if (controls.seed !== previous.seed || familyChanged) {
      onChange(selectShape(source, controls.seed, familyChanged ? controls.shape.family : undefined));
      return;
    }

    const edited = {
      seed: controls.seed,
      keepFamily: controls.keepFamily,
      shape: applyEdits(source.shape, previous.shape, controls.shape, labels),
      finish: applyEdits(source.finish, previous.finish, controls.finish),
      composition: applyEdits(source.composition, previous.composition, controls.composition),
      export: applyEdits(source.export, previous.export, controls.export),
    };
    // Direct edits already live in DialKit. Avoid sending each slider movement back to it.
    synced.current = { source: edited, config, controls };
    onChange(edited);
  }, [config, controls, getValues, labels, onChange]);

  return ready ? <DialRoot productionEnabled /> : null;
}
