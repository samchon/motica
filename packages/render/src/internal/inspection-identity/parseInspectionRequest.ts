import type { IAutoMovieInspectionRequest } from "@automovie/interface";

import { DEPTH_PRESETS } from "./DEPTH_PRESETS";
import { INSPECTION_REACH } from "./INSPECTION_REACH";
import { POSE_PRESETS } from "./POSE_PRESETS";
import { SHADES } from "./SHADES";
import { STROKE } from "./STROKE";
import { TICKS } from "./TICKS";
import { colors } from "./colors";
import { flag } from "./flag";
import { isDepthPreset } from "./isDepthPreset";
import { isPosePreset } from "./isPosePreset";
import { isShade } from "./isShade";
import { list } from "./list";
import { parseInspectionRequestGrid } from "./parseInspectionRequestGrid";
import { parseInspectionRequestSection } from "./parseInspectionRequestSection";
import { parseInspectionRequestUnderlay } from "./parseInspectionRequestUnderlay";
import { picks } from "./picks";
import { readPositiveInspectionNumber } from "./readPositiveInspectionNumber";

/**
 * Read an inspection request from named text values, the form both a page
 * address and a command line supply.
 *
 * `read` returns the text of a key, or null or undefined when the key is
 * absent. A key that is present without a value reads as the empty string,
 * which turns a switch on. `AutoMovieRenderInspectionKeys` lists every key
 * read, and `formatInspectionRequest` writes a request back as these values.
 *
 * | Key             | Text                                                                                                                                                                                                                                                                                    | Absent             |
 * | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
 * | `parts`, `hide` | Path patterns separated by commas                                                                                                                                                                                                                                                       | No pattern         |
 * | `shade`         | `beauty`, `depth`, `mask`, `normal`, `outline`, `pose`, `albedo`, `clay` or `faces`                                                                                                                                                                                                     | `beauty`           |
 * | `depth`         | `linear` or `relative`, the normalization of the `depth` shade                                                                                                                                                                                                                          | `linear`           |
 * | `pose`          | `coco18` or `bone-segments`, what the `pose` shade draws                                                                                                                                                                                                                                | `coco18`           |
 * | `surface`       | A switch                                                                                                                                                                                                                                                                                | On                 |
 * | `marks`         | Kind patterns separated by commas, such as `curve/section,defect`                                                                                                                                                                                                                       | No mark            |
 * | `sliver`        | A positive aspect limit                                                                                                                                                                                                                                                                 | No sliver measured |
 * | `section`       | `x:0.2` cuts away everything beyond x = 0.2 m, `-x:0.2` everything before it, likewise `y` and `z`; or `px,py,pz:nx,ny,nz`, a point in metres and the direction cut away                                                                                                                | No cut             |
 * | `xray`          | A switch                                                                                                                                                                                                                                                                                | Off                |
 * | `stroke`        | A positive width in output pixels                                                                                                                                                                                                                                                       | 3                  |
 * | `label`         | Path patterns separated by commas                                                                                                                                                                                                                                                       | No label           |
 * | `color`         | `pattern=rrggbb` pairs separated by commas, such as `hero/arm=ff8800,curve/section=00ff00`                                                                                                                                                                                              | No colour          |
 * | `trail`         | Path patterns of the objects whose travel is drawn, separated by commas                                                                                                                                                                                                                 | No trail           |
 * | `reach`         | Seconds a trail samples before and after the drawn second, positive                                                                                                                                                                                                                     | 1                  |
 * | `ticks`         | Trail samples per second, positive                                                                                                                                                                                                                                                      | 5                  |
 * | `grid`          | `x0,z0,x1,z1`, a floor rectangle in metres, with optional `@step=` a positive spacing (1) and `@y=` the floor height (0); at most 1,000 steps along each axis                                                                                                                           | No grid            |
 * | `underlay`      | `name:x0,z0,x1,z1`, a supplied reference image from its top-left to its bottom-right floor corner, or `name@pin=u0,v0,x0,z0@pin=u1,v1,x1,z1`, two image pixels from its top-left corner with the floor points they show; either with optional `@y=` (0) and `@opacity=` in (0, 1] (0.5) | No underlay        |
 * | `pick`          | `u:v` points separated by commas, fractions of the picture from its top-left corner in [0, 1]                                                                                                                                                                                           | No point           |
 *
 * A switch is on for the empty string, `1` or `true` and off for `0` or
 * `false`. Any other text, an unknown shade or a number out of range throws
 * an `Error` that names the key, the text and what is accepted. Mark kinds
 * are not checked here, because their producers own them; `applyInspection`
 * refuses a kind pattern that matches no kind it is given.
 *
 * ```ts
 * const request = parseInspectionRequest((key) =>
 *   url.searchParams.get(key),
 * );
 * ```
 */
export function parseInspectionRequest(
  read: (key: string) => string | null | undefined,
): IAutoMovieInspectionRequest {
  const shade: string = read("shade") ?? "beauty";
  if (!isShade(shade))
    throw new Error(
      `Inspection shade "${shade}" is not one of ${Object.keys(SHADES).join(", ")}`,
    );
  const depthText: string = read("depth") ?? "linear";
  if (!isDepthPreset(depthText))
    throw new Error(
      `Inspection depth preset "${depthText}" is not one of ${Object.keys(DEPTH_PRESETS).join(", ")}`,
    );
  const poseText: string = read("pose") ?? "coco18";
  if (!isPosePreset(poseText))
    throw new Error(
      `Inspection pose preset "${poseText}" is not one of ${Object.keys(POSE_PRESETS).join(", ")}`,
    );
  return {
    parts: list(read("parts")),
    hide: list(read("hide")),
    shade,
    depth: depthText,
    pose: poseText,
    surface: flag("surface", read("surface"), true),
    marks: list(read("marks")),
    sliver: readPositiveInspectionNumber("sliver", read("sliver")),
    section: parseInspectionRequestSection(read("section")),
    xray: flag("xray", read("xray"), false),
    stroke: readPositiveInspectionNumber("stroke", read("stroke")) ?? STROKE,
    label: list(read("label")),
    color: colors(read("color")),
    trail: list(read("trail")),
    reach: readPositiveInspectionNumber("reach", read("reach")) ?? INSPECTION_REACH,
    ticks: readPositiveInspectionNumber("ticks", read("ticks")) ?? TICKS,
    grid: parseInspectionRequestGrid(read("grid")),
    underlay: parseInspectionRequestUnderlay(read("underlay")),
    pick: picks(read("pick")),
  };
}
