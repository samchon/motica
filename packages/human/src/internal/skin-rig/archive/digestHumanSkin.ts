import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineText,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionRealization,
  IAutoMovieHumanSegmentFrame,
} from "@automovie/interface";

import { HUMAN_BODY_DRIVERS_METAHUMAN } from "../../body-rig/HUMAN_BODY_DRIVERS_METAHUMAN";
import { HUMAN_BODY_HELPERS_METAHUMAN } from "../../body-rig/HUMAN_BODY_HELPERS_METAHUMAN";
import { HUMAN_BODY_WEIGHTS_METAHUMAN } from "../../body-rig/HUMAN_BODY_WEIGHTS_METAHUMAN";
import { HUMAN_BODY_WEIGHTS_HM08 } from "../../body-weights/HUMAN_BODY_WEIGHTS_HM08";
import { HUMAN_EYE_TURN } from "../../eye-rig/HUMAN_EYE_TURN";
import { HUMAN_LID_LAW } from "../../eye-rig/HUMAN_LID_LAW";
import { HUMAN_LID_OUTER } from "../../eye-rig/HUMAN_LID_OUTER";
import { HUMAN_FACE_UNITS_HM08 } from "../../face-units/HUMAN_FACE_UNITS_HM08";
import { HUMAN_MOUTH_ROUNDED_END } from "../../head/mouth-construction/HUMAN_MOUTH_ROUNDED_END";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { HUMAN_MOUTH_PRIOR_TONGUE } from "../../head/mouth-prior/HUMAN_MOUTH_PRIOR_TONGUE";
import { HUMAN_MOUTH_CLOSED } from "../../head/mouth/HUMAN_MOUTH_CLOSED";
import { HUMAN_MOUTH_SAMPLES } from "../../head/mouth/HUMAN_MOUTH_SAMPLES";
import { HUMAN_JAW_METAHUMAN } from "../HUMAN_JAW_METAHUMAN";
import { HUMAN_MOUTH_LINING_OWNERS } from "../HUMAN_MOUTH_LINING_OWNERS";
import { HUMAN_SPOKEN_VISEMES } from "../HUMAN_SPOKEN_VISEMES";
import { HUMAN_TONGUE_METAHUMAN } from "../HUMAN_TONGUE_METAHUMAN";
import { HUMAN_VISEME_TONGUE_CONTACTS } from "../HUMAN_VISEME_TONGUE_CONTACTS";
import type { IPrepareHumanSkinOptions } from "../IPrepareHumanSkinOptions";
import { PREPARED_SKIN_VERSION } from "./PREPARED_SKIN_VERSION";
import { digestSkinArgument } from "./digestSkinArgument";
import { digestSkinField } from "./digestSkinField";

/**
 * Hash the builder and sorted arguments as Anny's cache_builder does
 * (naver/anny@8f35dc2d, src/anny/models/model_data.py). Hash each flat mesh
 * field as little-endian doubles to preserve every bit without a mesh-sized
 * string. The builder name stays constant under bundler minification.
 */
export function digestHumanSkin(
  mesh: IAutoMovieConstructionRealization.IMesh,
  frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
  options: IPrepareHumanSkinOptions,
): string {
  const tongueContact: boolean =
    mesh.owners.includes("mouth.sac") &&
    options.mouthPieces?.some(
      (piece: NonNullable<IPrepareHumanSkinOptions["mouthPieces"]>[number]): boolean =>
        piece.name === "mouth.tongue",
    ) === true;
  return digestSkinArgument({
    builder: "AutoMovieHumanPreparedSkin.prepare",
    version: PREPARED_SKIN_VERSION,
    positions: digestSkinField(mesh.positions),
    indices: digestSkinField(mesh.indices),
    coordinates: digestSkinField(mesh.coordinates),
    owners: mesh.owners,
    frames: Object.fromEntries(frames),
    options,
    data: [
      HUMAN_FACE_UNITS_HM08,
      HUMAN_JAW_METAHUMAN,
      HUMAN_TONGUE_METAHUMAN,
      // deriveHumanTongueRig reads the resting sections even without a tongue mesh.
      HUMAN_MOUTH_PRIOR_TONGUE,
      HUMAN_MOUTH_ROUNDED_END,
      // A face without a realized cut binds against the sampled mouth line.
      HUMAN_MOUTH_SAMPLES,
      // Speech limits lip compression even when the mesh has no oral lining.
      HUMAN_MOUTH_PRIOR_MUCOSA,
      ...(tongueContact ? [HUMAN_MOUTH_CLOSED] : []),
      ...(options.contact === false
        ? []
        : [AutoMovieEngineFilmTolerance.REFINEMENT]),
      HUMAN_SPOKEN_VISEMES,
      HUMAN_VISEME_TONGUE_CONTACTS,
      [...HUMAN_MOUTH_LINING_OWNERS].sort(AutoMovieEngineText.compareCodeUnits),
      HUMAN_EYE_TURN,
      ...((options.eyePieces?.length ?? 0) === 0
        ? []
        : [HUMAN_LID_LAW, HUMAN_LID_OUTER]),
      ...(options.bodyRig === true
        ? [
            HUMAN_BODY_DRIVERS_METAHUMAN,
            HUMAN_BODY_HELPERS_METAHUMAN,
            HUMAN_BODY_WEIGHTS_METAHUMAN,
            HUMAN_BODY_WEIGHTS_HM08,
          ]
        : []),
    ].map(digestSkinArgument),
  });
}
