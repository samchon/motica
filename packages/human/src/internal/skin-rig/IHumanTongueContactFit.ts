import type {
  AutoMovieVector3Tuple,
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
  IAutoMovieSignedMeshQueryHit,
} from "@automovie/interface";

import type { prepareHumanSkinTargetShape } from "./prepareHumanSkinTargetShape";

/** A material point of one speech pose and its moving lining, in metres. */
export interface IHumanTongueContactFit {
  tongue: IAutoMovieMesh;
  shape: ReturnType<typeof prepareHumanSkinTargetShape>;
  vertices: readonly number[];
  name: string;
  original: IAutoMovieMeshMorphTarget | undefined;
  /** Material sections under this jaw and its slide before helper motion. */
  carried: Float64Array;
  /** Lower crowns in pose when advancing the tip over the incisors. */
  teeth: Float64Array | undefined;
  /** Whether the contact is at the front pole or the molar dorsum. */
  tip: boolean;
  posed: Float64Array;
  matrices: Float64Array;
  point: AutoMovieVector3Tuple;
  target: AutoMovieVector3Tuple;
  radius: number;
  query: (point: readonly number[]) => IAutoMovieSignedMeshQueryHit;
}
