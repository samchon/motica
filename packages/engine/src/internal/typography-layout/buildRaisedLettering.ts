import type {
  IAutoMovieBuildTextGeometry,
  IAutoMovieFontGlyph,
  IAutoMovieLayoutText,
  IAutoMovieMesh,
  IAutoMoviePlanarRegion,
} from "@automovie/interface";

import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { extrudePlanarRegion } from "../planar-region/extrudePlanarRegion";
import { TOLERANCE } from "./TOLERANCE";
import { layoutText } from "./layoutText";
import { regionsOfGlyph } from "./regionsOfGlyph";

export function buildRaisedLettering(
  props: IAutoMovieBuildTextGeometry.IRaisedProps,
): IAutoMovieMesh {
  if (props.depth <= 0)
    throw new Error(
      `Raised lettering depth must be positive, not ${props.depth}`,
    );
  const tolerance: number = props.tolerance ?? TOLERANCE;
  const checked: ReturnType<typeof layoutText> = layoutText(props);
  if (!checked.success) throw new Error(checked.errors[0]!.reason);
  const layout: IAutoMovieLayoutText.IResult = checked.value;
  const glyphs: Map<number, IAutoMovieFontGlyph> = new Map(
    props.font.glyphs.map(
      (glyph: IAutoMovieFontGlyph): [number, IAutoMovieFontGlyph] => [
        glyph.codePoint,
        glyph,
      ],
    ),
  );
  const solids: Map<number, IAutoMovieMesh[]> = new Map();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const lift: number = props.depth / 2;
  for (const placed of layout.glyphs) {
    let solid: IAutoMovieMesh[] | undefined = solids.get(placed.codePoint);
    if (solid === undefined) {
      const glyph: IAutoMovieFontGlyph = glyphs.get(placed.codePoint)!;
      const regions: ReturnType<typeof regionsOfGlyph> = regionsOfGlyph(glyph, layout.scale, tolerance);
      if (!regions.success) throw new Error(regions.errors[0]!.reason);
      solid = regions.value.map(
        (region: IAutoMoviePlanarRegion): IAutoMovieMesh => {
          try {
            const extruded = extrudePlanarRegion({
              outer: region.outer,
              ...(region.holes === undefined ? {} : { holes: region.holes }),
              depth: props.depth,
            });
            if (!extruded.success) throw new Error(readGeometryFailureReason(extruded));
            return extruded.value;
          } catch (error) {
            throw new Error(
              `Glyph U+${glyph.codePoint.toString(16).toUpperCase().padStart(4, "0")} "${String.fromCodePoint(glyph.codePoint)}" cannot be extruded: ${(error as Error).message}`,
              { cause: error },
            );
          }
        },
      );
      solids.set(placed.codePoint, solid);
    }
    for (const mesh of solid) {
      const base: number = positions.length / 3;
      for (let at: number = 0; at < mesh.positions.length; at += 3)
        positions.push(
          placed.x + mesh.positions[at]!,
          placed.y + mesh.positions[at + 1]!,
          lift + mesh.positions[at + 2]!,
        );
      normals.push(...mesh.normals!);
      uvs.push(...mesh.uvs!);
      for (const index of mesh.indices!) indices.push(base + index);
    }
  }
  return { positions, normals, uvs, indices, skin: null };
}
