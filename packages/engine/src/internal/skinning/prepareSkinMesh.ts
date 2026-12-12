import type {
  AutoMovieHumanoidBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointAxes,
  IAutoMovieMesh,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import { prepareSkinMeshInto } from "./prepareSkinMeshInto";

export function prepareSkinMesh(
  mesh: IAutoMovieMesh,
  rest: readonly IAutoMovieResolvedBone[],
  helpers?: readonly IAutoMovieHelperBone[],
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
): (
  posed: readonly IAutoMovieResolvedBone[],
  morphWeights?: readonly (number | undefined)[],
  helperPoses?: readonly IAutoMovieHelperPose[],
) => number[] {
  const into: (
    posed: readonly IAutoMovieResolvedBone[],
    out: Float64Array,
    morphWeights?: readonly (number | undefined)[],
    helperPoses?: readonly IAutoMovieHelperPose[],
  ) => Float64Array = prepareSkinMeshInto(mesh, rest, helpers, jointAxes);
  const scratch: Float64Array = new Float64Array(mesh.positions.length);
  return (
    posed: readonly IAutoMovieResolvedBone[],
    morphWeights?: readonly (number | undefined)[],
    helperPoses?: readonly IAutoMovieHelperPose[],
  ): number[] => {
    into(posed, scratch, morphWeights, helperPoses);
    const output: number[] = new Array<number>(scratch.length);
    for (let i: number = 0; i < scratch.length; ++i) output[i] = scratch[i]!;
    return output;
  };
}
