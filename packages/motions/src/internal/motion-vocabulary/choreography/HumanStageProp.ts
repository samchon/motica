import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanStageProp,
  IAutoMovieMotionHumanStrikingAdvance,
  IAutoMovieMotionHumanStrikingBlade,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { readHumanHeldPoint } from "../../held-prop/prepareHumanHeldPoint";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { motionClockPhrase } from "../../staged-motion/partner-sequences/motionClockPhrase";
import { planStrikingBlade } from "../../striking-blade/planStrikingBlade";
import { prepareStrikingBladeShoulder } from "../../striking-blade/prepareStrikingBladeShoulder";
import { prepareStrikingHeldHandOffset } from "../../striking-held/prepareStrikingHeldHandOffset";
import { readStrikingHeldEdgeDirection } from "../../striking-held/readStrikingHeldEdgeDirection";
import { readStrikingHeldFrame } from "../../striking-held/readStrikingHeldFrame";
import { readStrikingHeldInterrupts } from "../../striking-held/readStrikingHeldInterrupts";
import {
  humanStagePropBeat,
  type IHumanStagePropBeatBeat,
  type IHumanStagePropBeatPose,
  type IHumanStagePropBeatVector,
} from "./humanStagePropBeat";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { readHumanObjectArticulation } from "../../object-articulation/readHumanObjectArticulation";

/**
 * A held digital prop display law. `stroke` is the authored screen beat,
 * available to another performance chain as a synchronization anchor. The
 * existing body and arm planners own support and grip fitting.
 */
export function HumanStageProp(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const planned: ReturnType<typeof plan> = plan(context);
  if (!planned.success) return planned;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const { wields: _wields, ...motion }: IHumanPlan = placed.value;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"beat">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "beat", length: motion.end, fixed: true, event: false }],
  });
  const warnings: IAutoMovieMotionError[] = [...(placed.warnings ?? []), ...(timed.warnings ?? [])];
  if (!timed.success) return {
    ...timed,
    errors: placed.success ? timed.errors : [...placed.errors, ...timed.errors],
    ...(warnings.length === 0 ? {} : { warnings }),
  };
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: readStrikingHeldInterrupts("stroke"),
    phases: timed.value,
    base: placed.success ? prepareHumanPlan(motion) : { success: false, value: prepareHumanPlan(motion), errors: placed.errors },
    parts: [],
  });
  warnings.push(...(prepared.warnings ?? []));
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}

/**
 * Plan the beat in the entry performer's frame and keep the registered grip.
 * @param context Entry body, held digital prop and authored beat.
 * @returns A fitted kinematic action with the `stroke` editing cue.
 */
function plan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const params: IAutoMovieMotionHumanStageProp = context.params;
  const beat: IHumanStagePropBeatBeat = humanStagePropBeat(params.beat);
  const hand: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    params.hand,
  );
  const other: AutoMovieHumanSide = hand === "left" ? "right" : "left";
  const duration: number = params.duration ?? beat.duration;
  if (duration <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "duration",
      value: duration,
      reason: "the stage beat needs a positive duration",
      fix: "give it a positive duration in seconds",
    }]);
  const at: IAutoMovieVector3 | undefined = params.at;
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
    prepare: 0.19 * duration,
    attack: 0.57 * duration,
    hold: 0.06 * duration,
    retract: 0.18 * duration,
  }, context.offset);
  if (!phrase.success) return phrase;
  const clock: IAutoMovieMotionClock = phrase.value;
  const mark: string = params.mark ?? beat.mark;
  const prepared: ReturnType<typeof heldAtStroke> = heldAtStroke(
    context,
    hand,
    mark,
    clock.time("stroke"),
  );
  const warnings: IAutoMovieMotionError[] = [...(phrase.warnings ?? []), ...(prepared.warnings ?? [])];
  if (!prepared.success) return { ...prepared, ...notices() };
  const held: IAutoMovieMotionHumanHeld.IHeld = prepared.value;
  const time: number = clock.time("stroke");
  const read: ReturnType<typeof readStrikingHeldFrame> = readStrikingHeldFrame(
    held,
    { tip: mark },
    context.offset + time,
  );
  warnings.push(...(read.warnings ?? []));
  if (!read.success) return { ...read, ...notices() };
  const marker: IAutoMovieAffordance = held.affordances.find(
    (site: IAutoMovieAffordance): boolean => site.id === mark,
  )!;
  const gripToMark: ReturnType<ReturnType<typeof readHumanHeldPoint>> =
    readHumanHeldPoint(held)(mark, context.offset + time);
  warnings.push(...(gripToMark.warnings ?? []));
  if (!gripToMark.success) return { ...gripToMark, ...notices() };
  const roll: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(
      held.frame.rotation,
      marker.frame.rotation,
    ),
    AutoMovieEngineVector3.create(1, 0, 0),
  );
  const tool: IAutoMovieMotionHumanStrikingHeld.ITool = {
    ...read.value,
    axis: gripToMark.value.direction,
    edge: readStrikingHeldEdgeDirection(gripToMark.value.direction, roll),
    rolls: false,
  };

  const supporting: ReturnType<typeof supportGrip> = supportGrip(context, held, tool, other, time);
  warnings.push(...(supporting.warnings ?? []));
  if (!supporting.success) return { ...supporting, value: null, ...notices() };
  const support: IAutoMovieMotionHumanStrikingBlade.ISupport | null = supporting.value;
  const yaw: number = context.entry.posture.yaw;
  const sign: number = hand === "left" ? 1 : -1;
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 0, 0);
  const framed: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint({ origin, yaw });
  function world([x, y, z]: IHumanStagePropBeatVector): IAutoMovieVector3 {
    return framed(AutoMovieEngineVector3.create(sign * x, y, z));
  }
  const line: IAutoMovieVector3 = world([0, 0, 1]);
  const advance: IAutoMovieMotionHumanStrikingAdvance.Advance =
    at === undefined ? beat.advance : "none";
  const shoulder: IAutoMovieVector3 = prepareStrikingBladeShoulder(
    context,
    hand,
    advance,
    line,
  );
  const arm: number =
    context.body.measure.upperArm + context.body.measure.forearm;
  const supported: IAutoMovieVector3 | undefined =
    support === null ? undefined : supportPoint(tool, support);
  const handAt: ReturnType<typeof prepareStrikingHeldHandOffset> =
    prepareStrikingHeldHandOffset(tool, 0);
  const staged: ReturnType<typeof planStrikingBlade> = planStrikingBlade(context, {
    tool,
    clock,
    support,
    advance,
    line,
    stay: false,
    stop: 1,
    back: 0,
    turn: sign * beat.turn,
    path: (ratio: number): IAutoMovieMotionHumanStrikingHeld.IHandFrame => {
      const u: number = Math.min(1, Math.max(0, ratio));
      const pose: IHumanStagePropBeatPose = beat.sample(u);
      const grip: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        shoulder,
        AutoMovieEngineVector3.scale(world(pose.grip), arm),
      );
      const frame: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
        handAt(world(pose.axis), world(pose.roll))(origin);
      // A two-handed prop turns about the middle of its hands: the authored
      // grip is that middle, so the support site never sweeps a full grip
      // spacing around the leading hand, out of the other arm's reach.
      const centred: IAutoMovieVector3 =
        supported === undefined
          ? grip
          : AutoMovieEngineVector3.subtract(
              grip,
              AutoMovieEngineVector3.scale(
                AutoMovieEngineQuaternion.rotateVector(
                  frame.rotation,
                  supported,
                ),
                0.5,
              ),
            );
      if (at === undefined) return { point: centred, rotation: frame.rotation };
      const markGrip: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        at,
        frame.point,
      );
      return {
        point: AutoMovieEngineVector3.prepareLerp(centred, markGrip)(u * u),
        rotation: frame.rotation,
      };
    },
  });
  warnings.push(...(staged.warnings ?? []));
  if (!staged.success) return { ...staged, ...notices() };
  const { contact: _contact, wields: _wields, ...visual } = staged.value;
  return { success: true, value: visual, ...notices() };

  function notices(): Pick<ReturnType<typeof plan>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}

/**
 * The support site from the leading grip in the hand's frame, expanded from its
 * offset in the tool's axis-edge basis.
 * @param tool The held tool and its axes.
 * @param support The support handle's offset.
 * @returns The support site from the grip socket, metres, in the hand bone's
 * axes.
 */
function supportPoint(
  tool: IAutoMovieMotionHumanStrikingHeld.ITool,
  support: IAutoMovieMotionHumanStrikingBlade.ISupport,
): IAutoMovieVector3 {
  return AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.scale(tool.axis, support.offset.x),
      AutoMovieEngineVector3.scale(tool.edge, support.offset.y),
    ),
    AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.cross(tool.axis, tool.edge),
      support.offset.z,
    ),
  );
}

/**
 * Keep the registered hold and read articulated model sites at the authored
 * stroke accent.
 */
function heldAtStroke(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp>,
  hand: AutoMovieHumanSide,
  mark: string,
  stroke: number,
): ReturnType<typeof readMotionHumanHeld> {
  const read: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    hand,
    context.params.prop,
  );
  if (!read.success) return read;
  const held: IAutoMovieMotionHumanHeld.IHeld = read.value;
  if (
    !held.affordances.some(
      (site: IAutoMovieAffordance): boolean =>
        site.rides !== undefined &&
        (site.id === mark || site.id === context.params.support),
    )
  )
    return read;
  const reader: ReturnType<typeof context.prop> = context.prop(held.prop);
  if (reader.prop.articulate === undefined) return read;
  const time: number = context.offset + stroke;
  const posed: IAutoMovieMotionHumanProp.ArticulationResult =
    readHumanObjectArticulation(reader.prop, reader.state?.(time) ?? {});
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(read.warnings ?? []),
    ...(posed.warnings ?? []).map(report),
  ];
  const notices: Pick<ReturnType<typeof readMotionHumanHeld>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return posed.success
    ? { success: true, value: { ...held, affordances: posed.value.affordances }, ...notices }
    : { success: false, value: null, errors: posed.errors.map(report), ...notices };

  function report(source: IAutoMovieArchetypeError): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "affordance", axis: source.path, value: source.value,
      performer: context.subject, feasible: source.feasible, reason: source.reason,
      fix: source.fix, source,
    }, source.location?.filmTime ?? time, source.location?.point, source.severity);
  }
}

/**
 * Resolve a named second grip in the same held frame the primary hand uses.
 */
function supportGrip(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp>,
  held: IAutoMovieMotionHumanHeld.IHeld,
  tool: IAutoMovieMotionHumanStrikingHeld.ITool,
  other: AutoMovieHumanSide,
  time: number,
): IAutoMovieResult<IAutoMovieMotionHumanStrikingBlade.ISupport | null, IAutoMovieMotionError> {
  const site: string | undefined = context.params.support;
  if (context.entry.holds[other] !== held.prop) {
    if (site === undefined) return { success: true, value: null };
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "support",
      value: site,
      reason: "the support hand does not hold this stage prop",
      fix: "take the named grip with the support hand before the beat",
    }], time);
  }
  if (site === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "support",
      value: other,
      reason: "both hands hold the prop but no support site is declared",
      fix: "name the support hand's grip on the stage prop",
    }], time);
  const read: ReturnType<ReturnType<typeof readHumanHeldPoint>> = readHumanHeldPoint(held)(site, context.offset + time);
  if (!read.success) return read;
  const point: IAutoMovieVector3 = read.value.point;
  return {
    ...read,
    value: {
    offset: {
      x: AutoMovieEngineVector3.dot(point, tool.axis),
      y: AutoMovieEngineVector3.dot(point, tool.edge),
      z: AutoMovieEngineVector3.dot(
        point,
        AutoMovieEngineVector3.cross(tool.axis, tool.edge),
      ),
    },
    handle: "axis",
    },
  };
}
