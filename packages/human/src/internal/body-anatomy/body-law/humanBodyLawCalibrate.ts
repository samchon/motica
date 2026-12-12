import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodyLaw,
  IAutoMovieHumanParameters,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyLaneRealize } from "../body-lane/humanBodyLaneRealize";
import { humanBodyLawDefine } from "./humanBodyLawDefine";

/**
 * Complete the normal calibration by realizing its exact shared source
 * definition.
 *
 * @evidence contracts/common.md#principled-implementation Realizes the identical definition root and preserves the existing complete calibration fields.
 * @evidence contracts/common.md#clear-and-simple-design Keeps source assembly and full realization sequential and explicit.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Always performs full realization; the source inspection path is a separate typed definition.
 * @evidence contracts/common.md#meaningful-documentation Names the shared stage without presenting it as a completed body.
 * @evidence contracts/performance.md#efficient-algorithms Builds the source once and realizes it once.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses source metadata, head composition and bind joints directly.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Publishes fresh calibration records without retaining the definition globally.
 */
export function humanBodyLawCalibrate(
  params: IAutoMovieHumanParameters,
): IAutoMovieResult<IAutoMovieHumanBodyLaw.IOutput, IAutoMovieGeometryError, null> {
  const authored = humanBodyLawDefine(
    params,
  );
  if (!authored.success) return authored;
  const definition = authored.value;
  const { standing, head: headLane, skeleton } = definition;
  const lane: IAutoMovieHumanBodyLane.IOutput =
    humanBodyLaneRealize(definition.lane);
  const value: IAutoMovieHumanBodyLaw.IOutput = {
    body: {
      ...standing,
      chains: lane.chains,
      events: [],
      poles: [],

      // Eye frames and attachments belong to the same generating head.

      // The lane's tree owns its trims; no old aperture assembly survives.
      apertures: [],
      eyes: headLane.eyes,
      head: headLane.landmarks,
      stature: headLane.stature,
      merges: undefined,
      bodies: lane.bodies,
      appendages: undefined,

      // The nail windows named stations of the old digit chains; nail

      // plates on the new digits remain (`log-body.md`).
      nails: undefined,
      diagnostics: [...(standing.diagnostics ?? []), ...lane.diagnostics],
      skeleton,
    },
    vermilion: headLane.vermilion,
  };
  return { success: true, value };
}
