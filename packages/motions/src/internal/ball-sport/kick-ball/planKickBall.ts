import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanKickBall,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanWeapon } from "../../../authoring/AutoMovieMotionHumanWeapon";
import { KICK_FOOT_PEAK } from "./KICK_FOOT_PEAK";
import { KICK_IMPACT } from "./KICK_IMPACT";
import { KICK_SWING } from "./KICK_SWING";
import { UPRIGHT } from "./UPRIGHT";
import { readBallStrikeDirection } from "../readBallStrikeDirection";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan a standing instep kick of a lying ball: the kicking foot's instep is
 * driven through the back of the ball along the kick's line
 * (`AutoMovieMotionHumanWeapon.strike`), and the ball leaves with the
 * authored velocity when one is given (`AutoMovieMotionHumanCustody.strike`).
 *
 * The contact point is computed once here: the ball's surface point behind its
 * centre along the level line from the centre to the target (the heading when
 * none), its outward normal pointing back along that line.
 */
export function planKickBall(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKickBall.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanKickBall.IParams = context.params;
  for (const axis of ["backswing", "followThrough", "recovery"] as const)
    if (!(p[axis] > 0))
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value: p[axis],
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: null,
          unit: "s",
          open: "minimum",
        },
        reason: `a kick's ${axis} lasts a positive time`,
        fix: `give ${axis} in seconds above 0`,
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
      reason: "a launched ball leaves at a positive speed",
      fix: "give a speed above 0, or omit it for a contact-only kick",
    }, context.entry.time);
  if (p.lift !== undefined && (!(p.lift >= 0) || p.speed === undefined))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "lift",
      value: p.lift,
      reason:
        p.speed === undefined
          ? "a lift is read only with the launch speed"
          : "a kicked ball's lift is not negative",
      fix:
        p.speed === undefined
          ? "give the launch speed with the lift, or omit the lift"
          : "give a lift of 0 or more",
    }, context.entry.time);
  const read: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(p.ball));
  if (!read.success) return read;
  const reader: IAutoMovieMotionHumanPropReader = read.value;
  const shape: IAutoMoviePhysicalShape | undefined = reader.prop.shapes?.[0];
  if (shape?.kind !== "sphere")
    return refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: p.ball,
      reason: "a kicked ball needs a spherical collider",
      fix: "kick a ball prop whose first shape is its sphere",
    }, context.entry.time);
  const foot: AutoMovieHumanSide = p.foot ?? "right";

  // The ball's centre, read live, and the level line it is kicked along,
  // read at the act's start.
  const centre: IAutoMovieMotionFrameTarget = {
    type: "offset",
    of: { type: "root", entity: p.ball },
    transform: {
      position: shape.transform.position,
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
  const direction: ReturnType<typeof readBallStrikeDirection> = readBallStrikeDirection(
    context, centre, p.target, 0, shape.radius, "kick",
  );
  if (!direction.success) return withContactWarnings(direction, read);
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
  // The back of the ball at its centre's height, its +Y pointing back along
  // the line, so the strike drives the instep through it along the line.
  const contact: IAutoMovieMotionFrameTarget = {
    type: "aimed",
    at: behind(shape.radius),
    toward: behind(2 * shape.radius),
    roll: UPRIGHT,
  };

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
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "backswing", length: p.backswing, event: false },
      { name: "strokeStart", length: KICK_SWING },
      { name: "stroke", length: p.followThrough },
      { name: "strokeEnd", length: p.recovery },
    ],
    names: { start: "ready", end: "relax" },
  });
  if (!clock.success) return withContactWarnings(clock, read, direction);
  const phases: typeof clock.value = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const effector: IAutoMovieMotionHumanEffector = {
    type: "foot",
    side: foot,
    point: "instep",
  };
  const motion: ReturnType<typeof AutoMovieMotionHumanWeapon.strike> =
    AutoMovieMotionHumanWeapon.strike(context, {
      phases,
      limb: `${foot}Leg`,
      effector,
      target: contact,
      outcome: { type: "land" },
      peak: KICK_FOOT_PEAK,
      impact: KICK_IMPACT,
      start: "start",
      time: "stroke",
      end: "end",
      // The backswing: the knee bends with its point a thigh's length before
      // the kicking hip joint, at its height, the shank drawn back behind it.
      // The root is the rig origin on the floor, so the joint's rest place
      // over it lifts the point.
      windup: {
        bend: {
          type: "pole",
          target: {
            type: "offset",
            of: { type: "root" },
            transform: {
              position: AutoMovieEngineVector3.add(
                context.body.rest[
                  foot === "left"
                    ? AutoMovieEngineBoneIndex.leftUpperLeg
                    : AutoMovieEngineBoneIndex.rightUpperLeg
                ]!,
                { x: 0, y: 0, z: context.body.measure.thigh },
              ),
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          },
        },
      },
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
    family: "kickBall",
    decisive: "stroke",
    interrupts: {},
  });
  return withContactWarnings(prepared, read, direction, clock);
}
