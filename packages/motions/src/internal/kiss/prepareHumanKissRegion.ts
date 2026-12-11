import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanKiss,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { HUMAN_KISS_HOLD } from "./HUMAN_KISS_HOLD";
import { HUMAN_KISS_MOUTH } from "./HUMAN_KISS_MOUTH";
import { HUMAN_KISS_TURN } from "./HUMAN_KISS_TURN";
import { HUMAN_KISS_TURNED } from "./HUMAN_KISS_TURNED";
import type { HumanKissInstant } from "./HumanKissInstant";
import { kissRegionRefusal } from "./kissRegionRefusal";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanKissHand } from "./prepareHumanKissHand";

/**
 * The kiss's act.
 *
 * @param context The partner, the region, the role, the side and the hold.
 * @returns The act or findings for an unreachable or invalid region.
 */
export function prepareHumanKissRegion(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>,
): ReturnType<typeof prepareHumanKissHand> {
  const p: IAutoMovieMotionHumanKiss.IParams = context.params;
  const hold: number = p.hold ?? HUMAN_KISS_HOLD;
  const turn: number = HUMAN_KISS_TURNED.includes(p.region)
    ? p.side === "left"
      ? HUMAN_KISS_TURN
      : -HUMAN_KISS_TURN
    : 0;
  if (p.handRole !== undefined) return prepareHumanKissHand(context, hold, turn);
  const target: IAutoMovieMotionFrameTarget = {
    type: "site",
    entity: p.partner,
    site: p.region,
  };
  type Frame = ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>>;
  const origin: Frame = AutoMovieMotionHumanFrame.prepareAt(context, { target: HUMAN_KISS_MOUTH })(0);
  if (!origin.success) return origin;
  const destination: Frame = AutoMovieMotionHumanFrame.prepareAt(context, { target })(0);
  if (!destination.success) return withContactWarnings(destination, origin);
  const mouth: IAutoMovieVector3 = origin.value.position;
  const region: IAutoMovieVector3 = destination.value.position;
  const travel: number = AutoMovieEngineVector3.distance(mouth, region);
  // What the lean, the spine and the neck leave short, the legs close: the
  // knees sink toward a region below the standing mouth and the heels rise
  // toward one above it.
  const recourse: readonly ("rise" | "lower")[] =
    region.y < mouth.y ? ["lower"] : ["rise"];
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "contact" | "part", "ready" | "relax">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach: travel },
          event: false,
        },
        { name: "contact", length: hold, still: true },
        { name: "part", length: { type: "transport", reach: travel } },
      ],
      names: { contact: "ready", part: "relax" },
      ...(p.manner === undefined ? {} : { manner: p.manner }),
    });
  if (!clock.success) return withContactWarnings(clock, origin, destination);
  const phases: IAutoMovieMotionHumanPhases<HumanKissInstant> = clock.value;
  const goal: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "head", point: "mouth" },
    target,
    align: "contact",
  };
  const head: ReturnType<typeof AutoMovieMotionHumanTrunk.head> =
    AutoMovieMotionHumanTrunk.head(context, {
      phases,
      goal,
      start: "start",
      time: "contact",
      holdEnd: "part",
      end: "end",
      lean: true,
      recourse,
      ...(turn === 0 ? {} : { turn }),
    });
  if (!head.success) return withContactWarnings({
    ...head,
    errors: head.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => kissRegionRefusal(error, p.region)),
  }, origin, destination, clock);
  return withContactWarnings({ success: true, value: {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    decisive: "contact",
    parts: [head.value],
  } }, origin, destination, clock, head);
}
