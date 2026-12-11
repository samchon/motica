import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanCatchObject,
} from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { catchObject } from "./catchObject";
import { prepareStageCatch } from "./prepareStageCatch";
import { stageCatchHands } from "./stageCatchHands";

/**
 * The physical-prop variant of the catch law, an action of the vocabulary.
 * Compose the anchored launch first through the proposed catch time, then
 * `stageCatch({ partner, ball })` on the catcher's chain. A portable drag-free
 * prop must reach the base law's interception point on its actual flight before
 * this law gives its grip custody of the prop. An authored `intercept` reads
 * that flight at release plus its seconds, including any intervening rebound,
 * and uses the same arm planner. The law declares the ball and its catching
 * hands (`catches`), so the flight it reads leaves those hands out of what the
 * ball meets, as the admitted capture's are left out: the stock pose of a
 * carrier's hand deflects no ball it is about to take. The interception second is the flight's
 * provisional planning horizon, so a long pass is caught after the thrower's
 * action has ended. Final flight admission checks that the launch survives and
 * its frame matches the grip.
 *
 * A receiver calls for the ball with a raised hand and watches it come; the
 * catch breaks off either at any point as the ball arrives (`accepts`), the
 * raised hand already the target the passer aims at, at the reaction blend.
 */
export const stageCatch: IAutoMovieMotionHumanCatchObject.IStageLaw = {
  ...catchObject,
  name: "stageCatch",
  family: catchObject.name,
  accepts: defineHumanCuts({
    rows: [
      { target: "gesture", window: "anytime", blend: "quick" },
      { target: "look", window: "anytime", blend: "quick" },
    ],
  }),
  catches: (
    params: IAutoMovieMotionHumanCatchObject.IStageParams,
  ): IAutoMovieMotionHumanActionLaw.ICatch => ({
    prop: params.ball,
    hands: stageCatchHands(params),
  }),
  plan: (
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCatchObject.IStageParams>,
  ): ReturnType<IAutoMovieMotionHumanCatchObject.IStageLaw["plan"]> => {
    const fitted = prepareStageCatch(context);
    return fitted.success ? { ...fitted, value: fitted.value.plan } : fitted;
  },
};
