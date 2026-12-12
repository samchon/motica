import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";

/** The fixed foothold and attitude on a world-anchored stance. */
export interface IQuadrupedHoofTrackWorldAnchor {
  kind: "world";
  point: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
  landed: IAutoMovieTransform;
  released: IAutoMovieTransform;
  ground: AutoMovieArchetypeQuadrupedFooting.ILanding | undefined;
  warnings?: readonly IAutoMovieArchetypeError[];
}
