"use client";

import { useRef, useState } from "react";
import { copyArtworkSvg, downloadArtwork, type ExportFormat } from "../_lib/export";
import { toShapeSettings } from "../_lib/dial-config";
import { createShareUrl } from "../_lib/url-state";
import { Artwork } from "./artwork";
import { GeneratorControls } from "./generator-controls";
import { useGenerator } from "./use-generator";

export function Generator() {
  const svgRef = useRef<SVGSVGElement>(null);
  const exporting = useRef(false);
  const [error, setError] = useState("");
  const { values, setValues } = useGenerator();
  if (!values) return null;

  const settings = toShapeSettings(values);
  const options = {
    seed: values.seed,
    settings,
    transparent: values.export.transparent,
    size: Number(values.export.pngSize),
  };

  async function copy(type: "link" | "svg") {
    if (!values || !svgRef.current) return;
    setError("");
    try {
      if (type === "link") {
        await navigator.clipboard.writeText(createShareUrl(window.location.href, values).href);
      } else {
        await copyArtworkSvg({ ...options, svg: svgRef.current });
      }
    } catch {
      setError(
        type === "link"
          ? "Could not copy the link. You can copy it from the address bar."
          : "Could not copy the SVG. Try downloading it instead.",
      );
    }
  }

  async function download(format: ExportFormat) {
    if (!svgRef.current || exporting.current) return;
    exporting.current = true;
    setError("");
    try {
      await downloadArtwork(format, { ...options, svg: svgRef.current });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The download failed. Please try again.");
    } finally {
      exporting.current = false;
    }
  }

  return (
    <main style={{ backgroundColor: settings.background }} aria-label="Abztract shape generator">
      <div className="grid min-h-svh place-items-center p-6">
        <Artwork
          settings={settings}
          svgRef={svgRef}
          className="block aspect-square h-auto w-[min(52vmin,560px,100%)] max-[760px]:w-[min(65vw,360px,76svh)]"
        />
      </div>
      <footer
        className="fixed bottom-5 left-5 max-w-[calc(100vw-40px)] text-xs leading-relaxed"
        style={{ color: settings.color }}
      >
        <p className="m-0">
          <span className="opacity-60">Made by </span>
          <a
            href="https://github.com/arhamkhnz"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4 opacity-60 hover:opacity-100"
          >
            arhamkhnz
          </a>
          <span className="opacity-60">. The source code is available on </span>
          <a
            href="https://github.com/arhamkhnz/abztract"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4 opacity-60 hover:opacity-100"
          >
            GitHub
          </a>
          <span className="opacity-60">.</span>
        </p>
      </footer>
      <GeneratorControls values={values} onChange={setValues} onCopy={copy} onDownload={download} />
      {error && (
        <p
          className="pointer-events-none fixed bottom-20 left-5 z-[10000] m-0 max-w-[min(360px,calc(100vw-40px))] rounded-md bg-[#202020] px-3 py-2 text-xs leading-normal text-foreground"
          role="alert"
        >
          {error}
        </p>
      )}
    </main>
  );
}
