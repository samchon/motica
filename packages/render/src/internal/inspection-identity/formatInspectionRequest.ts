import type {
  IAutoMovieInspectionColorAssignment,
  IAutoMovieInspectionGrid,
  IAutoMovieInspectionPickPoint,
  IAutoMovieInspectionRequest,
  IAutoMovieInspectionUnderlay,
  IAutoMovieSectionPlane,
} from "@automovie/interface";

import { parseInspectionRequest } from "./parseInspectionRequest";

/**
 * Write an inspection request as the named text values
 * `parseInspectionRequest` reads, so a request made in one host repeats in
 * another as an address or a command line.
 *
 * Keys come in the order of `AutoMovieRenderInspectionKeys`, and a key whose
 * value is the parser's absent value is left out, so the request that asks
 * for nothing is the empty list. Lists are joined by commas, colours written
 * `pattern=rrggbb`, switches are written `1` or `0`, numbers in JavaScript's
 * shortest form that reads back to the same number, and a cut always in its
 * general `px,py,pz:nx,ny,nz` form. For every request the parser returns,
 * parsing the written values gives an equal request.
 *
 * ```ts
 * const address = new URLSearchParams(formatInspectionRequest(request));
 * ```
 */
export function formatInspectionRequest(
  request: IAutoMovieInspectionRequest,
): [key: string, value: string][] {
  const absent: IAutoMovieInspectionRequest = parseInspectionRequest(
    (): undefined => undefined,
  );
  const values: [key: string, value: string][] = [];
  if (request.parts.length !== 0)
    values.push(["parts", request.parts.join(",")]);
  if (request.hide.length !== 0) values.push(["hide", request.hide.join(",")]);
  if (request.shade !== absent.shade) values.push(["shade", request.shade]);
  if (request.depth !== absent.depth) values.push(["depth", request.depth]);
  if (request.pose !== absent.pose) values.push(["pose", request.pose]);
  if (request.surface !== absent.surface)
    values.push(["surface", request.surface ? "1" : "0"]);
  if (request.marks.length !== 0)
    values.push(["marks", request.marks.join(",")]);
  if (request.sliver !== null) values.push(["sliver", String(request.sliver)]);
  if (request.section !== null) {
    const cut: IAutoMovieSectionPlane = request.section;
    values.push([
      "section",
      `${cut.point.x},${cut.point.y},${cut.point.z}:${cut.normal.x},${cut.normal.y},${cut.normal.z}`,
    ]);
  }
  if (request.xray !== absent.xray)
    values.push(["xray", request.xray ? "1" : "0"]);
  if (request.stroke !== absent.stroke)
    values.push(["stroke", String(request.stroke)]);
  if (request.label.length !== 0)
    values.push(["label", request.label.join(",")]);
  if (request.color.length !== 0)
    values.push([
      "color",
      request.color
        .map(
          (entry: IAutoMovieInspectionColorAssignment): string =>
            `${entry.pattern}=${entry.color.toString(16).padStart(6, "0")}`,
        )
        .join(","),
    ]);
  if (request.trail.length !== 0)
    values.push(["trail", request.trail.join(",")]);
  if (request.reach !== absent.reach)
    values.push(["reach", String(request.reach)]);
  if (request.ticks !== absent.ticks)
    values.push(["ticks", String(request.ticks)]);
  if (request.grid !== null) {
    const grid: IAutoMovieInspectionGrid = request.grid;
    values.push([
      "grid",
      `${grid.min.x},${grid.min.z},${grid.max.x},${grid.max.z}@step=${grid.step}@y=${grid.y}`,
    ]);
  }
  if (request.underlay !== null) {
    const underlay: IAutoMovieInspectionUnderlay = request.underlay;
    const placement: string =
      underlay.kind === "corners"
        ? `:${underlay.min.x},${underlay.min.z},${underlay.max.x},${underlay.max.z}`
        : underlay.pins
            .map(
              ({ pixel, floor }: IAutoMovieInspectionUnderlay.IPin): string =>
                `@pin=${pixel.u},${pixel.v},${floor.x},${floor.z}`,
            )
            .join("");
    values.push([
      "underlay",
      `${underlay.name}${placement}@y=${underlay.y}@opacity=${underlay.opacity}`,
    ]);
  }
  if (request.pick.length !== 0)
    values.push([
      "pick",
      request.pick
        .map(
          (point: IAutoMovieInspectionPickPoint): string =>
            `${point.u}:${point.v}`,
        )
        .join(","),
    ]);
  return values;
}
