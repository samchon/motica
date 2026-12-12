import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineExpression } from "../../animals/AutoMovieArchetypeEquineExpression";
import type { AutoMovieArchetypeEquineExpressionCue } from "../../animals/AutoMovieArchetypeEquineExpressionCue";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { reportArchetypeRideArticulation } from "../articulated-placement/reportArchetypeRideArticulation";
import { EQUINE_EXPRESSION_CONSTANTS_CARRIAGES } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_CARRIAGES";
import { EQUINE_EXPRESSION_CONSTANTS_CHEW_DEGREES } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_CHEW_DEGREES";
import { EQUINE_EXPRESSION_CONSTANTS_CHEW_HZ } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_CHEW_HZ";
import { EQUINE_EXPRESSION_CONSTANTS_CURL_DEGREES } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_CURL_DEGREES";
import { EQUINE_EXPRESSION_CONSTANTS_EARS } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_EARS";
import { EQUINE_EXPRESSION_CONSTANTS_OPEN_DEGREES } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_OPEN_DEGREES";
import { EQUINE_EXPRESSION_CONSTANTS_SHAKE } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_SHAKE";
import { EQUINE_EXPRESSION_CONSTANTS_SLACK_DEGREES } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_SLACK_DEGREES";
import { EQUINE_EXPRESSION_CONSTANTS_SWISH } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_SWISH";
import { EQUINE_EXPRESSION_CONSTANTS_TAILS } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_TAILS";
import { EQUINE_EXPRESSION_CONSTANTS_YAWN_DEGREES } from "../equine-animation-data/EQUINE_EXPRESSION_CONSTANTS_YAWN_DEGREES";
import type { EquineExpressionConstantsHeading } from "../equine-animation-data/EquineExpressionConstantsHeading";
import type { EquineExpressionConstantsHeld } from "../equine-animation-data/EquineExpressionConstantsHeld";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { prepareQuadrupedFrames } from "../quadruped-placement/prepareQuadrupedFrames";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { EquineHeadTrajectoryTurnReader } from "./EquineHeadTrajectoryTurnReader";
import { EquineNodding } from "./EquineNodding";
import type { IEquineExpressionAim } from "./IEquineExpressionAim";
import type { IEquineExpressionChannel } from "./IEquineExpressionChannel";
import type { IEquineExpressionHeadWindow } from "./IEquineExpressionHeadWindow";
import type { IEquineExpressionPoseChannels } from "./IEquineExpressionPoseChannels";
import type { IEquineExpressionPosePrepared } from "./IEquineExpressionPosePrepared";
import type { IEquineHeadReachBars } from "./IEquineHeadReachBars";
import type { IEquineHeadReachTurn } from "./IEquineHeadReachTurn";
import type { IEquineHeadTrajectoryRadii } from "./IEquineHeadTrajectoryRadii";
import { admitEquineExpressionAdmission } from "./admitEquineExpressionAdmission";
import { faceEquineHeadReach } from "./faceEquineHeadReach";
import { localEquineExpressionAdmission } from "./localEquineExpressionAdmission";
import { obstaclesEquineExpression } from "./obstaclesEquineExpression";
import { partEquineModel } from "./partEquineModel";
import { pitchedEquineHeadReach } from "./pitchedEquineHeadReach";
import { planEquineHeadTrajectory } from "./planEquineHeadTrajectory";
import { prepareEnvelopeEquineExpressionAdmission } from "./prepareEnvelopeEquineExpressionAdmission";
import { prepareEquineExpressionPose } from "./prepareEquineExpressionPose";
import { prepareEquineHeadClearance } from "./prepareEquineHeadClearance";
import { prepareLegEquineHeadTrajectory } from "./prepareLegEquineHeadTrajectory";
import { preparePoseEquineExpressionPose } from "./preparePoseEquineExpressionPose";
import { prepareTargetEquineExpressionAdmission } from "./prepareTargetEquineExpressionAdmission";
import { radiusEquineBar } from "./radiusEquineBar";
import { reachEquineHeadReach } from "./reachEquineHeadReach";
import { restEquineHeadTrajectory } from "./restEquineHeadTrajectory";

/** Layer cues over an equid's ride. */
export function layerEquineExpressionArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  cues: readonly AutoMovieArchetypeEquineExpressionCue.Cue[],
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineExpression.IRide<Id, D>> {
  const record: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadruped.IRecord> =
    admitQuadrupedRecord(animal);
  if (!record.success) return record;
  const species: AutoMovieArchetypeQuadruped.ISpecies = record.value.species;
  if (species.nodding !== EquineNodding)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: animal.archetype,
      axis: "animal",
      value: animal.archetype,
      feasible: null,
      reason: `a ${animal.archetype} has no equid's bridled head`,
      fix: "Layer equine expression over a horse, pony, donkey or mule.",
    });
  const admitted: AutoMovieArchetype.IAdmission<readonly EquineExpressionConstantsHeld[]> = admitEquineExpressionAdmission(
    animal.archetype,
    cues,
  );
  if (!admitted.success) return admitted;
  const held: readonly EquineExpressionConstantsHeld[] = admitted.value;
  const framesOf: ReturnType<typeof prepareQuadrupedFrames> =
    prepareQuadrupedFrames(animal, QUADRUPED_SKELETON_BONES);
  const rest: readonly (IAutoMovieTransform | undefined)[] = framesOf(animal);
  const prepared: IEquineExpressionPosePrepared =
    prepareEquineExpressionPose(
      animal,
      species,
      rest,
    );
  const head: IAutoMovieModelPart = partEquineModel(animal, "head");
  if (
    head.geometry.type !== "primitive" ||
    head.geometry.shape.type !== "capsule"
  )
    throw new Error("the equine head is not a capsule");
  const muzzle: number =
    head.geometry.shape.height + head.geometry.shape.radius;
  const radii: IEquineHeadTrajectoryRadii = {
    neck: radiusEquineBar(partEquineModel(animal, "neck")),
    head: radiusEquineBar(head),
  };

  // The head channel's cues in time order, one at a time: a cue that starts where the one before ends takes over from it.
  const heads: readonly EquineExpressionConstantsHeading[] = held
    .filter(
      (cue: EquineExpressionConstantsHeld): cue is EquineExpressionConstantsHeading =>
        cue.kind === "attend" ||
        cue.kind === "reach" ||
        cue.kind === "carriage",
    )
    .sort((p: EquineExpressionConstantsHeading, q: EquineExpressionConstantsHeading): number => p.from - q.from);
  const clearReach: ReturnType<typeof prepareEquineHeadClearance> | undefined =
    heads.some(
      (cue: EquineExpressionConstantsHeading): boolean => cue.kind === "reach",
    )
      ? prepareEquineHeadClearance(animal)
      : undefined;

  const jerk: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const pose: ReturnType<typeof preparePoseEquineExpressionPose> =
    preparePoseEquineExpressionPose(prepared);
  const inverseTrunk: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.inverse(prepared.trunk);
  const still: IEquineHeadReachTurn = restEquineHeadTrajectory();

  // Each cue's envelope and its authored carriage, resolved once.
  const channelsOf: readonly IEquineExpressionChannel[] = held.map(
    (cue: EquineExpressionConstantsHeld): IEquineExpressionChannel => ({
      cue,
      envelope: prepareEnvelopeEquineExpressionAdmission(cue),
      ear:
        cue.kind === "ear"
          ? EQUINE_EXPRESSION_CONSTANTS_EARS[cue.carriage]
          : undefined,
      raise:
        cue.kind === "tail"
          ? EQUINE_EXPRESSION_CONSTANTS_TAILS[cue.carriage]
          : undefined,
    }),
  );

  // Each head cue's target, resolved once, and the cue that holds a second.
  const aimed: readonly IEquineExpressionAim[] = heads.map(
    (cue: EquineExpressionConstantsHeading): IEquineExpressionAim => ({
      cue,
      aim:
        cue.kind === "carriage"
          ? undefined
          : prepareTargetEquineExpressionAdmission(cue),
    }),
  );
  const turning: (t: number) => IEquineExpressionHeadWindow | undefined =
    AutoMovieEngineKeyframeSearch.prepareFirstContaining(
      heads.map(
        (cue: EquineExpressionConstantsHeading, index: number): IEquineExpressionHeadWindow => ({
          start: cue.from,
          end: cue.to,
          index,
        }),
      ),
    );

  /**
   * The layered sample at a film second.
   */
  function at(t: number): AutoMovieArchetypeRide.ISample<Id, D> {
    return posedAt(t) ?? ride.at(t);
  }

  /** Pose an active expression and leave idle reads to the base ride. */
  function posedAt(t: number): AutoMovieArchetypeRide.ISample<Id, D> | undefined {
    const channels: IEquineExpressionPoseChannels = {
      ears: {},
      jaw: 0,
      lip: 0,
      roll: 0,
      tail: { raise: 0, swing: 0 },
    };
    // A head cue holds the seconds strictly inside both of its ends.
    const window: IEquineExpressionHeadWindow | undefined = turning(t);
    const index: number =
      window !== undefined && t > window.start ? window.index : -1;
    const heading: IEquineExpressionAim | undefined = aimed[index];
    for (const each of channelsOf) {
      const cue: EquineExpressionConstantsHeld = each.cue;
      const share: number = each.envelope(t);
      if (share === 0) continue;
      if (
        cue.kind === "attend" ||
        cue.kind === "reach" ||
        cue.kind === "carriage"
      )
        continue;
      else if (cue.kind === "ear")
        channels.ears[cue.side] = {
          direction: each.ear!,
          share,
        };
      else if (cue.kind === "jaw")
        channels.jaw +=
          share *
          (cue.action === "open"
            ? EQUINE_EXPRESSION_CONSTANTS_OPEN_DEGREES
            : cue.action === "yawn"
              ? EQUINE_EXPRESSION_CONSTANTS_YAWN_DEGREES
              : (EQUINE_EXPRESSION_CONSTANTS_CHEW_DEGREES / 2) *
                (1 -
                  Math.cos(
                    2 *
                      Math.PI *
                      EQUINE_EXPRESSION_CONSTANTS_CHEW_HZ *
                      (t - cue.from),
                  )));
      else if (cue.kind === "lip") {
        if (cue.action === "curl")
          channels.lip = share * EQUINE_EXPRESSION_CONSTANTS_CURL_DEGREES;
        else channels.jaw += share * EQUINE_EXPRESSION_CONSTANTS_SLACK_DEGREES;
      } else if (cue.kind === "shake")
        channels.roll =
          share *
          EQUINE_EXPRESSION_CONSTANTS_SHAKE.degrees *
          Math.sin(
            2 *
              Math.PI *
              EQUINE_EXPRESSION_CONSTANTS_SHAKE.hertz *
              (t - cue.from),
          );
      else
        channels.tail = {
          raise: share * each.raise!,
          swing:
            cue.carriage === "swish"
              ? share *
                EQUINE_EXPRESSION_CONSTANTS_SWISH.degrees *
                Math.sin(
                  2 *
                    Math.PI *
                    EQUINE_EXPRESSION_CONSTANTS_SWISH.hertz *
                    (t - cue.from),
                )
              : 0,
        };
    }
    if (
      heading === undefined &&
      channels.jaw === 0 &&
      channels.lip === 0 &&
      channels.roll === 0 &&
      channels.tail.raise === 0 &&
      channels.tail.swing === 0 &&
      Object.keys(channels.ears).length === 0
    )
      return undefined;
    const base: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(t);
    const current: readonly (IAutoMovieTransform | undefined)[] = framesOf(base.archetype);
    const target: IAutoMovieVector3 | undefined = heading?.aim === undefined
      ? undefined
      : localEquineExpressionAdmission(base, heading.aim(t));
    const errors: IAutoMovieArchetypeError[] = [];
    if (heading !== undefined) {
      const head: AutoMovieArchetype.IAdmission<IEquineHeadReachTurn> =
        trajectory(base, barsOf(current), target, index, t);
      if (head.success) channels.head = { turn: head.value, share: 1 };
      else errors.push(...head.errors);
    }
    let posed: AutoMovieArchetypeRide.IPose<Id, D> = pose(base, current, channels);
    if (heading?.cue.kind === "reach" && channels.head !== undefined) {
      errors.push(...clearReach!(posed.archetype, target!));
      if (errors.length !== 0) {
        delete channels.head;
        posed = pose(base, current, channels);
      }
    }
    return reportArchetypeRideArticulation(
      { ...base, placement: posed.placement },
      posed.archetype,
      errors.map((finding) => ({ ...finding, location: { filmTime: t, ...finding.location } })),
    );
  }

  /**
   * The head channel's turns at a second: the active cue's full turns, eased
   * in along a trajectory from rest, or from an adjacent cue's turns that it
   * takes over, and eased out to rest unless an adjacent cue takes over; a
   * reach around another body plans its trajectory around it
   * (`EquineHeadTrajectory`).
   */
  function trajectory(
    base: AutoMovieArchetypeRide.ISample<Id, D>,
    bars: IEquineHeadReachBars,
    target: IAutoMovieVector3 | undefined,
    index: number,
    t: number,
  ): AutoMovieArchetype.IAdmission<IEquineHeadReachTurn> {
    const aim: IEquineExpressionAim = aimed[index]!;
    const cue: EquineExpressionConstantsHeading = aim.cue;
    const before: IEquineExpressionAim | undefined = aimed[index - 1];
    const after: IEquineExpressionAim | undefined = aimed[index + 1];
    const rising: number = (t - cue.from) / cue.ease;
    const falling: number =
      after !== undefined && after.cue.from === cue.to
        ? Infinity
        : (cue.to - t) / cue.ease;
    const goal: AutoMovieArchetype.IAdmission<IEquineHeadReachTurn> = turn(bars, cue, target);
    if (!goal.success || (rising >= 1 && falling >= 1)) return goal;
    const start: AutoMovieArchetype.IAdmission<IEquineHeadReachTurn> =
      rising < falling && before !== undefined && before.cue.to === cue.from
        ? turn(
            bars,
            before.cue,
            before.aim === undefined
              ? undefined
              : localEquineExpressionAdmission(base, before.aim(t)),
          )
        : { success: true, value: still };
    if (!start.success) return start;
    const share: number = jerk.share(Math.max(0, Math.min(1, rising, falling)));
    if (cue.kind !== "reach" || cue.around === undefined)
      return { success: true, value: prepareLegEquineHeadTrajectory(start.value, goal.value)(share) };
    const path: AutoMovieArchetype.IAdmission<EquineHeadTrajectoryTurnReader> =
      planEquineHeadTrajectory(
        bars,
        radii,
        start.value,
        goal.value,
        obstaclesEquineExpression(base, cue.around.at(t)),
        animal.archetype,
      );
    return path.success ? { success: true, value: path.value(share) } : path;
  }

  /**
   * The current neck and head bars.
   */
  function barsOf(
    current: readonly (IAutoMovieTransform | undefined)[],
  ): IEquineHeadReachBars {
    const neck: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.neck]!;
    const poll: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.head]!;
    return {
      root: neck.translation,
      neck: neck.rotation,
      poll: poll.translation,
      head: poll.rotation,
      muzzle,
      body: AutoMovieEngineQuaternion.multiply(
        current[QUADRUPED_SKELETON_INDEX.trunk]!.rotation,
        inverseTrunk,
      ),
    };
  }

  /**
   * The full turns of a head-channel cue at a second.
   */
  function turn(
    bars: IEquineHeadReachBars,
    cue: EquineExpressionConstantsHeading,
    target: IAutoMovieVector3 | undefined,
  ): AutoMovieArchetype.IAdmission<IEquineHeadReachTurn> {
    if (cue.kind === "carriage")
      return {
        success: true,
        value: pitchedEquineHeadReach(bars, ...EQUINE_EXPRESSION_CONSTANTS_CARRIAGES[cue.carriage]),
      };
    if (cue.kind === "attend") return { success: true, value: faceEquineHeadReach(bars, target!) };
    return reachEquineHeadReach(
      bars,
      target!,
      cue.gap,
      animal.archetype,
      cue.act === "suckle",
    );
  }

  // Confirm fixed contacts at admission, and check tracked contacts when their
  // endpoint events are read.
  const contact: Map<number, boolean> = new Map();
  for (const cue of held) {
    if (cue.kind !== "reach" || cue.target.kind !== "point") continue;
    const time: number = cue.from + cue.ease;
    const sample: AutoMovieArchetypeRide.ISample<Id, D> = at(time);
    if (sample.articulation?.success === false)
      return { ...sample.articulation, value: null };
    contact.set(time, true);
  }

  function confirmed(time: number): boolean {
    const earlier: boolean | undefined = contact.get(time);
    if (earlier !== undefined) return earlier;
    const admitted: boolean = at(time).articulation?.success !== false;
    contact.set(time, admitted);
    return admitted;
  }

  const marks: AutoMovieArchetypeEquineExpressionCue.IMark[] = cues
    .filter(
      (
        cue: AutoMovieArchetypeEquineExpressionCue.Cue,
      ): cue is AutoMovieArchetypeEquineExpressionCue.IVocalize =>
        cue.kind === "vocalize",
    )
    .map(
      (
        cue: AutoMovieArchetypeEquineExpressionCue.IVocalize,
      ): AutoMovieArchetypeEquineExpressionCue.IMark => ({
        call: cue.call,
        time: cue.at,
        label: `vocal:${cue.call}`,
      }),
    )
    .sort(
      (
        p: AutoMovieArchetypeEquineExpressionCue.IMark,
        q: AutoMovieArchetypeEquineExpressionCue.IMark,
      ): number => p.time - q.time,
    );
  const baseInstants: AutoMovieArchetypeRide.IRideInstant[] = [
    ...ride.instants,
    ...marks.map(
      (mark: AutoMovieArchetypeEquineExpressionCue.IMark): AutoMovieArchetypeRide.IRideInstant => ({
        time: mark.time,
        label: mark.label,
      }),
    ),
    ...cues.flatMap(
      (cue: AutoMovieArchetypeEquineExpressionCue.Cue): AutoMovieArchetypeRide.IRideInstant[] =>
        cue.kind === "twitch"
          ? [{ time: cue.at, label: `twitch:${cue.region}` }]
          : [],
    ),
  ];
  let instants: AutoMovieArchetypeRide.IRideInstant[] | undefined;
  const value: AutoMovieArchetypeEquineExpression.IRide<Id, D> = {
    plan: ride.plan,
    duration: ride.duration,
    get instants(): readonly AutoMovieArchetypeRide.IRideInstant[] {
      if (instants !== undefined) return instants;
      const reaches: AutoMovieArchetypeRide.IRideInstant[] = [];
      for (const cue of held) {
        if (cue.kind !== "reach") continue;
        const on: number = cue.from + cue.ease;
        const off: number = cue.to - cue.ease;
        if (!confirmed(on)) continue;
        reaches.push({ time: on, label: `${cue.act}On` });
        if (confirmed(off)) reaches.push({ time: off, label: `${cue.act}Off` });
      }
      return (instants = [...baseInstants, ...reaches].sort(
        (p: AutoMovieArchetypeRide.IRideInstant, q: AutoMovieArchetypeRide.IRideInstant): number => p.time - q.time,
      ));
    },
    marks,
    at,
    frame: (id: Id, t: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<Id, D> | undefined = posedAt(t);
      if (sample === undefined) return ride.frame(id, t);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return { success: true, value };
}
