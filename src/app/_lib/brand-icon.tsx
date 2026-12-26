import { ImageResponse } from "next/og";
import { DEFAULT_SETTINGS } from "./families";
import { VIEWBOX_SIZE } from "./geometry";
import { renderSymbol } from "./render-symbol";

export function createLogoSvg() {
  const size = VIEWBOX_SIZE;
  const { color, background } = DEFAULT_SETTINGS;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" color="${color}" role="img" aria-label="Abztract"><rect width="${size}" height="${size}" fill="${background}"/>${renderSymbol(DEFAULT_SETTINGS, "abztract-icon")}</svg>`;
}

export function createPngIcon(size: number) {
  const source = `data:image/svg+xml;base64,${Buffer.from(createLogoSvg()).toString("base64")}`;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: DEFAULT_SETTINGS.background }}>
      <img src={source} alt="Abztract" width={size} height={size} />
    </div>,
    { width: size, height: size },
  );
}
