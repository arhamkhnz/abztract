import { memo, useId } from "react";
import type { Ref } from "react";
import { getFamily } from "../_lib/families";
import { VIEWBOX_SIZE } from "../_lib/geometry";
import { renderSymbol } from "../_lib/render-symbol";
import type { RenderSettings, ShapeSettings } from "../_lib/types";

interface ArtworkProps {
  settings: ShapeSettings;
  svgRef?: Ref<SVGSVGElement>;
  className?: string;
  thumbnail?: boolean;
}

// Scalar props keep color, background and export edits out of the geometry renderer.
const SymbolPaths = memo(function SymbolPaths(settings: RenderSettings) {
  const id = useId().replace(/[^a-z0-9_-]/gi, "");
  // The engine emits numeric geometry and fixed attributes. User text never enters this markup.
  return <g dangerouslySetInnerHTML={{ __html: renderSymbol(settings, `symbol-${id}`) }} />;
});

export function Artwork({ settings, svgRef, className, thumbnail = false }: ArtworkProps) {
  const { color, background: _background, ...geometry } = settings;

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
      className={className}
      style={{ color }}
      role={thumbnail ? undefined : "img"}
      aria-hidden={thumbnail || undefined}
      aria-label={thumbnail ? undefined : `${getFamily(settings.family).name} symbol`}
    >
      <SymbolPaths {...geometry} />
    </svg>
  );
}
