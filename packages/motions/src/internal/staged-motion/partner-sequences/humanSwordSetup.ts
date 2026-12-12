import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanSword,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { prepareStrikingBladeShoulder } from "../../striking-blade/prepareStrikingBladeShoulder";
import { measureStrikingFistRadius } from "../../striking-contact/measureStrikingFistRadius";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { createBareStrikingTool } from "../../striking-held/createBareStrikingTool";
import { readStrikingHeldFrame } from "../../striking-held/readStrikingHeldFrame";
import { quantity as humanSkillQuantity } from "../../striking-timing/human-skill/quantity";

/**
 * Read the held blade and the performer's axes at an action's entry.
 * Parameter context: The action's context.
 * Parameter plan: Continue planning with the admitted setup.
 * Returns: The plan or the entry's custody and frame findings.
 */
export function humanSwordSetup(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IWield>,
  plan: (
    setup: IAutoMovieMotionHumanSword.ISetup,
  ) => IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanSword.IWield = context.params;
  const side: AutoMovieHumanSide = p.hand ?? "right";
  const held: ReturnType<typeof readMotionHumanHeld> | undefined =
    p.blade === undefined ? undefined : readMotionHumanHeld(context, side, p.blade);
  if (held?.success === false) return held;
  const framed: ReturnType<typeof readStrikingHeldFrame> | undefined =
    held === undefined ? undefined : readStrikingHeldFrame(
        held.value,
        p.tip === undefined
          ? undefined
          : { tip: p.tip, ...(p.edge === undefined ? {} : { edge: p.edge }) },
        context.offset,
      );
  if (framed?.success === false) return withContactWarnings(framed, held);
  const tool: IAutoMovieMotionHumanStrikingHeld.ITool =
    framed === undefined ? createBareStrikingTool(context.body, side) : framed.value;
  const twoHanded: boolean =
    held !== undefined &&
    held.value.affordances.some(
      (a: IAutoMovieAffordance): boolean =>
        a.kind === "handle" && a.grip === "two-hand",
    );
  const sign: number = side === "left" ? 1 : -1;
  // The frame's origin and the heading the entry stands with, fixed by the entry.
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const entered: number = context.entry.posture.yaw;
  const framedAtEntry: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint({ origin, yaw: entered });
  const value: IAutoMovieMotionHumanSword.ISetup = {
    tool,
    support:
      (p.hands ?? (twoHanded ? 2 : 1)) === 2
        ? {
            // The two hands side by side on the grip, one hand's breadth
            // apart (`StrikingQuality.fist`).
            offset: {
              x: -2 * measureStrikingFistRadius(context.body.measure.hand),
              y: 0,
              z: 0,
            },
            handle: "axis",
          }
        : null,
    arm: context.body.measure.upperArm + context.body.measure.forearm,
    shoulder: prepareStrikingBladeShoulder(context, side, "none", {
      x: 0,
      y: 0,
      z: 1,
    }),
    world: (
      parts: IAutoMovieMotionHumanSword.IParts,
      yaw: number = entered,
    ): IAutoMovieVector3 =>
      (yaw === entered
        ? framedAtEntry
        : prepareHumanFramePoint({ origin, yaw }))({
        x: sign * parts.out,
        y: parts.up,
        z: parts.forward,
      }),
    skill: (pair: readonly [number, number]): number =>
      humanSkillQuantity(context.skill, "speed", pair[0], pair[1]),
  };
  return withContactWarnings(plan(value), held, framed);
}
