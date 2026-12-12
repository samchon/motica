import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { copyArchetypePose } from "../articulated-placement/copyArchetypePose";
import { ownsEquineLibertyRows } from "../equine-animation-data/ownsEquineLibertyRows";
import { planEquineLibertyRows } from "../equine-animation-data/planEquineLibertyRows";
import type { IEquineBodyPosePrepared } from "../equine-body-placement/IEquineBodyPosePrepared";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import { ownsEquineHobbleRows } from "../equine-equipment/ownsEquineHobbleRows";
import { planEquineHobbleRows } from "../equine-equipment/planEquineHobbleRows";
import type { IQuadrupedBarrelBar } from "../quadruped-anatomy/IQuadrupedBarrelBar";
import { findQuadrupedBarrel } from "../quadruped-anatomy/findQuadrupedBarrel";
import type { IEquineStanceArchetypeSpan } from "./IEquineStanceArchetypeSpan";
import type { IEquineStanceRowsEvent } from "./IEquineStanceRowsEvent";
import type { IEquineStanceRowsPlan } from "./IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "./IEquineStanceRowsState";
import { endpointEquineStanceArchetype } from "./endpointEquineStanceArchetype";
import { frameEquineStanceArchetype } from "./frameEquineStanceArchetype";
import { partEquineStanceArchetype } from "./partEquineStanceArchetype";
import { planEquineStanceRows } from "./planEquineStanceRows";
import { refuseEquineStanceArchetype } from "./refuseEquineStanceArchetype";
import { stillEquineStanceSupport } from "./stillEquineStanceSupport";

/** Play responses after a ride halts. */
export function afterEquineStanceArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  cues: readonly AutoMovieArchetypeEquineStanceCue.Cue[],
): IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
  const prepared: AutoMovieArchetype.IAdmission<IEquineBodyPosePrepared<Id, D>> =
    prepareEquineBodyPose(animal);
  if (!prepared.success) return { ...prepared, value: ride };
  const body: IEquineBodyPosePrepared<Id, D> = prepared.value;
  const advisory = prepared.warnings === undefined ? {} : { warnings: prepared.warnings };
  const halt: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(ride.duration);
  const parts: readonly IAutoMovieModelPart[] = halt.archetype.parts;
  const trunkPart: IAutoMovieModelPart = partEquineStanceArchetype(
    parts,
    "trunk",
  );
  // The rig's origin is at the barrel's rear centre, while its drawn frame
  // is centred on the axis. The producer records the oval mesh's bar ends.
  const barrel: IQuadrupedBarrelBar | undefined =
    trunkPart.geometry.type !== "primitive" &&
    halt.archetype.record?.kind === "quadruped"
      ? findQuadrupedBarrel(halt.archetype, "trunk")
      : undefined;
  const trunk: IAutoMovieTransform =
    barrel === undefined
      ? frameEquineStanceArchetype(trunkPart)
      : { ...barrel.frame, translation: barrel.from };
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    trunk.rotation,
    AutoMovieEngineQuaternion.inverse(body.trunk.rotation),
  );
  let state: IEquineStanceRowsState = {
    trunk: {
      rotation,
      translation: AutoMovieEngineVector3.subtract(
        trunk.translation,
        AutoMovieEngineQuaternion.rotateVector(
          rotation,
          body.trunk.translation,
        ),
      ),
    },
    anchors: {
      leftFore: endpointEquineStanceArchetype(parts, "leftFore"),
      rightFore: endpointEquineStanceArchetype(parts, "rightFore"),
      leftHind: endpointEquineStanceArchetype(parts, "leftHind"),
      rightHind: endpointEquineStanceArchetype(parts, "rightHind"),
    },
  };
  const rest: IEquineStanceRowsState = state;
  const spans: IEquineStanceArchetypeSpan<Id, D>[] = [];
  let last: number = -Infinity;
  const ordered: readonly AutoMovieArchetypeEquineStanceCue.Cue[] = [...cues].sort(
    (
      p: AutoMovieArchetypeEquineStanceCue.Cue,
      q: AutoMovieArchetypeEquineStanceCue.Cue,
    ): number => p.from - q.from,
  );
  for (const [index, cue] of ordered.entries()) {
    if (cue.entry <= 0 || cue.hold < 0 || cue.exit <= 0 || cue.from < last)
      return refuse(
        animal.archetype,
        "phases",
        cue.from,
        `the ${cue.kind} has malformed or overlapping phases`,
      );
    if (
      (cue.kind === "rear" || cue.kind === "buck") &&
      (cue.pitch <= 0 || cue.pitch >= 90)
    )
      return refuse(
        animal.archetype,
        "pitch",
        cue.pitch,
        `a ${cue.kind} pitches the trunk between 0 and 90 degrees`,
      );
    if (
      cue.kind === "crowHops" &&
      (!Number.isInteger(cue.count) ||
        cue.count < 1 ||
        cue.pitch <= 0 ||
        cue.pitch >= 90)
    )
      return refuse(
        animal.archetype,
        "count",
        cue.count,
        "crow hops are a whole number of hops from one, each pitching between 0 and 90 degrees",
      );
    if (
      cue.kind === "spin" &&
      (cue.degrees === 0 || Math.abs(cue.degrees) > 360)
    )
      return refuse(
        animal.archetype,
        "degrees",
        cue.degrees,
        "a spin turns a nonzero amount up to a full turn either way",
      );
    if (cue.kind === "setBack" && (cue.pitch <= 0 || cue.pitch >= 45))
      return refuse(
        animal.archetype,
        "pitch",
        cue.pitch,
        "a set back drops the hindquarters between 0 and 45 degrees",
      );
    if (cue.kind === "stepAside" && cue.width <= 0)
      return refuse(
        animal.archetype,
        "width",
        cue.width,
        "a step aside steps a positive width",
      );
    if (
      (cue.kind === "capriole" || cue.kind === "courbette") &&
      cue.hold <= 0
    )
      return refuse(
        animal.archetype,
        "hold",
        cue.hold,
        `a ${cue.kind} flies through a positive hold`,
      );
    if (cue.from < ride.duration && ride.plan.at(cue.from).speed > 0)
      return refuse(
        animal.archetype,
        "from",
        cue.from,
        `the ${cue.kind} is asked for while the horse is moving`,
      );
    const requested: AutoMovieArchetype.IAdmission<IEquineStanceRowsPlan> =
      ownsEquineHobbleRows(cue)
        ? planEquineHobbleRows(body, state, cue)
        : ownsEquineLibertyRows(cue)
          ? planEquineLibertyRows(body, state, cue)
          : { success: true, value: planEquineStanceRows(body, state, cue) };
    if (!requested.success) return stop(requested.errors);
    const plan: IEquineStanceRowsPlan = requested.value;
    let entryPose: AutoMovieArchetype<Id, D> | undefined;
    for (const share of plan.keys) {
      const admitted: AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>> =
        body.solve(plan.goal(share), halt.placement);
      if (!admitted.success) return stop(admitted.errors);
      if (share === 1) entryPose = admitted.value;
    }

    // A hold that moves is admitted at its quarters too.
    const hold: IEquineStanceRowsPlan["hold"] = plan.hold;
    if (hold !== undefined)
      for (const quarter of [0.25, 0.5, 0.75]) {
        const admitted: AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>> =
          body.solve(hold(quarter * cue.hold), halt.placement);
        if (!admitted.success)
          return stop(admitted.errors, cue.from + cue.entry + quarter * cue.hold);
      }
    state = plan.end;
    const held: number = cue.from + cue.entry;
    const settle: number = held + cue.hold;
    last = settle + cue.exit;
    const stood: IEquineStanceArchetypeSpan<Id, D>["stood"] =
      state !== rest && last < (ordered[index + 1]?.from ?? Infinity)
        ? prepareStanding(state)
        : undefined;
    spans.push({ plan, held, settle, end: last, entryPose, stood });
  }

  return { success: true, value: finish(), ...advisory };

  function refuse(
    archetype: string,
    axis: string,
    value: unknown,
    reason: string,
  ): IAutoMovieResult.IFailure<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
    return stop([refuseEquineStanceArchetype(archetype, axis, value, reason)]);
  }

  /** Keep the earlier accepted rows when a later response cannot enter. */
  function stop(
    errors: readonly IAutoMovieArchetypeError[],
    time?: number,
  ): IAutoMovieResult.IFailure<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
    const tail: IEquineStanceArchetypeSpan<Id, D> | undefined = spans.at(-1);
    if (tail !== undefined && tail.stood === undefined && tail.plan.end !== rest)
      tail.stood = prepareStanding(tail.plan.end);
    return {
      success: false,
      value: spans.length === 0 ? ride : finish(),
      errors: time === undefined ? errors : errors.map((finding) => ({
        ...finding,
        location: { filmTime: time, ...finding.location },
      })),
      ...advisory,
    };
  }

  /** Build playback from the responses that actually entered the schedule. */
  function finish(): AutoMovieArchetypeRide.IRide<Id, D> {
    const jerk: AutoMovieEngineMotionSampling.IMinimumJerk =
      AutoMovieEngineMotionSampling.prepareMinimumJerk();

    // The first plan that has not ended at a second.
    const unended: (t: number) => number =
      AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        spans.length,
        (index: number): number => spans[index]!.end,
      );

    function at(t: number): AutoMovieArchetypeRide.ISample<Id, D> {
      const index: number = unended(t);
      const span: IEquineStanceArchetypeSpan<Id, D> | undefined = spans[index];
      if (span === undefined || t < span.plan.cue.from) {
        // Between responses the stance stands where the last one ended.
        const stood: IEquineStanceArchetypeSpan<Id, D>["stood"] = spans[index - 1]?.stood;
        return stood === undefined
          ? ride.at(t)
          : sample(stood.success ? { ...stood, value: copyArchetypePose(stood.value) } : stood, t);
      }
      const { plan, held, settle, end, entryPose }: IEquineStanceArchetypeSpan<Id, D> = span;
      const cue: AutoMovieArchetypeEquineStanceCue.Cue = plan.cue;
      const hold: IEquineStanceRowsPlan["hold"] = plan.hold;
      if (hold !== undefined && t >= held && t < settle)
        return sample(body.solve(hold(t - held), halt.placement), t);
      const share: number =
        plan.fixedGoal === true
          ? 1
          : t < held
            ? jerk.share((t - cue.from) / cue.entry)
            : t < settle
              ? 1
              : plan.end === plan.start
                ? jerk.share((end - t) / cue.exit)
                : 1 + jerk.share((t - settle) / cue.exit);
      return sample(
        share === 1 && entryPose !== undefined
          ? { success: true, value: copyArchetypePose(entryPose) }
          : body.solve(plan.goal(share), halt.placement),
        t,
      );
    }
    function sample(
      posed: AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>>,
      t: number,
    ): AutoMovieArchetypeRide.ISample<Id, D> {
      if (posed.success) return {
        archetype: posed.value,
        placement: AutoMovieArchetypeFrame.copy(halt.placement),
        trajectory: ride.plan.at(t),
        ...(posed.warnings === undefined ? {} : { articulation: posed }),
      };
      const fallback: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(t);
      const source: AutoMovieArchetypeRide.ISample<Id, D>["articulation"] = fallback.articulation;
      const warnings: IAutoMovieArchetypeError[] = [...(source?.warnings ?? []), ...(posed.warnings ?? [])];
      return {
        ...fallback,
        articulation: {
          success: false,
          value: source?.success === false ? source.value : fallback.archetype,
          errors: [
            ...(source?.success === false ? source.errors : []),
            ...posed.errors.map((finding) => ({
              ...finding,
              location: { filmTime: t, ...finding.location },
            })),
          ],
          ...(warnings.length === 0 ? {} : { warnings }),
        },
      };
    }
    const instants: AutoMovieArchetypeRide.IRideInstant[] = [
      ...ride.instants,
      ...spans.flatMap(({ plan, held, settle, end }: IEquineStanceArchetypeSpan<Id, D>): AutoMovieArchetypeRide.IRideInstant[] => {
        const cue: AutoMovieArchetypeEquineStanceCue.Cue = plan.cue;
        return [
          { time: cue.from, label: `${cue.kind}:entry` },
          { time: held, label: `${cue.kind}:hold` },
          { time: settle, label: `${cue.kind}:settle` },
          { time: end, label: `${cue.kind}:end` },
          ...plan.events.map(
            (
              event: IEquineStanceRowsEvent,
            ): AutoMovieArchetypeRide.IRideInstant => ({
              time: event.entry
                ? cue.from + event.time * cue.entry
                : plan.end === plan.start
                  ? settle + (1 - event.time) * cue.exit
                  : settle + event.time * cue.exit,
              label: event.label,
            }),
          ),
        ];
      }),
    ].sort(
      (
        p: AutoMovieArchetypeRide.IRideInstant,
        q: AutoMovieArchetypeRide.IRideInstant,
      ): number => p.time - q.time,
    );
    return {
      plan: ride.plan,
      duration: Math.max(ride.duration, last),
      instants,
      at,
      frame: (id: Id, t: number): IAutoMovieTransform => {
        const sample: AutoMovieArchetypeRide.ISample<Id, D> = at(t);
        return AutoMovieArchetypeFrame.compose(
          sample.placement,
          sample.archetype.affordance(id).frame,
        );
      },
    };
  }

  function prepareStanding(state: IEquineStanceRowsState): IEquineStanceArchetypeSpan<Id, D>["stood"] {
    return body.solve(stillEquineStanceSupport(state), halt.placement);
  }
}
