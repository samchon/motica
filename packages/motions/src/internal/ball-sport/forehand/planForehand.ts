import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanForehand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanWeapon,
} from "../../../authoring/index";
import { admitHumanEntryHeld } from "../../action-entry/requireHumanEntryHeld";
import { FOREHAND_PEAK } from "./FOREHAND_PEAK";
import { FOREHAND_TIMING } from "./FOREHAND_TIMING";
import { readBallStrikeDirection } from "../readBallStrikeDirection";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan a one-handed forehand return of a live ball: the held racket's face is
 * driven through the back of the ball along the return's level line at the
 * authored contact second (`AutoMovieMotionHumanWeapon.strike`), and the ball
 * leaves with the authored velocity when one is given
 * (`AutoMovieMotionHumanCustody.strike`).
 *
 * The contact frame is computed once here: the ball's surface point behind its
 * live centre along the level line from the centre at the contact second to
 * the target (the heading when none), its outward normal pointing back along
 * that line and its roll laying the racket level across the line, the handle
 * toward the body.
 */
export function planForehand(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanForehand.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanForehand.IParams = context.params;
  if (!(p.impact > FOREHAND_TIMING.swing))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "impact",
      value: p.impact,
      feasible: {
        kind: "range",
        minimum: FOREHAND_TIMING.swing,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `a forehand's forward swing takes ${FOREHAND_TIMING.swing} s before the contact`,
      fix: `give the contact's second above ${FOREHAND_TIMING.swing}`,
    }, context.entry.time);
  if (!(p.recovery > 0))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "recovery",
      value: p.recovery,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: "a forehand's return lasts a positive time",
      fix: "give recovery in seconds above 0",
    }, context.entry.time);
  if (p.speed !== undefined && !(p.speed > 0))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "speed",
      value: p.speed,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "m/s",
        open: "minimum",
      },
      reason: "a returned ball leaves at a positive speed",
      fix: "give a speed above 0, or omit it for a contact-only stroke",
    }, context.entry.time);
  if (p.lift !== undefined && (!(p.lift >= 0) || p.speed === undefined))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "lift",
      value: p.lift,
      reason:
        p.speed === undefined
          ? "a lift is read only with the launch speed"
          : "a returned ball's lift is not negative",
      fix:
        p.speed === undefined
          ? "give the launch speed with the lift, or omit the lift"
          : "give a lift of 0 or more",
    }, context.entry.time);
  // The hand that holds the racket, or the named hand, which must hold it.
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop: p.tool,
    ...(p.hand === undefined ? {} : { side: p.hand }),
    axis: "tool",
  });
  if (!held.success) return held;
  const side: AutoMovieHumanSide = held.value;
  const read: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(p.ball));
  if (!read.success) return withContactWarnings(read, held);
  const reader: IAutoMovieMotionHumanPropReader = read.value;
  const shape: IAutoMoviePhysicalShape | undefined = reader.prop.shapes?.[0];
  if (shape?.kind !== "sphere")
    return refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: p.ball,
      reason: "a returned ball needs a spherical collider",
      fix: "return a ball prop whose first shape is its sphere",
    }, context.entry.time);

  // The ball's centre, read live, and the level line it is returned along,
  // read at the contact second.
  const centre: IAutoMovieMotionFrameTarget = {
    type: "offset",
    of: { type: "root", entity: p.ball },
    transform: {
      position: shape.transform.position,
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
  const direction: ReturnType<typeof readBallStrikeDirection> = readBallStrikeDirection(
    context, centre, p.target, p.impact, shape.radius, "return",
  );
  if (!direction.success) return withContactWarnings(direction, held, read);
  const line: IAutoMovieVector3 = direction.value;
  const behind: (distance: number) => IAutoMovieMotionFrameTarget = (distance: number): IAutoMovieMotionFrameTarget => ({
    type: "offset",
    of: centre,
    transform: {
      position: AutoMovieEngineVector3.scale(line, -distance),
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    axes: "world",
  });
  // The roll guide: a level world frame whose +Z points across the line toward
  // the body, the side away from the racket hand (+X is the performer's left
  // when the line runs along +Z). The face's +Z runs from the head toward the
  // handle, so the racket lies level across the line, its head out on the
  // racket side.
  const across: IAutoMovieVector3 =
    side === "right"
      ? { x: line.z, y: 0, z: -line.x }
      : { x: -line.z, y: 0, z: line.x };
  const turn: number = Math.atan2(across.x, across.z) / 2;
  const level: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: Math.sin(turn), z: 0, w: Math.cos(turn) },
    },
  };
  // The back of the ball at its centre's height, its +Y pointing back along
  // the line, so the strike drives the face through it along the line.
  const contact: IAutoMovieMotionFrameTarget = {
    type: "aimed",
    at: behind(shape.radius),
    toward: behind(2 * shape.radius),
    roll: level,
  };

  // The contact second is the ball's: the backswing fills the time before the
  // measured swing, and neither is retimed.
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    | "backswing"
    | "strokeStart"
    | "stroke"
    | "strokeEnd"
    | "start"
    | "end"
    | "ready"
    | "relax"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "backswing",
        length: p.impact - FOREHAND_TIMING.swing,
        fixed: true,
        event: false,
      },
      { name: "strokeStart", length: FOREHAND_TIMING.swing, fixed: true },
      { name: "stroke", length: FOREHAND_TIMING.follow, fixed: true },
      { name: "strokeEnd", length: p.recovery },
    ],
    names: { start: "ready", end: "relax" },
  });
  if (!clock.success) return withContactWarnings(clock, held, read, direction);
  const phases: typeof clock.value = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const effector: IAutoMovieMotionHumanEffector = {
    type: "held",
    prop: p.tool,
    site: "face",
  };
  const motion: ReturnType<typeof AutoMovieMotionHumanWeapon.strike> =
    AutoMovieMotionHumanWeapon.strike(context, {
      phases,
      limb: `${side}Arm`,
      effector,
      target: contact,
      outcome: { type: "land" },
      peak: FOREHAND_PEAK,
      impact: FOREHAND_TIMING.impact,
      start: "start",
      time: "stroke",
      end: "end",
    });
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [motion];
  if (motion.success && p.speed !== undefined)
    parts.push(
      AutoMovieMotionHumanCustody.strike(context, {
        phases,
        prop: p.ball,
        effector,
        time: "stroke",
        aim: {
          type: "velocity",
          velocity: {
            x: line.x * p.speed,
            y: p.lift ?? 0,
            z: line.z * p.speed,
          },
        },
      }),
    );
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts,
    family: "forehand",
    decisive: "stroke",
    interrupts: {},
  });
  return withContactWarnings(prepared, held, read, direction, clock);
}
