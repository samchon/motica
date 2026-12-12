import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedMotion } from "../../animals/AutoMovieArchetypeQuadrupedMotion";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { carriesEquineFlightClock } from "../equine-flight/carriesEquineFlightClock";
import { prepareSwingEquineFlightClock } from "../equine-flight/prepareSwingEquineFlightClock";
import { prepareSwingQuadrupedMotionArchetype } from "../quadruped-anatomy/prepareSwingQuadrupedMotionArchetype";
import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import type { IQuadrupedHoofTrackStance } from "./IQuadrupedHoofTrackStance";
import type { IQuadrupedSwingGoalLimb } from "./IQuadrupedSwingGoalLimb";
import type { IQuadrupedSwingGoalStance } from "./IQuadrupedSwingGoalStance";
import type { IQuadrupedSwingGoalSwing } from "./IQuadrupedSwingGoalSwing";
import type { IQuadrupedSwingGoalTrack } from "./IQuadrupedSwingGoalTrack";
import type { QuadrupedHoofTrackAim } from "./QuadrupedHoofTrackAim";
import type { QuadrupedHoofTrackAnchor } from "./QuadrupedHoofTrackAnchor";
import type { QuadrupedHoofTrackTarget } from "./QuadrupedHoofTrackTarget";
import { elevationQuadrupedHoofTrack } from "./elevationQuadrupedHoofTrack";
import { ofQuadrupedGaitArchetype } from "./ofQuadrupedGaitArchetype";
import { prepareAnchorQuadrupedHoofTrack } from "./prepareAnchorQuadrupedHoofTrack";
import { prepareTargetQuadrupedHoofTrack } from "./prepareTargetQuadrupedHoofTrack";
import { rangeQuadrupedGaitArchetype } from "./rangeQuadrupedGaitArchetype";
import { weightQuadrupedSwingChord } from "./weightQuadrupedSwingChord";

/** Prepare the hoof goal reader over stance, flight and obstacle crossings. */
export function prepareQuadrupedSwingGoal(
  track: IQuadrupedSwingGoalTrack,
  input: IQuadrupedSwingGoalLimb,
): (
  state: AutoMovieArchetypeTrajectory.IState,
  phase: number,
  seconds: number,
  notice: (finding: IAutoMovieArchetypeError) => void,
) => IQuadrupedRidePoseGoal | null {
  const { limb, rest, clear, crossings, goal, tuck }: IQuadrupedSwingGoalLimb = input;
  const { species, strides, departure, worldAnchors, flight }: IQuadrupedSwingGoalTrack = track;
  const footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined =
    track.trial ? undefined : track.ground;
  const baseLift: number = track.ground?.swingLift ?? 0;
  const fore: boolean = limb.endsWith("Fore");
  const end: keyof AutoMovieArchetypeQuadrupedGait.IGait["lift"] =
    fore ? "fore" : "hind";
  const under: number = rest[0]!.z + rest[4]!.z - rest[3]!.z;
  const first: number = strides.latest(limb, 0);
  const last: number = strides.latest(limb, strides.total);
  const stances: IQuadrupedSwingGoalStance[] = [];
  let phase: number = strides.landing(limb, first);
  let current: IQuadrupedHoofTrackStance =
    track.stance(phase, strides.strideOf(first), fore);
  const standing: AutoMovieArchetypeTrajectory.IState | undefined =
    departure !== undefined && phase <= 0 ? departure : undefined;
  let anchor: QuadrupedHoofTrackAnchor = prepareAnchorQuadrupedHoofTrack(
    rest[4]!,
    standing === undefined
      ? current
      : { ...current, landed: standing, travel: 0 },
    under,
    worldAnchors,
    footing,
    clear,
  );

  for (let index: number = first; index <= last; index++) {
    const coming: number = strides.landing(limb, index + 1);
    const liftOff: number =
      standing !== undefined && index === first
        ? Math.max(-phase, current.duty)
        : current.duty;
    const spansSwing: boolean =
      liftOff < coming - phase && strides.total - phase >= liftOff;
    const next: IQuadrupedHoofTrackStance | undefined =
      spansSwing || index < last
        ? track.stance(coming, strides.strideOf(index + 1), fore)
        : undefined;
    const arrival: QuadrupedHoofTrackAnchor | undefined =
      next === undefined
        ? undefined
        : prepareAnchorQuadrupedHoofTrack(
            rest[4]!,
            next,
            under,
            worldAnchors,
            footing,
            clear,
          );
    stances.push({
      phase,
      liftOff,
      planted: prepareTargetQuadrupedHoofTrack(anchor, undefined, footing),
      swing:
        spansSwing && next !== undefined && arrival !== undefined
          ? prepareSwing(
              current,
              phase,
              coming,
              liftOff,
              index,
              anchor,
              next,
              arrival,
            )
          : undefined,
    });
    if (next !== undefined && arrival !== undefined) {
      phase = coming;
      current = next;
      anchor = arrival;
    }
  }
  const after: (phase: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      stances.length,
      (index: number): number => stances[index]!.phase,
    );
  const swingAt: (share: number) => AutoMovieArchetypeQuadrupedMotion.ISwingResult =
    prepareSwingQuadrupedMotionArchetype();

  return at;

  function at(
    state: AutoMovieArchetypeTrajectory.IState,
    phase: number,
    seconds: number,
    notice: (finding: IAutoMovieArchetypeError) => void,
  ): IQuadrupedRidePoseGoal | null {
    const stance: IQuadrupedSwingGoalStance = stances[after(phase) - 1]!;
    const local: number = phase - stance.phase;
    const placement: IAutoMovieTransform = state.placement;
    const swing: IQuadrupedSwingGoalSwing | undefined = stance.swing;
    if (swing === undefined || local < stance.liftOff) {
      const prepared: QuadrupedHoofTrackTarget | null = targetOf(stance.planted);
      if (prepared === null) return null;
      return placed({
        ...prepared(state, 0),
        lift: 0,
        fold: 0,
        load: 1,
      });
    }
    const prepared: QuadrupedHoofTrackTarget | null = targetOf(swing.target);
    if (prepared === null) return null;
    const { along, rise }: AutoMovieArchetypeQuadrupedMotion.ISwingResult =
      swingAt((local - stance.liftOff) / swing.span);
    const going: number = Math.min(1, state.speed / swing.speed);
    const share: number = swing.carried ? 0 : weightQuadrupedSwingChord(along);
    const target: QuadrupedHoofTrackAim = prepared(state, along, share);
    const obstacleLift: number = typeof swing.obstacleLift === "number"
      ? swing.obstacleLift
      : swing.obstacleLift();
    const demand: IQuadrupedRidePoseGoal = {
      ...target,
      lift: Math.max(going * swing.height + swing.baseLift, obstacleLift) * rise,
      fold: going * swing.fold * rise,
      load: swing.carried ? 0 : 1 - going * share,
    };
    return swing.carried
      ? tuck(
          demand,
          track.tuckWeight(
            seconds,
            swing.off,
            track.takeoff,
            track.landing,
            swing.on,
            fore,
          ),
        )
      : placed(demand);

    function placed(requested: IQuadrupedRidePoseGoal): IQuadrupedRidePoseGoal {
      const result = goal(seconds, requested, placement);
      for (const warning of result.warnings ?? []) notice(warning);
      if (!result.success) for (const error of result.errors) notice(error);
      return result.value;
    }

    function targetOf(
      result: AutoMovieArchetype.IAdmission<QuadrupedHoofTrackTarget>,
    ): QuadrupedHoofTrackTarget | null {
      for (const warning of result.warnings ?? []) notice(warning);
      if (!result.success) for (const error of result.errors) notice(error);
      return result.value;
    }
  }

  function prepareSwing(
    support: IQuadrupedHoofTrackStance,
    landed: number,
    coming: number,
    liftOff: number,
    index: number,
    from: QuadrupedHoofTrackAnchor,
    next: IQuadrupedHoofTrackStance,
    to: QuadrupedHoofTrackAnchor,
  ): IQuadrupedSwingGoalSwing {
    const stride: AutoMovieArchetypeQuadrupedGait.Gait = strides.strideOf(
      index,
    ).gait;
    const gait: AutoMovieArchetypeQuadrupedGait.IGait =
      ofQuadrupedGaitArchetype(species, stride);
    const height: number =
      gait.elevation === undefined
        ? gait.lift[end] * track.withers
        : elevationQuadrupedHoofTrack(rest, gait.elevation, fore);
    const carried: boolean = carriesEquineFlightClock(
      flight,
      landed + support.duty,
      coming,
    );
    const off: number = support.release;
    const on: number = next.touchdown;
    const aim: AutoMovieArchetype.IAdmission<QuadrupedHoofTrackTarget> =
      prepareTargetQuadrupedHoofTrack(from, to, footing);
    let target: AutoMovieArchetype.IAdmission<QuadrupedHoofTrackTarget> = aim;
    if (carried && aim.success) {
      const read: QuadrupedHoofTrackTarget = aim.value;
      const prepareCarried = (): QuadrupedHoofTrackTarget =>
        prepareSwingEquineFlightClock(read, track.shown(off), track.shown(on));
      target = {
        ...aim,
        value: track.liveLean
          ? (state: AutoMovieArchetypeTrajectory.IState, amount: number): QuadrupedHoofTrackAim =>
              prepareCarried()(state, amount)
          : prepareCarried(),
      };
    }
    const clearance: (() => number) | undefined =
      !carried && aim.success ? crossings?.(aim.value, off, on) : undefined;
    const obstacleLift: IQuadrupedSwingGoalSwing["obstacleLift"] =
      clearance === undefined ? 0 : track.liveLean ? clearance : clearance();
    return {
      span: coming - landed - liftOff,
      target,
      obstacleLift,
      baseLift,
      height,
      fold: gait.fold[end],
      speed: rangeQuadrupedGaitArchetype(species, stride, track.withers).minimum,
      carried,
      off,
      on,
    };
  }
}
