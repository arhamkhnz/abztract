import type { FAMILIES } from "./families";

export type Point = readonly [number, number];

export interface ShapePath {
  points: Point[];
  closed: boolean;
  holes?: Point[][];
  // Minimum gap or wall thickness in the same coordinates as the points.
  clearance?: number;
}

export type FamilyId = (typeof FAMILIES)[number]["id"];

export type ShapeStyle = "outline" | "solid" | "double" | "woven" | "dashed";
export type FamilyCategory = "curves" | "woven" | "radial" | "geometry" | "texture";

export interface ShapeSettings {
  family: FamilyId;
  style: ShapeStyle;
  frequency: number;
  detail: number;
  phase: number;
  warp: number;
  centerSize: number;
  frameThickness: number;
  stroke: number;
  aspect: number;
  layers: number;
  spacing: number;
  copies: number;
  rotation: number;
  overlay: FamilyId | "none";
  overlayScale: number;
  overlayRotation: number;
  cap: "round" | "butt" | "square";
  color: string;
  background: string;
}

export interface FamilyDefinition<Id extends string = FamilyId> {
  id: Id;
  name: string;
  category: FamilyCategory;
  description: string;
  labels: readonly [string, string];
  // Manual controls can expose more values than the curated Randomize ranges.
  frequencyRange?: readonly [number, number];
  detailRange?: readonly [number, number] | false;
  random: {
    frequency: readonly [number, number];
    detail: readonly [number, number];
    profile?: "line" | "fineLine" | "logo" | "cleanLogo";
    phase?: number;
    upright?: boolean;
  };
  frequency: number;
  detail: number;
  phase: number;
  warp: number;
  style: ShapeStyle;
  stroke: number;
}

export type RenderSettings = Omit<ShapeSettings, "color" | "background">;
export type ShapeGenerator = (settings: RenderSettings) => ShapePath[];
