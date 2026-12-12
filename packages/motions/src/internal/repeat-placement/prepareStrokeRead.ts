import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { observeStrokeGoal } from "./observeStrokeGoal";
import { prepareStrokeGoal } from "./prepareStrokeGoal";
import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";
import { prepareHumanReachTrajectoryBlend } from "../reach-placement/prepareHumanReachTrajectoryBlend";
import { readHumanTraceSurfaceStops } from "../trace-timing/readHumanTraceSurfaceStops";
import type { BeneathFrame } from "./BeneathFrame";
import type { IHumanStrokeArm } from "./IHumanStrokeArm";
import type { IHumanStrokeAt } from "./IHumanStrokeAt";
import type { IHumanStrokeClock } from "./IHumanStrokeClock";
import type { IHumanStrokeTraceTimed } from "./IHumanStrokeTraceTimed";
import type { IStrokeRead } from "./IStrokeRead";
import { entry } from "./entry";
import { handed } from "./handed";
import { humanStrokeMeetingFrame } from "./humanStrokeMeetingFrame";
import { humanStrokeNeeded } from "./humanStrokeNeeded";
import { humanStrokeSideOf } from "./humanStrokeSideOf";
import { humanStrokeTraceLoop } from "./humanStrokeTraceLoop";
import { line } from "./line";
import { local } from "./local";
import { moved } from "./moved";
import { prepareAim } from "./prepareAim";
import { prepareBeneathFrame } from "./prepareBeneathFrame";
import { prepareCarried } from "./prepareCarried";
import { prepareCentred } from "./prepareCentred";
import { prepareElbow } from "./prepareElbow";
import { prepareHumanStrokeAt } from "./prepareHumanStrokeAt";
import { prepareHumanStrokeSwing } from "./prepareHumanStrokeSwing";
import { prepareHumanStrokeTraceTimed } from "./prepareHumanStrokeTraceTimed";
import { turned } from "./turned";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the limb goal an arm stroke holds at a second.
 */
export function prepareStrokeRead(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanStrokeArm,
  clock: IHumanStrokeClock,
): IAutoMovieResult<IStrokeRead, IAutoMovieMotionError, null> {
  const stroke: IAutoMovieMotionHumanRepeat.IStroke = props.stroke;
  const cycle: (t: number) => IHumanStrokeAt = prepareHumanStrokeAt(clock);
  const blend: ReturnType<typeof prepareHumanReachTrajectoryBlend> =
    prepareHumanReachTrajectoryBlend();
  const warnings: IAutoMovieMotionError[] = [];
  function goal(spec: IAutoMovieMotionHumanEffectorGoal): ReturnType<IHumanStrokeArm["reader"]> {
    const prepared: ReturnType<IHumanStrokeArm["reader"]> = props.reader(spec);
    warnings.push(...(prepared.warnings ?? []));
    return prepared.success || warnings.length === 0 ? prepared : { ...prepared, warnings };
  }
  function still(read: HumanReachTrajectoryRead): IAutoMovieResult.ISuccess<IStrokeRead, IAutoMovieMotionError> {
    return { success: true, value: { read, uses: [] }, ...(warnings.length === 0 ? {} : { warnings }) };
  }
  function strokePoint(turns: boolean): ReturnType<typeof humanStrokeNeeded> {
    const needed: ReturnType<typeof humanStrokeNeeded> = humanStrokeNeeded(props, stroke, context, props.start);
    if (!needed.success || !turns) return needed;
    return handed(needed.value, stroke, context, props.start);
  }
  type Observation = ReturnType<typeof observeStrokeGoal>;
  type Frame = ReturnType<typeof prepareExternalHumanFrame>["at"];
  function combined(from: HumanReachTrajectoryRead, to: HumanReachTrajectoryRead): HumanReachTrajectoryRead {
    return prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
      const first: Observation = observeStrokeGoal(from, posture, t);
      const last: Observation = observeStrokeGoal(to, posture, t);
      if (!first.success || !last.success)
        return withContactWarnings<Observation>({
          success: false, value: null,
          errors: [...(first.success ? [] : first.errors), ...(last.success ? [] : last.errors)],
        }, first, last);
      return withContactWarnings({ ...last, value: blend(first.value, last.value, cycle(t).swing) }, first);
    });
  }
  function bindFrame(target: IAutoMovieMotionFrameTarget): IAutoMovieResult<Frame, IAutoMovieMotionError, null> {
    const frame: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(context, target);
    const opening: ReturnType<typeof frame.at> = frame.at(props.start);
    warnings.push(...(opening.warnings ?? []));
    if (!opening.success) return { ...opening, ...(warnings.length === 0 ? {} : { warnings }) };
    return { success: true, value: (t: number): ReturnType<Frame> =>
      t === props.start ? { success: true, value: opening.value } : frame.at(t) };
  }
  switch (stroke.type) {
    case "between": {
      const from: ReturnType<typeof goal> = goal(stroke.from);
      if (!from.success) return from;
      const to: ReturnType<typeof goal> = goal(stroke.to);
      if (!to.success) return to;
      return still(combined(from.value, to.value));
    }
    case "slide": {
      const effector: ReturnType<typeof strokePoint> = strokePoint(false);
      if (!effector.success) return effector;
      const along: ReturnType<typeof line> =
        stroke.along === "line"
          ? line(context, effector.value, stroke.goal, props.start)
          : { success: true, value: AutoMovieEngineVector3.normalize(stroke.along) };
      if (!along.success) return along;
      if (along.warnings !== undefined) warnings.push(...along.warnings);
      const from: ReturnType<typeof goal> = goal({
        effector: effector.value,
        target: stroke.goal,
      });
      if (!from.success) return from;
      const to: ReturnType<typeof goal> = goal({
        effector: effector.value,
        target: {
          type: "offset",
          of: stroke.goal,
          transform: {
            position: AutoMovieEngineVector3.scale(along.value, stroke.travel),
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      });
      if (!to.success) return to;
      return still(combined(from.value, to.value));
    }
    case "pivot": {
      const effector: ReturnType<typeof strokePoint> = strokePoint(true);
      if (!effector.success) return effector;
      const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector.value, props.start);
      if (!side.success) return side;
      const landing: ReturnType<typeof goal> = goal({
        effector: effector.value,
        target: stroke.goal,
      });
      if (!landing.success) return landing;
      const elbow: ReturnType<typeof prepareElbow> | undefined =
        stroke.about === "wrist" ? undefined : prepareElbow(context, side.value);
      const face: ReturnType<typeof bindFrame> = bindFrame(stroke.goal);
      if (!face.success) return face;
      const faceAt: Frame = face.value;
      return still(prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
        const observed: Observation = observeStrokeGoal(landing.value, posture, t);
        if (!observed.success) return observed;
        const goal: IAutoMovieHumanLimbGoal = observed.value;
        const angle: number = stroke.angle * cycle(t).swing;
        if (angle === 0) return observed;
        const pivot: IAutoMovieVector3 =
          elbow === undefined ? goal.point : elbow(posture, goal);
        const selected: ReturnType<Frame> = faceAt(t);
        if (!selected.success) return withContactWarnings(selected, observed);
        const face: IAutoMovieRigidTransform = selected.value;
        const normal: IAutoMovieVector3 =
          AutoMovieEngineQuaternion.rotateVector(face.rotation, {
            x: 0,
            y: 1,
            z: 0,
          });
        // Turning about r × n lifts the face off the goal along its normal.
        const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.cross(
            AutoMovieEngineVector3.subtract(face.position, pivot),
            normal,
          ),
        );
        return withContactWarnings({ ...selected, value: turned(
          goal,
          pivot,
          AutoMovieEngineQuaternion.prepareAxisAngle(axis)(angle),
        ) }, observed);
      }));
    }
    case "twist": {
      const effector: ReturnType<typeof strokePoint> = strokePoint(true);
      if (!effector.success) return effector;
      const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector.value, props.start);
      if (!side.success) return side;
      const base: HumanReachTrajectoryRead =
        props.base ?? entry(context, side.value);
      const point: ReturnType<typeof local> = local(context, effector.value, props.start, side.value);
      if (!point.success) return point;
      if (point.warnings !== undefined) warnings.push(...point.warnings);
      const carried: (goal: IAutoMovieHumanLimbGoal) => IAutoMovieRigidTransform =
        prepareCarried(point.value);
      return still(prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
        const observed: Observation = observeStrokeGoal(base, posture, t);
        if (!observed.success) return observed;
        const goal: IAutoMovieHumanLimbGoal = observed.value;
        const angle: number = stroke.angle * cycle(t).swing;
        if (angle === 0) return observed;
        const placed: IAutoMovieRigidTransform = carried(goal);
        return { ...observed, value: turned(
          goal,
          placed.position,
          AutoMovieEngineQuaternion.prepareAxisAngle(
            AutoMovieEngineQuaternion.rotateVector(placed.rotation, {
              x: 0,
              y: 1,
              z: 0,
            }),
          )(angle),
        ) };
      }));
    }
    case "aim": {
      const effector: ReturnType<typeof strokePoint> = strokePoint(true);
      if (!effector.success) return effector;
      const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector.value, props.start);
      if (!side.success) return side;
      const base: HumanReachTrajectoryRead =
        props.base ?? entry(context, side.value);
      const point: ReturnType<typeof local> = local(context, effector.value, props.start, side.value);
      if (!point.success) return point;
      if (point.warnings !== undefined) warnings.push(...point.warnings);
      const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        stroke.axis,
      );
      const aim: ReturnType<typeof prepareAim> = prepareAim(point.value, axis);
      if (stroke.mode === "centered") {
        if (stroke.span <= 0 || stroke.span >= 180)
          return refuseHumanMotion({
            performer: context.subject,
            kind: "parameter",
            axis: "stroke.span",
            value: stroke.span,
            reason: "a centered sweep spans less than a half turn",
            fix: "give a span between 0 and 180 degrees",
          }, context.offset + props.start);
        const fixed: IAutoMovieHumanLimbGoal | undefined =
          props.base === undefined && stroke.target.type === "world"
            ? aim(
                base(context.entry.posture, props.start),
                stroke.target.transform.position,
              )
            : undefined;
        const centred: HumanReachTrajectoryRead =
          fixed === undefined
            ? prepareCentred(context, stroke.target, base, aim)
            : (): IAutoMovieHumanLimbGoal => fixed;
        const up: (degrees: number) => IAutoMovieQuaternion =
          AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
        const half: number = stroke.span / 2;
        const swing: (ratio: number) => number = prepareHumanStrokeSwing();
        return still(prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
          const observed: Observation = observeStrokeGoal(centred, posture, t);
          if (!observed.success) return observed;
          const center: IAutoMovieHumanLimbGoal = observed.value;
          const { ratio, amplitude }: IHumanStrokeAt = cycle(t);
          // Fixed periods join a sine's velocities at the centre. Varied
          // periods settle there so the adjacent cycles join without a jump.
          const yaw: number = stroke.vary
            ? ratio < 0.5
              ? swing(2 * ratio)
              : -swing(2 * ratio - 1)
            : Math.sin(2 * Math.PI * ratio);
          return { ...observed, value: turned(center, center.point, up(half * amplitude * yaw)) };
        }));
      }
      const [fromTarget, toTarget]: typeof stroke.between = stroke.between;
      const from: ReturnType<typeof bindFrame> = bindFrame(fromTarget);
      if (!from.success) return from;
      const to: ReturnType<typeof bindFrame> = bindFrame(toTarget);
      if (!to.success) return to;
      return still(prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
        const observed: Observation = observeStrokeGoal(base, posture, t);
        if (!observed.success) return observed;
        const first: ReturnType<Frame> = from.value(t);
        const last: ReturnType<Frame> = to.value(t);
        if (!first.success || !last.success)
          return withContactWarnings<Observation>({
            success: false, value: null,
            errors: [...(first.success ? [] : first.errors), ...(last.success ? [] : last.errors)],
          }, observed, first, last);
        return withContactWarnings({ ...last, value: blend(
          aim(observed.value, first.value.position),
          aim(observed.value, last.value.position),
          cycle(t).swing,
        ) }, observed, first);
      }));
    }
    case "trace": {
      // Each cycle runs the closed path once, from its first point back to
      // it, on the trace owner's minimum-jerk path and time-optimal timing
      // stretched over the cycle, scaled about the first point by the
      // cycle's amplitude.
      const layout: ReturnType<typeof humanStrokeTraceLoop> = humanStrokeTraceLoop(context, stroke);
      if (!layout.success) return layout;
      const closed: IAutoMovieVector3[] = layout.value;
      const first: IAutoMovieVector3 = closed[0]!;
      const { timed, uses }: IHumanStrokeTraceTimed =
        prepareHumanStrokeTraceTimed(context)(closed);
      const nominal: number = (props.end - props.start) / props.count;
      if (nominal < timed.end)
        return refuseHumanMotion({
          performer: context.subject,
          kind: "parameter",
          axis: "until",
          value: props.end,
          feasible: {
            kind: "range",
            minimum: props.start + props.count * timed.end,
            maximum: null,
            unit: "s",
          },
          reason: `each cycle traces the path in ${nominal.toFixed(3)} s, and the hand's rate limits need ${timed.end.toFixed(3)} s`,
          fix: "lengthen the window, make fewer cycles, or shorten the path",
        }, context.offset + props.start);
      const effector: ReturnType<typeof handed> = handed(stroke.effector, stroke, context, props.start);
      if (!effector.success) return effector;
      const start: ReturnType<typeof goal> = goal({
        effector: effector.value,
        target: {
          type: "offset",
          of: stroke.frame,
          transform: {
            position: first,
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      });
      if (!start.success) return start;
      const frame: BeneathFrame = prepareBeneathFrame(context, stroke.frame);
      const read: HumanReachTrajectoryRead = prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
        const observed: Observation = observeStrokeGoal(start.value, posture, t);
        if (!observed.success) return observed;
        const goal: IAutoMovieHumanLimbGoal = observed.value;
        const at: IHumanStrokeAt = cycle(t);
        if (at.ratio <= 0 || at.ratio >= 1) return observed;
        const placed: ReturnType<BeneathFrame> = frame(posture, t);
        if (!placed.success) return withContactWarnings(placed, observed);
        const local: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.subtract(
            timed.at(at.ratio * timed.end),
            first,
          ),
          at.amplitude,
        );
        const delta: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          placed.value.rotation,
          local,
        );
        return withContactWarnings({ ...placed, value: moved(goal, delta) }, observed);
      });
      const rests: number[] = readHumanTraceSurfaceStops(timed.surfaces, 0, timed.end)
        .slice(1, -1)
        .map((time: number): number => time / timed.end);
      return { success: true, value: { read, uses, rests }, ...(warnings.length === 0 ? {} : { warnings }) };
    }
    case "meeting": {
      // The joined contact pumps along world up on the clock every role
      // shares (`shared`), so the partners' hands stay together.
      const effector: ReturnType<typeof strokePoint> = strokePoint(true);
      if (!effector.success) return effector;
      const frame: ReturnType<typeof humanStrokeMeetingFrame> = humanStrokeMeetingFrame(context, stroke, props.start);
      if (!frame.success) return frame;
      if (frame.warnings !== undefined) warnings.push(...frame.warnings);
      const contact: ReturnType<typeof goal> = goal({
        effector: effector.value,
        target: {
          type: "world",
          transform: frame.value,
        },
      });
      if (!contact.success) return contact;
      return still(prepareStrokeGoal((posture: IAutoMovieMotionHumanPosture, t: number): Observation => {
        const observed: Observation = observeStrokeGoal(contact.value, posture, t);
        if (!observed.success) return observed;
        const goal: IAutoMovieHumanLimbGoal = observed.value;
        // Centred on the joined contact: the amplitude is the peak rise and
        // fall about it (`IOpenPalmPump`), and the shared clock's equal
        // periods join a sine's velocities at every turn.
        const { ratio, amplitude }: IHumanStrokeAt = cycle(t);
        return { ...observed, value: moved(goal, {
          x: 0,
          y: stroke.amplitude * amplitude * Math.sin(2 * Math.PI * ratio),
          z: 0,
        }) };
      }));
    }
    case "joint":
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: "stroke",
        value: stroke.type,
        reason:
          "a joint stroke swings clinical angles, which no limb goal states",
        fix: "repeat it with AutoMovieMotionHumanRepeat.of, not as a reach stage",
      }, context.offset + props.start);
  }
}
