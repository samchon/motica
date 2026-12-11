import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { OPPOSED } from "./OPPOSED";

/**
 * The world motion a later held stage gives the prop just gripped, laying it on
 * a fixed world frame: the frame the stage lays its point on, behind the
 * opposition a contact takes, less that point at the closure. None for any
 * other stage.
 */
export function prepareCarriedBy<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  stage: IAutoMovieMotionHumanReach.IStage<Instant>,
  prop: string,
): (t: number) => IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null> {
  if (stage.type !== "goal") return (): IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null> => ({ success: true, value: undefined });
  const goal: IAutoMovieMotionHumanEffectorGoal = stage.goal;
  const effector: IAutoMovieMotionHumanEffectorGoal["effector"] = goal.effector;
  if (
    effector.type !== "held" ||
    effector.prop !== prop ||
    effector.axis !== undefined ||
    goal.target.type !== "world"
  )
    return (): IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null> => ({ success: true, value: undefined });
  const point: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, {
      target:
        effector.site === undefined
          ? { type: "root", entity: prop }
          : { type: "site", entity: prop, site: effector.site },
    });
  const contact: boolean = (goal.align ?? "frame") === "contact";
  const laid: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(
      AutoMovieEngineRigidTransform.prepareCompose(goal.target.transform)(
        goal.offset ?? ORIGIN,
      ),
    )(contact ? OPPOSED : ORIGIN);
  const compose: (
    local: IAutoMovieRigidTransform,
  ) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(laid);
  return (t: number): IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null> => {
    const site: ReturnType<typeof point> = point(t);
    if (!site.success) return site;
    return { ...site, value: compose(AutoMovieEngineRigidTransform.prepareRelative(site.value)(ORIGIN)) };
  };
}
