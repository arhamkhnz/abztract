import { OVERLAY_DETAIL_MAX, overlayFrequencyRange } from "./families";
import { generatePaths } from "./generators";
import { CENTER, createPathFitter, mapPathPoints, requestedStroke, toPathData, VIEWBOX_SIZE } from "./geometry";
import { panelStrokeLimit } from "./panel-stroke";
import type { RenderSettings, ShapePath } from "./types";

const canvasSize = `width="${VIEWBOX_SIZE}" height="${VIEWBOX_SIZE}"`;

function rotation(degrees: number) {
  return `rotate(${degrees} ${CENTER} ${CENTER})`;
}

function strokeLimit(paths: ShapePath[], family: RenderSettings["family"]) {
  if (family === "panels" || family === "modules") return panelStrokeLimit(paths);
  let clearance = Infinity;
  for (const path of paths) {
    if (path.clearance !== undefined) clearance = Math.min(clearance, path.clearance);
  }
  return clearance * 0.4;
}

function renderPaths(paths: ShapePath[], settings: RenderSettings, id: string): string {
  const limit = strokeLimit(paths, settings.family);
  const capScale = settings.style === "dashed" && settings.cap === "square" ? Math.SQRT2 : 1;
  const multiplier = settings.style === "double" ? 3 : capScale;
  const width = Math.min(requestedStroke(settings), limit / multiplier);

  if (settings.style === "double") {
    const bounded = Number.isFinite(limit);
    const outer = bounded ? width * 3 : Math.max(5, width * 3);
    const inner = bounded ? width : Math.max(0.7, outer - width * 2);
    const attributes = `fill="none" stroke-linecap="${settings.cap}" stroke-linejoin="round"`;
    let definitions = "";
    let mask = "";
    for (const [index, path] of paths.entries()) {
      const data = toPathData(path);
      let element: string;
      // Inline short grid segments to save a definition each. Keep both strokes
      // together so crossings retain their original paint order.
      if (!path.closed && path.points.length === 2 && !path.holes) {
        element = `path d="${data}"`;
      } else {
        const pathId = `${id}-path-${index}`;
        definitions += `<path id="${pathId}" d="${data}"/>`;
        element = `use href="#${pathId}"`;
      }
      mask += `<${element} ${attributes} stroke="white" stroke-width="${outer}"/>`;
      mask += `<${element} ${attributes} stroke="black" stroke-width="${inner}"/>`;
    }
    return `<defs>${definitions}<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" ${canvasSize}><rect ${canvasSize} fill="black"/>${mask}</mask></defs>
      <rect ${canvasSize} fill="currentColor" mask="url(#${id})"/>`;
  }

  const attributes = `stroke="currentColor" stroke-width="${width.toFixed(2)}" stroke-linecap="${settings.cap}" stroke-linejoin="round"`;
  const dash = settings.style === "dashed" ? `stroke-dasharray="${width * 4} ${width * 3}"` : "";
  return paths
    .map((path) => {
      const fill = settings.style === "solid" && path.closed ? "currentColor" : "none";
      return `<path d="${toPathData(path)}" fill="${fill}" fill-rule="evenodd" ${attributes} ${dash}/>`;
    })
    .join("");
}

export function renderSymbol(settings: RenderSettings, id: string): string {
  const fitLayer = createPathFitter(generatePaths(settings), settings);
  let markup = "";

  let layers = "";
  for (let layer = 0; layer < settings.layers; layer++) {
    layers += renderPaths(fitLayer(layer), settings, `${id}-layer-${layer}`);
  }

  if (settings.copies === 1) {
    markup = `<g transform="${rotation(settings.rotation)}">${layers}</g>`;
  } else {
    markup = `<defs><g id="${id}-layers">${layers}</g></defs>`;
    for (let copy = 0; copy < settings.copies; copy++) {
      const degrees = settings.rotation + (360 * copy) / settings.copies;
      markup += `<use href="#${id}-layers" transform="${rotation(degrees)}"/>`;
    }
  }

  if (settings.overlay !== "none") {
    const [min, max] = overlayFrequencyRange(settings.overlay);
    const overlay: RenderSettings = {
      ...settings,
      family: settings.overlay,
      frequency: Math.max(min, Math.min(max, settings.frequency)),
      detail: Math.min(OVERLAY_DETAIL_MAX, settings.detail),
      style: "outline",
    };
    const fitOverlay = createPathFitter(generatePaths(overlay), {
      ...overlay,
      rotation: settings.overlayRotation,
      copies: 1,
    });
    const overlayPaths = fitOverlay().map((path): ShapePath => ({
      ...mapPathPoints(path, ([x, y]) => [
        CENTER + (x - CENTER) * settings.overlayScale,
        CENTER + (y - CENTER) * settings.overlayScale,
      ]),
      ...(path.clearance !== undefined ? { clearance: path.clearance * settings.overlayScale } : {}),
    }));
    const overlayMarkup = renderPaths(overlayPaths, overlay, `${id}-overlay`);
    markup += `<g transform="${rotation(settings.overlayRotation)}">${overlayMarkup}</g>`;
  }

  return markup;
}
