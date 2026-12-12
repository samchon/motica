import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionChain,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILeggedArticulationClosureGuide } from "../ILeggedArticulationClosureGuide";
import { prepareAdvance } from "../prepareAdvance";
import { prepareLeggedArticulationProjection } from "../prepareLeggedArticulationProjection";
import { prepareBend } from "./prepareBend";

/** A three-link chain's first two links onto the tip's joint, the tip after. */
export function prepareReachTip(
  chain: readonly IAutoMovieMotionChain.ILink[],
  side: IAutoMovieVector3,
): (
  parent: IAutoMovieRigidTransform,
  guides: readonly IAutoMovieQuaternion[],
  tip: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  guide?: ILeggedArticulationClosureGuide,
) => IAutoMovieQuaternion[] {
  const bending: ReturnType<typeof prepareBend> = prepareBend(
    [chain[0]!, chain[1]!],
    side,
    chain[2]!.rest.position,
  );
  const advanceFirst: ReturnType<typeof prepareAdvance> = prepareAdvance(
    chain[0]!.rest,
  );
  const advanceSecond: ReturnType<typeof prepareAdvance> = prepareAdvance(
    chain[1]!.rest,
  );
  const project: ReturnType<typeof prepareLeggedArticulationProjection> =
    prepareLeggedArticulationProjection(chain);
  return (
    parent: IAutoMovieRigidTransform,
    guides: readonly IAutoMovieQuaternion[],
    tip: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    guide?: ILeggedArticulationClosureGuide,
  ): IAutoMovieQuaternion[] => {
    const rotations: IAutoMovieQuaternion[] = guides.map(
      (value: IAutoMovieQuaternion, index: number): IAutoMovieQuaternion =>
        project[index]!(value),
    );
    const first: IAutoMovieRigidTransform = advanceFirst(parent, rotations[0]!);
    const pair: readonly IAutoMovieQuaternion[] | null = bending(
      [rotations[0]!, rotations[1]!],
      parent,
      first.position,
      tip,
      guide?.bend,
    );
    if (pair !== null) {
      rotations[0] = pair[0]!;
      rotations[1] = pair[1]!;
    }
    const carried: IAutoMovieRigidTransform = advanceSecond(
      advanceFirst(parent, rotations[0]!),
      rotations[1]!,
    );
    rotations[2] = project[2]!(AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(
          AutoMovieEngineQuaternion.multiply(
            carried.rotation,
            chain[2]!.rest.rotation,
          ),
        ),
        rotation,
      ),
    ));
    return rotations;
  };
}
