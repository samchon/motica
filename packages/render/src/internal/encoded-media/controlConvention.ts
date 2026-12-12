import type {
  AutoMovieGuidePass,
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
  IAutoMovieControlRecord,
  IAutoMovieSemanticMask,
} from "@automovie/interface";

import { DEPTH_NORMALIZATION_RANGE } from "../render-modes/DEPTH_NORMALIZATION_RANGE";
import { EDGE_WIDTH } from "../render-modes/EDGE_WIDTH";

/**
 * The pixel convention a control channel was drawn with, as the draw page
 * draws it.
 *
 * The draw page applies every pass through `applyRenderMode` with its
 * defaults unless the run selects a preset: `depth` normalizes over
 * `DEPTH_NORMALIZATION_RANGE` as `linear`, or per frame over the frame's own
 * inverse-depth minimum/maximum as `relative-inverse`; `pose` draws COCO-18
 * keypoints with hands as `coco18`, or bone segments as `bone-segments`.
 * `outline` extrudes by `EDGE_WIDTH`. The `mask` pass picks its palette in
 * the page, so its convention comes from the palette the page reported:
 * semantic with the palette's digest and entries, or positional when the
 * scene carries none.
 *
 * @param pass The control pass the channel was drawn with.
 * @param semanticMask The palette the page reported, or null when the scene
 *   carries none.
 * @param presets The depth/pose presets the run selected, when it did.
 * @returns The convention a reader of the channel's pixels needs.
 */
export function controlConvention(
  pass: Exclude<AutoMovieGuidePass, "beauty">,
  semanticMask: IAutoMovieSemanticMask | null,
  presets?: {
    depth?: AutoMovieInspectionDepthPreset;
    pose?: AutoMovieInspectionPosePreset;
  },
): IAutoMovieControlRecord.IConvention {
  switch (pass) {
    case "depth":
      return presets?.depth === "relative"
        ? { pass, kind: "relative-inverse", near: "bright" }
        : {
            pass,
            kind: "linear",
            rangeMetres: DEPTH_NORMALIZATION_RANGE,
          };
    case "mask":
      return semanticMask === null
        ? { pass, kind: "positional" }
        : {
            pass,
            kind: "semantic",
            digest: semanticMask.digest,
            entries: semanticMask.entries,
          };
    case "normal":
      return { pass, kind: "camera" };
    case "outline":
      return {
        pass,
        kind: "inverted-hull",
        edgeWidth: EDGE_WIDTH,
      };
    case "pose":
      return presets?.pose === "bone-segments"
        ? { pass, kind: "bone-segments" }
        : { pass, kind: "coco18", face: true, hands: true };
    case "albedo":
      return { pass, kind: "base-colour" };
    case "graphics":
      return { pass, kind: "straight-alpha" };
  }
}
