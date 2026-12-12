import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { prepareShareEquineBankArchetype } from "../equine-body-placement/prepareShareEquineBankArchetype";
import type { IQuadrupedRidePoseGoal } from "./IQuadrupedRidePoseGoal";

/**
 * A hind hoof's goal while the horse slides: held `TUCK` forward under the body
 * in its frame, so it travels with the body down the face, laid on the face
 * beneath it, its hock folded `HOCK` beyond neutral.
 */
export function prepareGoalEquineBankArchetype(
  windows: readonly AutoMovieArchetypeEquineBank.IWindow[],
  neutral: IAutoMovieVector3,
  attachment: IAutoMovieVector3,
  footing: Pick<AutoMovieArchetypeQuadrupedFooting.IPlan, "landing"> | undefined,
): (
  t: number,
  goal: IQuadrupedRidePoseGoal,
  placement: IAutoMovieTransform,
) => IAutoMovieResult<IQuadrupedRidePoseGoal, IAutoMovieArchetypeError> {
  const share: (t: number) => number = prepareShareEquineBankArchetype(windows);
  const tucked: number = neutral.z + AutoMovieArchetypeEquineBank.TUCK * (attachment.y - neutral.y);
  return (
    t: number,
    goal: IQuadrupedRidePoseGoal,
    placement: IAutoMovieTransform,
  ): IAutoMovieResult<IQuadrupedRidePoseGoal, IAutoMovieArchetypeError> => {
    const amount: number = share(t);
    if (amount === 0 || footing === undefined) return { success: true, value: goal };
    const from: number = goal.x ?? neutral.x;
    const x: number = from + (neutral.x - from) * amount;
    const z: number = goal.z + (tucked - goal.z) * amount;
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      placement.rotation,
    );
    const found = footing.landing(
        AutoMovieEngineVector3.add(
          placement.translation,
          AutoMovieEngineQuaternion.rotateVector(placement.rotation, {
            x,
            y: neutral.y,
            z,
          }),
        ),
        placement.rotation,
    );
    if (!found.success) return { ...found, value: goal };
    const landing: AutoMovieArchetypeQuadrupedFooting.ILanding = found.value;
    const value: IQuadrupedRidePoseGoal = {
      ...goal,
      x,
      z,
      orientation: AutoMovieEngineQuaternion.prepareSlerp(
        goal.orientation ?? AutoMovieEngineQuaternion.identity(),
        AutoMovieEngineQuaternion.multiply(inverse, landing.rotation),
      )(amount),
      surface: {
        point: AutoMovieEngineQuaternion.rotateVector(
          inverse,
          AutoMovieEngineVector3.subtract(
            landing.point,
            placement.translation,
          ),
        ),
        normal: AutoMovieEngineQuaternion.rotateVector(
          inverse,
          landing.normal,
        ),
      },
      lift: (1 - amount) * goal.lift,
      fold: (1 - amount) * goal.fold + amount * AutoMovieArchetypeEquineBank.HOCK,
    };
    return { ...found, value };
  };
}
