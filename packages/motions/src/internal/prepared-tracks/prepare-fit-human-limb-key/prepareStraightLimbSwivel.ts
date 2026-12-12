import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineSwivelArcs,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMoviePlantChain,
  IAutoMovieResolvedBone,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelArcs,
  IAutoMovieSwivelNear,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import type { IHumanLimbTrackKeys } from "../IHumanLimbTrackKeys";

/** Continue the swivel of a limb whose displayed joint has no resolved pole. */
export function prepareStraightLimbSwivel(
  { body, limb }: Pick<IHumanLimbTrackKeys, "body" | "limb">,
): (
  fit: IAutoMovieSeededChainFit,
  goal: IAutoMovieHumanLimbGoal,
) => ((swivel: number) => IAutoMovieSwivelNear | undefined) | undefined {
  const chain: IAutoMoviePlantChain = body.chains[limb]!.chain;
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    [chain.upper, chain.lower, chain.effector],
  );
  return (fit, goal) => {
    const seed: IAutoMovieSeededChainFit["seed"] = fit.seed;
    if (seed === null || goal.contact !== undefined || (fit.value?.overshoot ?? 0) > 0)
      return undefined;
    const placed: ReturnType<typeof bones> = bones(fit.pose);
    const root: IAutoMovieResolvedBone = placed[AutoMovieEngineBoneIndex[chain.upper]]!;
    const mid: IAutoMovieResolvedBone = placed[AutoMovieEngineBoneIndex[chain.lower]]!;
    const end: IAutoMovieResolvedBone = placed[AutoMovieEngineBoneIndex[chain.effector]]!;
    const upper: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(mid.worldPosition, root.worldPosition);
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(end.worldPosition, root.worldPosition);
    const length: number = AutoMovieEngineVector3.length(axis);
    // The elbow or knee's circle has film-unresolvable radius at extension.
    // Require forward alignment so a folded chain still owns its fitted pole.
    const along: number = AutoMovieEngineVector3.dot(axis, upper);
    if (
      along <= 0 || along >= length * length ||
      AutoMovieEngineVector3.length(AutoMovieEngineVector3.cross(axis, upper)) >
        length * AutoMovieEngineFilmTolerance.REFINEMENT ||
      AutoMovieEngineVector3.distance(end.worldPosition, goal.point) >
        AutoMovieEngineFilmTolerance.REFINEMENT ||
      (goal.rotation !== undefined &&
        AutoMovieEngineQuaternion.angle(end.worldRotation, goal.rotation) >
          (Math.PI / 180) * AutoMovieEngineRomTolerance)
    ) return undefined;

    const arcs: IAutoMovieSwivelArcs.IArc[] = [];
    for (const arc of [seed.feasible, seed.admitted]) {
      if (arc === undefined) continue;
      const held: IAutoMovieSwivelArcs.IArc | null =
        AutoMovieEngineSwivelArcs.prepareHolding([arc])(seed.swivel);
      if (held !== null) arcs.push(held);
    }
    return (preferred: number): IAutoMovieSwivelNear | undefined => {
      let swivel: number = seed.swivel +
        AutoMovieEngineMath.shortestDegrees(preferred - seed.swivel);
      for (const { from, to } of arcs)
        swivel = Math.min(to, Math.max(from, swivel));
      return Math.abs(swivel - seed.swivel) <= AutoMovieEngineRomTolerance
        ? undefined
        : { ...seed, swivel, prescribed: true, tolerance: AutoMovieEngineRomTolerance };
    };
  };
}
