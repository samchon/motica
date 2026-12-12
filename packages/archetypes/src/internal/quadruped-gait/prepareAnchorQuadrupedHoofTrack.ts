import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { IQuadrupedHoofTrackStance } from "./IQuadrupedHoofTrackStance";
import type { QuadrupedHoofTrackAnchor } from "./QuadrupedHoofTrackAnchor";
import { centreQuadrupedHoofTrack } from "./centreQuadrupedHoofTrack";
import { footprintQuadrupedHoofTrack } from "./footprintQuadrupedHoofTrack";
import { releaseQuadrupedSwingChord } from "./releaseQuadrupedSwingChord";

/** Prepare the committed stance's foothold, including any authored surface. */
export function prepareAnchorQuadrupedHoofTrack(
  rest: IAutoMovieVector3,
  stance: IQuadrupedHoofTrackStance,
  under: number,
  worldAnchors: boolean,
  footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined,
  clear: (point: IAutoMovieVector3) => IAutoMovieVector3,
): QuadrupedHoofTrackAnchor {
  if (!worldAnchors && footing === undefined)
    return {
      kind: "straight",
      local: centreQuadrupedHoofTrack(rest.z, stance.travel, under),
      progress: stance.landed.progress,
      travel: stance.travel,
    };
  const landed: IAutoMovieTransform = stance.landed.placement;
  const foot: IAutoMovieVector3 = clear(
    footprintQuadrupedHoofTrack(rest, stance, under),
  );
  const landing: ReturnType<AutoMovieArchetypeQuadrupedFooting.IPlan["landing"]> | undefined =
    footing?.landing(foot, landed.rotation);
  // Missing terrain refuses when a read actually needs this foothold.
  if (landing?.success === false)
    return {
      kind: "uncovered",
      errors: landing.errors,
      ...(landing.warnings === undefined ? {} : { warnings: landing.warnings }),
    };
  const ground: AutoMovieArchetypeQuadrupedFooting.ILanding | undefined = landing?.value;
  return {
    kind: "world",
    point: ground?.point ?? foot,
    rotation: ground?.rotation ?? landed.rotation,
    landed,
    released: releaseQuadrupedSwingChord(stance),
    ground,
    ...(landing?.warnings === undefined ? {} : { warnings: landing.warnings }),
  };
}
