import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionProfile,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRigReader,
  IAutoMovieConstraintError,
  IAutoMovieMotionCycle,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieMotionProfile,
  IAutoMovieMotionProp,
  IAutoMovieResult,
} from "@automovie/interface";

import { GRID } from "./articulate-operations/GRID";
import type { IMoved } from "./articulate-operations/IMoved";
import type { IPlanned } from "./articulate-operations/IPlanned";
import { JOIN } from "./articulate-operations/JOIN";
import { launch } from "./articulate-operations/launch";
import { settled } from "./articulate-operations/settled";
import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";
import { describePropMotionFinding } from "./describePropMotionFinding";
import type { IPropMotionFinding } from "./IPropMotionFinding";
import { refusePropMotion } from "./refusePropMotion";

/**
 * Plan an entity's own joint movements.
 *
 * Reports profile and joint findings alongside the admitted pose interval.
 */
export function articulate<Link extends string>(
  props: IAutoMovieMotionProp.IArticulateProps<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  function refuseTrack(
    finding: IPropMotionFinding,
    filmTime: number = props.tracks[0]?.profile.start ?? 0,
  ): IAutoMovieResult.IFailure<IAutoMovieMotionEntityPlan<Link>, IAutoMovieMotionProp.IError<"track">> {
    return refusePropMotion(props.entity.id, "articulate", holdEntityPlan(props.entity, props.placement, filmTime),
      "track", finding, { filmTime, point: props.placement.position });
  }
  function kernelFailure<Cause extends "track" | "pose">(
    cause: Cause,
    prefix: string,
    sources: readonly IAutoMovieConstraintError[],
    filmTime: number,
    value: IAutoMovieMotionEntityPlan<Link>,
  ): IAutoMovieResult.IFailure<IAutoMovieMotionEntityPlan<Link>, IAutoMovieMotionProp.IError<Cause>> {
    return {
      success: false,
      value,
      errors: sources.map((source: IAutoMovieConstraintError): IAutoMovieMotionProp.IError<Cause> => {
        const field: string = source.path.replace(/^\$input\.?/, "");
        const axis: string = cause === "pose" || field === "" ? prefix : `${prefix}.${field}`;
        return describePropMotionFinding(props.entity.id, "articulate", cause, {
          ...source, axis, path: `$input.${axis}`, feasible: source.feasible ?? null, source,
        }, { filmTime, point: props.placement.position });
      }),
    };
  }
  if (props.tracks.length === 0)
    return refuseTrack({
      axis: "tracks",
      value: 0,
      feasible: { kind: "range", minimum: 1, maximum: null, unit: "" },
      reason: "no joint is moved",
      fix: "give at least one track",
    });
  // Each moved link's tracks, in the order the links first appear.
  const moved: IMoved<Link>[] = [];
  const instants: IAutoMovieMotionEntityPlan.IInstant[] = [];
  const cycles: IAutoMovieMotionCycle[] = [];
  for (const [i, track] of props.tracks.entries()) {
    const type: string | undefined = props.entity.rig.bones.find(
      (bone: (typeof props.entity.rig.bones)[number]): boolean =>
        bone.bone === track.link,
    )?.joint.type;
    if (
      type === undefined ||
      (type !== "revolute" && type !== "continuous" && type !== "prismatic")
    )
      return refuseTrack({
        axis: `tracks[${i}].link`,
        value: track.link,
        feasible: null,
        reason:
          type === undefined
            ? `the rig has no link ${track.link}`
            : `the link ${track.link} is a ${type} joint, not one degree of freedom`,
        fix: "name a revolute, continuous or prismatic link of the rig",
      }, track.profile.start);
    // A pendulum's one prepared plan carries its period.
    const pendulum: IAutoMovieResult<AutoMovieEngineMotionProfile.IPendulumPlan, ErrorOfProfile, null> | undefined =
      track.profile.type === "pendulum"
        ? AutoMovieEngineMotionProfile.prepare(track.profile)
        : undefined;
    const prepared: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
      pendulum ?? AutoMovieEngineMotionProfile.prepare(track.profile);
    if (!prepared.success) return kernelFailure("track", `tracks[${i}].profile`, prepared.errors, track.profile.start,
      holdEntityPlan(props.entity, props.placement, track.profile.start));
    const plan: IAutoMovieMotionProfile.IPlan = prepared.value;
    const period: number | undefined = pendulum?.success === true ? pendulum.value.period : undefined;
    const known: IMoved<Link> | undefined = moved.find(
      ({ link }: IMoved<Link>): boolean => link === track.link,
    );
    const tracks: IMoved<Link> = known ?? { link: track.link, list: [] };
    const list: IPlanned[] = tracks.list;
    const previous: IPlanned | undefined = list.at(-1);
    if (previous !== undefined) {
      const last: number = previous.plan.at(previous.plan.end).value;
      if (plan.start < previous.plan.end)
        return refuseTrack({
          axis: `tracks[${i}].profile.start`,
          value: plan.start,
          feasible: {
            kind: "range",
            minimum: previous.plan.end,
            maximum: null,
            unit: "s",
          },
          reason: `the track begins before ${track.link}'s track before it ends`,
          fix: "begin each track of a link after the one before it ends",
        }, plan.start);
      const first: number = plan.at(plan.start).value;
      if (Math.abs(first - last) > JOIN * Math.max(1, Math.abs(last)))
        return refuseTrack({
          axis: `tracks[${i}].profile`,
          value: first,
          feasible: { kind: "range", minimum: last, maximum: last, unit: "" },
          reason: `the track begins at ${first}, not where ${track.link}'s track before it ends, ${last}`,
          fix: "begin each track at the value the one before it ends at",
        }, plan.start);
    }
    list.push({
      start: plan.start,
      plan,
      profile: track.profile,
      period,
    });
    if (known === undefined) moved.push(tracks);
    if (period !== undefined) {
      const cycle: ReturnType<typeof AutoMovieEngineMotionCycle.prepareFromTime> =
        AutoMovieEngineMotionCycle.prepareFromTime({
          name: `swing:${track.link}`,
          start: plan.start,
          frequency: 1 / period,
        });
      if (!cycle.success) return kernelFailure("track", `tracks[${i}].profile`, cycle.errors, plan.start,
        holdEntityPlan(props.entity, props.placement, plan.start));
      cycles.push(cycle.value);
    }
    if (track.launch !== undefined) {
      const t: number = launch(
        track.profile,
        plan,
        period,
        track.launch,
      );
      if (t !== Infinity)
        instants.push({ name: `launch:${track.link}`, time: t });
    }
  }
  const plans: IAutoMovieMotionProfile.IPlan[] = moved.flatMap(
    ({ list }: IMoved<Link>): IAutoMovieMotionProfile.IPlan[] =>
      list.map((entry: IPlanned): IAutoMovieMotionProfile.IPlan => entry.plan),
  );
  // The track each moved link is on, found by the track starts once its list
  // is whole.
  const onTrack: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  >[] = moved.map(({ list }: IMoved<Link>): ((t: number) => number) =>
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      list.length,
      (index: number): number => list[index]!.start,
    ),
  );
  // Each moved link's value at a second, in the order of `moved`.
  function valuesAt(t: number): number[] {
    return moved.map(({ list }: IMoved<Link>, k: number): number => {
      const chosen: IPlanned = (list[onTrack[k]!(t) - 1] ?? list[0])!;
      return chosen.plan.at(t).value;
    });
  }
  function travelsAt(t: number): Partial<Record<Link, number>> {
    const values: number[] = valuesAt(t);
    const travels: Partial<Record<Link, number>> = {};
    for (let i: number = 0; i < moved.length; ++i)
      travels[moved[i]!.link] = values[i]!;
    return travels;
  }

  // The rig admits every planned pose: no joint past its limit, no
  // interlocked joint off its rest while its holder is outside its free
  // range, no coupled joint driven but through a reversible coupling. Each
  // profile moves one way between its link's track ends, so the poses are
  // read at every track's ends and on an even grid between consecutive ones.
  const rig: IAutoMovieArticulatedRigReader<Link> =
    AutoMovieEngineKinematics.prepareArticulatedRig(props.entity.rig);
  // Where each rig bone's value stands among the moved links, or none.
  const slots: number[] = props.entity.rig.bones.map(
    (bone: (typeof props.entity.rig.bones)[number]): number =>
      moved.findIndex(({ link }: IMoved<Link>): boolean => link === bone.bone),
  );
  const whole: IAutoMovieArticulatedRigReader.IDemand = rig.demand();
  // The places of the moved links' values, in the rig's order.
  const order: number[] = slots.flatMap((slot: number, at: number): number[] =>
    slot < 0 ? [] : [at],
  );
  // The track ends once each, in time order.
  const ends: number[] = moved
    .flatMap(({ list }: IMoved<Link>): number[] =>
      list.flatMap((entry: IPlanned): number[] => [
        entry.plan.start,
        settled(entry),
      ]),
    )
    .sort((a: number, b: number): number => a - b);
  const breaks: number[] = ends.filter(
    (value: number, at: number): boolean => at === 0 || value !== ends[at - 1],
  );
  const startTime: number = Math.min(...plans.map((plan) => plan.start));
  const endTime: number = Math.max(...plans.map((plan) => plan.end));
  let acceptedUntil: number | undefined;
  for (let k: number = 0; k < breaks.length; ++k) {
    const start: number = breaks[k]!;
    const span: { start: number; end: number } = {
      start,
      end: breaks[k + 1] ?? start,
    };
    const pieces: number = span.end > span.start ? GRID : 1;
    for (let step: number = 0; step < pieces; ++step) {
      const t: number =
        span.start + ((span.end - span.start) * step) / pieces;
      const values: number[] = valuesAt(t);
      const resolved: IAutoMovieArticulatedRigReader.IScalarResult = whole.read(
        undefined,
        undefined,
        slots.map((slot: number): number | undefined => slot < 0 ? undefined : values[slot]),
        order,
      );
      if (!resolved.success) {
        const value: IAutoMovieMotionEntityPlan<Link> = acceptedUntil === undefined
          ? holdEntityPlan(props.entity, props.placement, startTime)
          : entityPlan(acceptedUntil, true);
        return kernelFailure("pose", "tracks", resolved.errors, t, value);
      }
      acceptedUntil = t;
    }
  }
  return { success: true, value: entityPlan(endTime, false) };

  function entityPlan(end: number, partial: boolean): IAutoMovieMotionEntityPlan<Link> {
    return {
      entity: props.entity,
      start: startTime,
      end,
      pose: (t: number): IAutoMovieMotionPose<Link> => ({
        root: {
          position: { ...props.placement.position },
          rotation: { ...props.placement.rotation },
        },
        links: {},
        travels: travelsAt(partial ? Math.min(t, end) : t),
      }),
      rate: (): null => null,
      cycles: partial ? [] : cycles,
      instants: (partial ? instants.filter((instant) => instant.time <= end) : instants).sort(
        (
          a: IAutoMovieMotionEntityPlan.IInstant,
          b: IAutoMovieMotionEntityPlan.IInstant,
        ): number => a.time - b.time,
      ),
    };
  }
}

type ErrorOfProfile = Extract<ReturnType<typeof AutoMovieEngineMotionProfile.prepare>, { success: false }>["errors"][number];
