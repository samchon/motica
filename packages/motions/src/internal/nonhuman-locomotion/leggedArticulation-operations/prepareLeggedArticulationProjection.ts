import { AutoMovieEngineDefaultJointAxes, AutoMovieEngineMotionChain } from "@automovie/engine";
import type { IAutoMovieMotionChain, IAutoMovieQuaternion } from "@automovie/interface";

/** Bind each link's clinical rotation projection to the chain's rest axes. */
export function prepareLeggedArticulationProjection(
  chain: readonly IAutoMovieMotionChain.ILink[],
): ((rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion)[] {
  return chain.map((link: IAutoMovieMotionChain.ILink) =>
    AutoMovieEngineMotionChain.prepareProjectRotation(
      link.limit,
      link.axes ?? AutoMovieEngineDefaultJointAxes,
    ),
  );
}
