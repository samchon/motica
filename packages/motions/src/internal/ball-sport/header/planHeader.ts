import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanHeader,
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
import { UPRIGHT } from "../kick-ball/UPRIGHT";
import { readBallStrikeDirection } from "../readBallStrikeDirection";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Plan a football header: the forehead is driven through the back of the
 * ball, read where it is at the contact second, along the level line toward
 * the target (`AutoMovieMotionHumanWeapon.strike`'s head strike), and the ball
 * leaves with the authored velocity when one is given
 * (`AutoMovieMotionHumanCustody.strike`).
 *
 * The contact point is computed once here: the ball's surface point behind its
 * centre at the contact second along the level line from that centre to the
 * target (the heading when none), its outward normal pointing back along that
 * line. The head strike reads the ball live through the contact.
 */
export function planHeader(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHeader.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanHeader.IParams = context.params;
  for (const axis of ["impact", "recovery", "speed"] as const) {
    const value: number | undefined = p[axis];
    if (value === undefined) continue;
    const bound: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, open: "minimum",
      unit: axis === "speed" ? "m/s" : "s",
    });
    if (!bound.success) return bound;
  }
  if (p.lift !== undefined && (!(p.lift >= 0) || p.speed === undefined))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "lift",
      value: p.lift,
      reason:
        p.speed === undefined
          ? "a lift is read only with the launch speed"
          : "a headed ball's lift is not negative",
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
      reason: "a headed ball needs a spherical collider",
      fix: "head a ball prop whose first shape is its sphere",
    }, context.entry.time);

  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "lean" | "stroke" | "start" | "end" | "ready" | "relax"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "lean", length: p.impact, event: false },
      { name: "stroke", length: p.recovery },
    ],
    names: { start: "ready", end: "relax" },
  });
  if (!clock.success) return withContactWarnings(clock, read);
  const phases: typeof clock.value = clock.value;
  const contactSecond: number = phases.time("stroke");

  // The ball's centre, read live, and the level line it is headed along,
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
    context, centre, p.target, contactSecond, shape.radius, "header",
  );
  if (!direction.success) return withContactWarnings(direction, read, clock);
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
  // the line, so the head strike drives the forehead through it.
  const contact: IAutoMovieMotionFrameTarget = {
    type: "aimed",
    at: behind(shape.radius),
    toward: behind(2 * shape.radius),
    roll: UPRIGHT,
  };
  const effector: IAutoMovieMotionHumanEffector = {
    type: "head",
    point: "forehead",
  };
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const motion: ReturnType<typeof AutoMovieMotionHumanWeapon.strike> =
    AutoMovieMotionHumanWeapon.strike(context, {
      phases,
      effector,
      target: contact,
      outcome: { type: "land" },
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
    family: "header",
    decisive: "stroke",
    interrupts: {},
  });
  return withContactWarnings(prepared, read, clock, direction);
}
