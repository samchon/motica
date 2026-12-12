import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanSkeletonLaw,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSkeletonLawBody } from "./humanSkeletonLawBody";
import { humanSkeletonLawComplete } from "./humanSkeletonLawComplete";

/**
 * Place every bone and retain the actual hand sources that own its joints.
 *
 * @param root Stature and the diagnostic sink; no source chain, event or pole
 *   is read.
 * @param inputs The limbs' inputs in calibration millimetres.
 * @returns Bones in parent-before-child order and their identical sided hand
 *   definitions.
 * @evidence contracts/common.md#principled-implementation Uses generating head/trunk references and pure limb anatomy before skin, retaining each hand's actual material frame beside its bind joints.
 * @evidence contracts/common.md#clear-and-simple-design One anatomical record supplies both skeleton and original body-curve consumers.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No polygon/ray/skin readback or normal reconstructed from already flexed phalanges places a hand.
 * @evidence contracts/common.md#meaningful-documentation Separates calibration units, joint definitions, bind conventions and retained source material directions.
 * @evidence contracts/performance.md#efficient-algorithms Places a fixed anatomical manifest with fixed-size vector arithmetic and source lookups.
 * @evidence contracts/performance.md#reuse-equivalent-work The same hand records produce bind joints and the ten digit source definitions.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned bones and source records without a global cache or retained calibration.
 */
export function humanSkeletonLawDefine(
  root: IAutoMovieHumanBodyCalibration,
  inputs: IAutoMovieHumanSkeletonLaw.IInputs,
): IAutoMovieResult<IAutoMovieHumanSkeletonLaw.IOutput, IAutoMovieGeometryError, null> {
  const body = humanSkeletonLawBody(root, {
      ...inputs,
      neckBase: inputs.head.skeleton.neckBase,
      neckRadius: inputs.head.skeleton.neckRadius,
    });
  if (!body.success) return body;
  return {
    success: true,
    value: humanSkeletonLawComplete(body.value, inputs.head, root.stature),
  };
}
