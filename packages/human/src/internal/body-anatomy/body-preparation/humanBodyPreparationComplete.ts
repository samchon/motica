import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBodyPreparation,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanSkeletonLaw,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSkeletonLawComplete } from "../../kinematics/skeleton-law/humanSkeletonLawComplete";

/** Explicitly add actual head/eye and full skeleton metadata to the same originals; no raw request is made. */
export function humanBodyPreparationComplete(
  original: IAutoMovieHumanBodySources.IOriginal,
): IAutoMovieResult<IAutoMovieHumanBodyPreparation.IOutput, IAutoMovieGeometryError, null> {
  const authored = original.headSource();
  if (!authored.success) return authored;
  const head = authored.value;
  const trunk = original.trunkSolution();
  if (!trunk.success) return trunk;
  const solution = trunk.value;
  const standing: IAutoMovieHumanBodyCalibration = {
    stature: original.stature,
    chains: [],
    events: [],
    poles: [],
    apertures: [],
    eyes: head.eyes,
    head: head.landmarks,
    trunk: solution.landmarks,
    diagnostics: original.diagnostics,
  };
  const bodyAnatomy = original.bodyAnatomy();
  if (!bodyAnatomy.success) return bodyAnatomy;
  const anatomy: IAutoMovieHumanSkeletonLaw.IOutput =
    humanSkeletonLawComplete(bodyAnatomy.value, head, original.stature);
  const boundary = original.neckBoundary();
  if (!boundary.success) return boundary;
  const common = original.common();
  if (!common.success) return common;
  return {
    success: true,
    value: {
      ...original,
      ...common.value,
      neckConnection: boundary.value.connection,
      seat: boundary.value.seat,
      head,
      standing,
      anatomy,
      trunkPlacement: { solution, calibration: standing },
    },
  };
}
