import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanOperateInsert,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { preparePlaceHumanHandSurface } from "../../hand-placement/preparePlaceHumanHandSurface";
import type { IPrepareMovingPlaced } from "./IPrepareMovingPlaced";
import type { IPrepareMovingResult } from "./IPrepareMovingResult";
import { prepareGrip } from "./prepareGrip";

/*
 * Inserting a held prop along a socket's axis: a rammer down a bore, a sword
 * into its scabbard, a magazine into its well, an arrow back into a quiver, a
 * key into a lock.
 *
 * The hand holds the prop as it entered the operation (`StrikingHeld`) and the
 * goal is the prop's working point (`tip`) on the socket's axis: at the
 * socket's mouth when the stroke begins, then pushed in along the axis, the
 * inverse of the socket's outward normal, by `depth`. The prop's line is kept
 * on the axis, so the hand's place and turn follow from the prop's own line as
 * the hand holds it (`prepareStrikingRollHand`), and the elbow is placed by the bend
 * search. With `withdraw` the prop is drawn back out over the second half of
 * the stroke along the same axis: the depth at a progress `p` of the stroke is
 * `depth (1 - cos 2 pi p) / 2`, at rest at the mouth, at the bottom and at the
 * mouth again, so the reversal at the bottom has no jump in speed. Without it
 * the depth is `depth p`, and the prop is left home.
 */

/**
 * Share original fixed insertion geometry between complete arm targets and
 * the lean's actual wrist-only reach observations. Both retain the original
 * actual roll ranks, refinement and fits at every current pose; only full
 * targets request their default elbow sweep. The fixed axis, roll grid and
 * grip offset survive for this plan, while each query's hand/wrist frames are
 * fresh and never retained by the producer.
 */
export function prepareMoving(
  context: IAutoMovieMotionHumanActionContext,
  mechanism: IAutoMovieMotionHumanOperateInsert.IMechanism,
  tool: IAutoMovieMotionHumanStrikingHeld.ITool,
  socket: IAutoMovieMotionHumanOperateInsert.ITargetSocket,
): IPrepareMovingResult {
  const side: AutoMovieHumanSide = tool.side;
  const handAt: ReturnType<typeof prepareGrip> = prepareGrip(
    context,
    mechanism,
    tool,
    socket,
  );
  const grip: IAutoMovieVector3 = prepareOffset(
    context.body,
    side,
    "grip",
    "relaxed",
  )().point;
  const place: ReturnType<typeof preparePlaceHumanHandSurface> =
    preparePlaceHumanHandSurface(grip);
  const solve: AutoMovieMotionHumanBend.PresetReader =
    AutoMovieMotionHumanBend.prepareSolve({
      body: context.body,
      side,
      fallback: "hang",
    });
  function placed(
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
  ): IPrepareMovingPlaced {
    const hand: IAutoMovieMotionHumanStrikingHeld.IHandFrame = handAt(
      posture,
      ratio,
    );
    return {
      hand,
      wrist: place(hand.point, hand.rotation),
    };
  }
  return {
    wrist: (
      posture: IAutoMovieMotionHumanPosture,
      ratio: number,
    ): IAutoMovieMotionHumanHand.IWrist => placed(posture, ratio).wrist,
    target: (
      posture: IAutoMovieMotionHumanPosture,
      ratio: number,
    ): IAutoMovieMotionHumanArmTarget.ITarget => {
      const { hand, wrist }: ReturnType<typeof placed> = placed(
        posture,
        ratio,
      );
      return {
        surface: "grip",
        shape: "relaxed",
        point: hand.point,
        rotation: hand.rotation,
        bend: solve({
          posture,
          point: wrist.point,
          rotation: hand.rotation,
        }).value,
      };
    },
  };
}
