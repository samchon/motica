import type {
  IAutoMovieBuildTextGeometry,
  IAutoMovieConstraintError,
  IAutoMovieFontGlyph,
  IAutoMovieGeometryError,
  IAutoMovieLayoutText,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
  IAutoMovieTessellation,
} from "@automovie/interface";

import { triangulateRegion } from "../planar-region/triangulateRegion";
import { TOLERANCE } from "./TOLERANCE";
import { layoutText } from "./layoutText";
import { regionsOfGlyph } from "./regionsOfGlyph";

export function buildTextGeometry(
  props: IAutoMovieBuildTextGeometry.IProps,
): IAutoMovieResult<IAutoMovieTessellation, IAutoMovieConstraintError | IAutoMovieGeometryError, IAutoMovieTessellation | null> {
  const tolerance: number = props.tolerance ?? TOLERANCE;
  if (tolerance <= 0)
    return { success: false, value: null, errors: [{
      domain: "constraint", kind: "range", severity: "error",
      path: "$input.tolerance", value: tolerance, expected: "A positive chord tolerance",
      reason: `Curve flattening tolerance must be positive, not ${tolerance}`,
      fix: "Supply the positive permitted distance from the glyph outline.",
    }] };
  const checked: ReturnType<typeof layoutText> = layoutText(props);
  if (!checked.success) return checked;
  const layout: IAutoMovieLayoutText.IResult = checked.value;
  const glyphs: Map<number, IAutoMovieFontGlyph> = new Map(
    props.font.glyphs.map(
      (glyph: IAutoMovieFontGlyph): [number, IAutoMovieFontGlyph] => [
        glyph.codePoint,
        glyph,
      ],
    ),
  );
  const shapes: Map<number, IAutoMovieRegionTriangulation[] | null> = new Map();
  const errors: (IAutoMovieConstraintError | IAutoMovieGeometryError)[] = [];
  const out: IAutoMovieTessellation = {
    positions: [],
    normals: [],
    indices: [],
  };
  for (const placed of layout.glyphs) {
    let shape: IAutoMovieRegionTriangulation[] | null | undefined = shapes.get(
      placed.codePoint,
    );
    if (shape === undefined) {
      const glyph: IAutoMovieFontGlyph = glyphs.get(placed.codePoint)!;
      const regions: ReturnType<typeof regionsOfGlyph> =
        regionsOfGlyph(glyph, layout.scale, tolerance);
      if (!regions.success) {
        const path: string = `$input.font.glyphs[${props.font.glyphs.indexOf(glyph)}]`;
        errors.push(...regions.errors.map((error): IAutoMovieConstraintError => ({
          ...error, path: `${path}${error.path.slice("$input".length)}`,
        })));
        shapes.set(placed.codePoint, null);
        continue;
      }
      const firstError: number = errors.length;
      shape = [];
      for (const region of regions.value) {
        const triangulated: ReturnType<typeof triangulateRegion> =
          triangulateRegion(region.outer, region.holes ?? [], "polygon");
        if (triangulated.success) shape.push(triangulated.value);
        else {
          const path: string = `$input.font.glyphs[${props.font.glyphs.indexOf(glyph)}].contours`;
          errors.push(...triangulated.errors.map((error): IAutoMovieGeometryError => ({
            ...error, path,
            value: { glyph: glyph.codePoint, outline: error.value },
          })));
        }
      }
      if (errors.length !== firstError) shape = null;
      shapes.set(placed.codePoint, shape);
    }
    if (shape === null) continue;
    for (const triangulation of shape) {
      const base: number = out.positions.length / 3;
      for (const point of triangulation.points) {
        out.positions.push(placed.x + point.x, placed.y + point.y, 0);
        out.normals.push(0, 0, 1);
      }
      for (const index of triangulation.triangles)
        out.indices.push(base + index);
    }
  }
  return errors.length === 0 ? { success: true, value: out }
    : { success: false, value: out.indices.length === 0 ? null : out, errors };
}
