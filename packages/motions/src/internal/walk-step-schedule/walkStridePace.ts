import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanWalkPace,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IWalkPace } from "./IWalkPace";
import type { IWalkStrideFlight } from "./IWalkStrideFlight";
import { fitWalkPace } from "./fitWalkPace";
import { walkStrideAirborne } from "./walkStrideAirborne";

/**
 * The gait's timing, in stride where a foot is in the air.
 *
 * @param props The pace's inputs, without the stood time.
 * @param longest The longest step, metres.
 * @param entry The entry state.
 * @param way The way's opening direction, a horizontal unit vector, or
 * undefined for no way.
 * @returns The timing.
 */
export function walkStridePace(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  props: IAutoMovieMotionHumanWalkPace.IProps,
  longest: number,
  entry: IAutoMovieMotionHumanEntryState,
  way: IAutoMovieVector3 | undefined,
  flight?: IWalkStrideFlight,
): IAutoMovieResult<IWalkPace, IAutoMovieMotionError, null> {
  if (flight !== undefined)
    return fitWalkPace(context, { ...props, firstPlant: flight.remaining }, longest);
  const flying: AutoMovieHumanSide | undefined = walkStrideAirborne(entry);
  if (flying === undefined) return fitWalkPace(context, props, longest);
  const fitted: ReturnType<typeof fitWalkPace> = fitWalkPace(context, { ...props, stride: 0 }, longest);
  if (!fitted.success) return fitted;
  const opening: IWalkPace = fitted.value;
  const speed: number = props.entrySpeed ?? 0;
  if (speed <= 0 || way === undefined) return fitted;
  const standing: IAutoMovieVector3 =
    entry.feet[flying === "left" ? "right" : "left"].ankle;
  const ahead: number =
    (standing.x - entry.posture.root.x) * way.x +
    (standing.z - entry.posture.root.z) * way.z;
  const T: number = opening.period;
  const stood: number = Math.min(
    2 * T - opening.swing,
    T,
    Math.max(0, (opening.front * opening.stride - ahead) / speed),
  );
  return fitWalkPace(context, { ...props, stride: stood }, longest);
}
