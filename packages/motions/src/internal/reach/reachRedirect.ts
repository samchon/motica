import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanNaturalBend } from "../body-kinematics/prepareHumanNaturalBend";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import type { IHumanLimbBeneathGoal } from "../reach-placement/IHumanLimbBeneathGoal";
import { prepareHumanLimbBeneath } from "../reach-placement/prepareHumanLimbBeneath";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { ISubmovementKey } from "./ISubmovementKey";
import { goalAtEntry } from "./goalAtEntry";
import { straight } from "./straight";

/**
 * A reach redirected to a new target at an instant: a minimum-jerk
 * submovement from the old target to the new added to the ongoing path on the
 * same clock (Flash and Henis 1991).
 */
export function reachRedirect<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IRedirect<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.time);
  const beneath: IHumanLimbBeneath | undefined = prepareHumanLimbBeneath(
    context,
    props.limb,
  )(start);
  const entry: IHumanLimbKey["goal"] = goalAtEntry(
    context,
    props.limb,
    props.side,
  );
  const initial: ReturnType<IHumanLimbBeneath["goal"]> | undefined = beneath?.goal(start);
  if (initial?.success === false) return initial;
  const old: IAutoMovieVector3 = initial?.value.world ?? entry.point;
  const target: ReturnType<ReturnType<ReturnType<typeof prepareHumanFrame>>["at"]> =
    prepareHumanFrame(context, props.target)().at(start);
  if (!target.success) return withContactWarnings(target, initial);
  const step: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(target.value.position, old);
  const duration: number =
    props.duration ?? straight(AutoMovieEngineVector3.length(step));
  // The submovement's share is 0 at its onset and 1 at its end, two stops
  // whose segment is the minimum-jerk quintic (Flash and Hogan 1985).
  const onsets: readonly ISubmovementKey[] =
    duration > 0
      ? [
          { time: start, weight: 0 },
          { time: start + duration, weight: 1 },
        ]
      : [{ time: start, weight: 1 }];
  const natural: (wrist: IAutoMovieVector3) => IAutoMovieVector3 | null =
    props.limb === "leftLeg" || props.limb === "rightLeg"
      ? (): null => null
      : prepareHumanNaturalBend(context, props.side);
  function key({ time, weight }: ISubmovementKey, held: IHumanLimbBeneathGoal | undefined): IHumanLimbKey {
    const shift: IAutoMovieVector3 = AutoMovieEngineVector3.scale(step, weight);
    const world: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      held?.world ?? entry.point,
      shift,
    );
    const bend: IAutoMovieVector3 =
      natural(world) ?? AutoMovieEngineVector3.add(entry.bend, shift);
    const frame: IAutoMovieRigidTransform | undefined = held?.frame;
    const local: ((world: IAutoMovieVector3) => IAutoMovieVector3) | undefined =
      frame === undefined
        ? undefined
        : AutoMovieEngineRigidTransform.prepareLocalPoint(frame);
    return {
      // A goal beneath may still be moving at the onset, so the limb passes
      // through it there; the submovement ends at rest.
      type:
        weight === 0 &&
        beneath !== undefined &&
        beneath.track?.position.degree !== 0
          ? "pass"
          : "stop",
      time,
      goal: {
        point: local === undefined ? world : local(world),
        rotation: held?.rotation ?? entry.rotation,
        bend: local === undefined ? bend : local(bend),
      },
      pose: context.entry.pose,
      ...(frame === undefined ? {} : { frame }),
    };
  }
  const warnings: IAutoMovieMotionError[] = [...(initial?.warnings ?? []), ...(target.warnings ?? [])];
  const keys: IHumanLimbKey[] = [];
  for (const onset of onsets) {
    const held: ReturnType<IHumanLimbBeneath["goal"]> | undefined =
      onset.time === start ? initial : beneath?.goal(onset.time);
    if (held?.success === false) return withContactWarnings(held, { warnings });
    if (onset.time !== start) warnings.push(...(held?.warnings ?? []));
    keys.push(key(onset, held?.value));
  }
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
        start,
        end: props.phases.end,
        body: context.body,
        limb: props.limb,
        ...(beneath?.input === undefined
          ? {}
          : { input: beneath.input.name }),
        keys,
        command: "AutoMovieMotionHumanReach.redirect",
        ...(context.work === undefined ? {} : { work: context.work }),
  });
  if (!track.success) return withContactWarnings(track, { warnings });
  return withContactWarnings({ ...track, value: prepareHumanPart({
    tracks: [track.value],
    inputs: beneath?.input === undefined ? [] : [beneath.input],
  }) }, { warnings });
}
