import type { ShapeSettings } from "./types";

export type ExportFormat = "svg" | "png";

const SVG_NS = "http://www.w3.org/2000/svg";

interface ExportOptions {
  svg: SVGSVGElement;
  seed: string;
  settings: ShapeSettings;
  transparent: boolean;
  size: number;
}

// Separate exports can share a document when pasted inline, even from the same preview.
function scopeArtworkIds(svg: SVGSVGElement) {
  const definitions = svg.querySelectorAll("[id]");
  if (!definitions.length) return;

  const scope = `a${crypto.getRandomValues(new Uint32Array(2)).join("-")}`;
  const ids = new Map<string, string>();
  definitions.forEach((element, index) => {
    const id = `${scope}-${index}`;
    ids.set(element.id, id);
    element.id = id;
  });

  for (const element of svg.querySelectorAll("[href], [mask]")) {
    const href = element.getAttribute("href");
    const target = href?.startsWith("#") && ids.get(href.slice(1));
    if (target) element.setAttribute("href", `#${target}`);

    const mask = element.getAttribute("mask");
    const maskId = mask?.startsWith("url(#") && ids.get(mask.slice(5, -1));
    if (maskId) element.setAttribute("mask", `url(#${maskId})`);
  }
}

function serialize({ svg, seed, settings, transparent, size }: ExportOptions, format: ExportFormat): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", SVG_NS);
  copy.setAttribute("width", String(size));
  copy.setAttribute("height", String(size));
  copy.setAttribute("color", settings.color);
  copy.style.color = settings.color;
  copy.removeAttribute("class");
  if (format === "svg") scopeArtworkIds(copy);

  if (!transparent) {
    const background = document.createElementNS(SVG_NS, "rect");
    background.setAttribute("width", "100%");
    background.setAttribute("height", "100%");
    background.setAttribute("fill", settings.background);
    copy.prepend(background);
  }

  const metadata = document.createElementNS(SVG_NS, "metadata");
  metadata.textContent = JSON.stringify({ generator: "abztract", version: 1, seed, settings });
  copy.append(metadata);
  return new XMLSerializer().serializeToString(copy);
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function rasterize(source: string, size: number): Promise<Blob> {
  if (![1024, 2048, 4096].includes(size)) {
    throw new Error("Choose a supported PNG size: 1024, 2048, or 4096 pixels.");
  }

  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  const canvas = document.createElement("canvas");
  const image = new Image();
  try {
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error("Your browser could not render this shape as a PNG. Try downloading the SVG instead.");
    }
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create a PNG canvas.");
    context.drawImage(image, 0, 0, size, size);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed. Please try again."))),
        "image/png",
      );
    });
  } finally {
    image.removeAttribute("src");
    URL.revokeObjectURL(url);
    // Release the large pixel buffer after encoding, including failed exports.
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function copyArtworkSvg(options: ExportOptions) {
  await navigator.clipboard.writeText(serialize(options, "svg"));
}

export async function downloadArtwork(format: ExportFormat, options: ExportOptions) {
  const source = serialize(options, format);
  const seed = options.seed.replace(/[^a-z0-9_-]/gi, "-").slice(0, 40) || "shape";
  const filename = `abztract-${options.settings.family}-${seed}.${format}`;
  const blob =
    format === "svg"
      ? new Blob([source], { type: "image/svg+xml;charset=utf-8" })
      : await rasterize(source, options.size);
  download(blob, filename);
}
