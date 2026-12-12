import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanSupportFrame,
} from "@automovie/interface";


/**
 * An action's entry as the prop it is planned on carries it: the pelvis's and
 * each foot's velocity and acceleration less the prop's own at the action's
 * start (`HumanSupportFrame.prepareAt`, the rate of the prop's origin), places and
 * joint rates unchanged. A plan made on the prop as it stood at the start and
 * then carried by its motion (`on`) reads the body's motion on the prop, not
 * in the world: a body standing still on a wagon rolling at 2 m/s enters a
 * walk on the bed at rest, not already walking at 2 m/s, or the carry would
 * add the wagon's motion a second time.
 * Parameter context: The action's context.
 * Parameter support: The measured bearing frame.
 * Returns: The entry relative to the prop's motion.
 */
export function entry(
  context: Pick<IAutoMovieMotionHumanActionContext, "entry">,
  support: IAutoMovieMotionHumanSupportFrame.IFrame,
): IAutoMovieMotionHumanEntryState {
  const entered: IAutoMovieMotionHumanEntryState = context.entry;
  function foot(
    standing: IAutoMovieMotionHumanEntryState.IFoot,
  ): IAutoMovieMotionHumanEntryState.IFoot {
    return {
      ...standing,
      velocity: AutoMovieEngineVector3.subtract(
        standing.velocity,
        support.velocity,
      ),
      acceleration: AutoMovieEngineVector3.subtract(
        standing.acceleration,
        support.acceleration,
      ),
    };
  }
  return {
    ...entered,
    velocity: {
      ...entered.velocity,
      linear: AutoMovieEngineVector3.subtract(
        entered.velocity.linear,
        support.velocity,
      ),
    },
    acceleration: AutoMovieEngineVector3.subtract(
      entered.acceleration,
      support.acceleration,
    ),
    feet: { left: foot(entered.feet.left), right: foot(entered.feet.right) },
  };
}
