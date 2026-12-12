import type { IHumanArmPreparationAbort } from "./IHumanArmPreparationAbort";
import type {
  IAutoMovieMotionError,
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareEncodeHumanArm } from "../arm-placement/prepareEncodeHumanArm";
import { placeHumanArmFamily } from "../arm-targeting/placeHumanArmFamily";
import { prepareHeld as humanArmSeedPrepareHeld } from "../arm-trajectory/clearance/human-arm-seed/prepareHeld";
import type { IContext as IHumanArmTrajectoryModelContext } from "../arm-trajectory/human-arm-trajectory-model/IContext";
import type { IProblem as IHumanArmTrajectoryProblem } from "../arm-trajectory/human-arm-trajectory/IProblem";
import type { IHumanArmTrajectoryContextProblem } from "../arm-trajectory/kinematics/IHumanArmTrajectoryContextProblem";
import {
  prepareHumanArmTrajectoryContext,
} from "../arm-trajectory/prepareHumanArmTrajectoryContext";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAdmittedHumanArmTrajectory } from "../arm-trajectory/solver/IAdmittedHumanArmTrajectory";
import { prepareHumanArmTrajectoryTrajectory } from "../arm-trajectory/solver/prepareHumanArmTrajectoryTrajectory";
import type {
  IHumanArmTrajectoryTiming,
} from "../arm-trajectory/timing/IHumanArmTrajectoryTiming";
import {
  prepareHumanArmTrajectoryTiming,
} from "../arm-trajectory/timing/prepareHumanArmTrajectoryTiming";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { HUMAN_ARM_PLANNED_SPACING } from "./HUMAN_ARM_PLANNED_SPACING";
import type { IHumanArmPlannedChoice } from "./IHumanArmPlannedChoice";
import type { IHumanArmPlannedDecision } from "./IHumanArmPlannedDecision";
import type { IHumanArmPlannedProblemReaders } from "./IHumanArmPlannedProblemReaders";
import type { IHumanArmPlannedReads } from "./IHumanArmPlannedReads";
import type { IHumanArmPlannedReadsArm } from "./IHumanArmPlannedReadsArm";
import type { IHumanArmPlannedRefusal } from "./IHumanArmPlannedRefusal";
import { humanArmPlannedChoicePreferred } from "./humanArmPlannedChoicePreferred";
import { motionHumanArmPlannedChoice } from "./motionHumanArmPlannedChoice";
import { motionHumanArmPlannedProblem } from "./motionHumanArmPlannedProblem";
import { motionHumanArmPlannedReads } from "./motionHumanArmPlannedReads";
import { motionHumanArmPlannedSolve } from "./motionHumanArmPlannedSolve";
import { prepareProjectHumanLimb } from "./prepareProjectHumanLimb";
import { prepareFitHumanLimb } from "./prepareFitHumanLimb";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Arms solved as one trajectory problem over their span
 * (`HumanArmTrajectory`), against the posture so far with every one of them
 * left out: a carry's, and a whole-body law's that writes its arms itself (a
 * gesture).
 *
 * Every goal is read as the plan perceives it (`ICarry.perceived`), so a goal
 * on another person reads them where the performer saw them when the plan
 * starts, never at a later second.
 *
 * The waypoints: the reach and the return spaced by the arc their blend
 * covers (`SPACING` of the farthest probe's travel, between `1 / LEAST` and a
 * frame), the hold at the least spacing (`LEAST` a second, the rate a site at
 * a daily reach's peak speed moves `SPACING` at), and every knot of the span
 * (`ISpan.knots`, an instant that carries a pose constraint) a waypoint of
 * its own; the solve then splits every interval that does not bound its
 * site's path or its probes' clearance (`HumanArmRefine`), down to the frame
 * grid at the finest, so a still hold keeps few waypoints and a stroke as
 * many as its motion needs. On the hold each arm's site is its goal's contact
 * in the world; a site on a segment of another arm of the group rides that
 * arm as it is solved.
 * Parameter body: The body.
 * Parameter span: The span's instants.
 * Parameter carries: The arms.
 * Parameter before: The prefix posture at any second, accepting this same-body
 * plan's synchronous FK/ROM loans through the shared posture signature.
 * Parameter plan: The group's handover: its `warm` read for an earlier plan's
 * solution of these arms, its `last` written with this plan's own when the
 * optimiser ran, or with the path a refusal for time was reached at
 * (`IMirrorTold.state`), which the replan at the slower time starts from.
 * Absent, nothing is read or kept.
 * Parameter inheritedPace: Exact original group pace, supplied only for a trial
 * of one member.
 * Parameter still: Whether only the hold's instant (`span.ready`) is solved as
 * the trajectory's still problem, refusing as the trajectory would there, and no
 * trajectory is laid (`stands`).
 * Parameter decision: A choice decided above this plan for its families.
 * Parameter refusal: Where the group whose solve refused is named; absent, none
 * is named.
 * Returns: Each arm's admitted trajectory or the planning findings.
 */
export function humanArmPlannedPlanned(
  body: IAutoMovieMotionHumanBody,
  span: IAutoMovieMotionHumanArmPlanned.ISpan,
  carries: readonly IAutoMovieMotionHumanArmPlanned.IPlanned[],
  before: IAutoMovieMotionHumanActionPlan["posture"],
  plan?: Pick<
    IAutoMovieMotionHumanArmPlanned.ITogether,
    "warm" | "last" | "stretches" | "tempo" | "ordinal"
  > & IHumanArmPreparationAbort,
  inheritedPace?: (t: number) => number,
  still?: boolean,
  decision?: IHumanArmPlannedDecision,
  refusal?: IHumanArmPlannedRefusal,
): IAutoMovieResult<readonly IAutoMovieMotionHumanArmTrajectory.Played[], IAutoMovieMotionError, null> {
  type Result = ReturnType<typeof humanArmPlannedPlanned>;
  const certificateOnly: boolean = decision?.certificateOnly === true;
  const projection: IAutoMovieMotionHumanPosture.Projection = body.projection;
  const prepared: Parameters<typeof motionHumanArmPlannedReads>[1] = {
    resolve: prepareResolveHumanPosture(body),
    fits: carries.map(({ side }: IAutoMovieMotionHumanArmPlanned.IPlanned): ReturnType<typeof prepareProjectHumanLimb> =>
      prepareProjectHumanLimb(body, side === "left" ? "leftArm" : "rightArm"),
    ),
  };
  const written: IHumanArmPlannedReads = motionHumanArmPlannedReads({
    body,
    span,
    arms: carries.map(
      (carry: IAutoMovieMotionHumanArmPlanned.IPlanned): IHumanArmPlannedReadsArm => ({
        carry,
        place: -1,
      }),
    ),
    before,
    projection,
  }, prepared);
  // The readings and the problem at a choice of the goals' families'
  // values, the law's own goals where none is given.
  function readAt(choice?: readonly (readonly number[])[]): IChosen {
    const choices: readonly (IAutoMovieHumanLimbGoal.Choice | undefined)[] =
      choice === undefined
        ? []
        : members.map(({ place }, a) => {
            const family = armFamilies[a];
            if (family === undefined || !("owner" in family) || place < 0)
              return undefined;
            const values: readonly number[] = choice[place]!;
            return "prepare" in family
              ? { owner: family.owner, values, write: family.prepare(values) }
              : { owner: family.owner, values };
          });
    const reads: IHumanArmPlannedReads =
      choice === undefined
        ? written
        : motionHumanArmPlannedReads(
            {
              body,
              span,
              arms: members.map((member, a) => ({
                ...member,
                ...(choices[a] === undefined ? {} : { choice: choices[a] }),
              })),
              before,
              projection,
              choice: { families, values: choice },
              known: written.read,
            },
            prepared,
          );
    return {
      choices,
      reads,
      readers: motionHumanArmPlannedProblem({
        body,
        span,
        carries,
        at: reads.at,
        aimed: reads.aimed,
        base: reads.base,
        holding: reads.holding,
        travel: reads.travel,
        spacing: HUMAN_ARM_PLANNED_SPACING,
      }),
    };
  }
  // The trajectory an animation system lays (`AutoMovieMotionHumanArmTrajectory`)
  // on a reading, kept when the model's own reading admits it; otherwise
  // the optimiser's seed.
  let trajectoryContext: ReturnType<typeof prepareHumanArmTrajectoryContext> | undefined;
  let checkedFits: readonly ReturnType<typeof prepareFitHumanLimb>[] | undefined;
  function lay(
    chosen: IChosen,
  ): ReturnType<typeof prepareHumanArmTrajectoryTrajectory> {
    // Goal-family trials share the body's geometry and each arm's chart.
    // The trajectory mirror uses the right arm first.
    trajectoryContext ??= prepareHumanArmTrajectoryContext(
      body,
      carries.map(({ side }): AutoMovieHumanSide =>
        carries[0]!.side === "right" ? side : side === "left" ? "right" : "left",
      ),
    );
    return prepareHumanArmTrajectoryTrajectory(
      {
        body,
        span,
        tempo: plan?.tempo,
        arms: carries,
        at: chosen.reads.at,
        aimed: chosen.reads.aimed,
        problem: chosen.readers.problem,
        waypoints: chosen.readers.waypoints,
      },
      inheritedPace,
      checkedFits ??= prepared.fits.map((project: ReturnType<typeof prepareProjectHumanLimb>, index: number): ReturnType<typeof prepareFitHumanLimb> =>
        prepareFitHumanLimb(body, carries[index]!.side === "left" ? "leftArm" : "rightArm", "ordinary", project),
      ),
      trajectoryContext,
      certificateOnly,
    );
  }
  // A still check (`stands`) solves the hold's one instant as the trajectory's
  // own still problem (`HumanArmSeed.held`), on the trajectory's own bases and
  // sites, from each arm's own fit there, and lays no trajectory; it refuses
  // as the trajectory would there.
  const instants: readonly number[] = [span.start, span.ready, span.end];
  // The still problem is read of this body and these carries' sides, which
  // are the sides the context is prepared for, so the prepared setups, bounds
  // and tangle model serve every problem it is given.
  const contextOf:
    | ((
        problem: IHumanArmTrajectoryContextProblem,
        previous?: IHumanArmTrajectoryModelContext,
      ) => IHumanArmTrajectoryModelContext)
    | undefined =
    still === true
      ? prepareHumanArmTrajectoryContext(
          body,
          carries.map(
            (c: IAutoMovieMotionHumanArmPlanned.IPlanned): AutoMovieHumanSide =>
              c.side,
          ),
        )
      : undefined;
  function stands(chosen: IChosen): ReturnType<ReturnType<typeof humanArmSeedPrepareHeld>> {
    const read: IHumanArmTrajectoryProblem = chosen.readers.problem(instants);
    const context: IHumanArmTrajectoryModelContext = contextOf!(read);
    return humanArmSeedPrepareHeld(
      read,
      context,
    )(
      carries.map(
        (
          c: IAutoMovieMotionHumanArmPlanned.IPlanned,
          a: number,
        ): number[][] => {
          const setup: (typeof context.setups)[number] = context.setups[a]!;
          const encode: ReturnType<typeof prepareEncodeHumanArm> =
            prepareEncodeHumanArm(setup);
          return [
            encode(c.rest),
            encode(chosen.reads.fitted(a)(span.ready)),
            encode(c.rest),
          ];
        },
      ),
    );
  }
  // The goals' families at the hold's first instant, by key: the planner,
  // not the law, chooses within them by its own admission, the still check
  // or the laid trajectory (`motionHumanArmPlannedChoice`), and tells each
  // family its choice.
  const families: IAutoMovieHumanLimbGoal.IFamily[] = [];
  const armFamilies: (IAutoMovieHumanLimbGoal.IFamily | undefined)[] = [];
  const members: IHumanArmPlannedReadsArm[] = [];
  for (const [a, carry] of carries.entries()) {
    const family: IAutoMovieHumanLimbGoal.IFamily | undefined = written.aimed(
      a,
    )(span.ready).family;
    // Each arm holds the place of its family among them, where it is chosen.
    let place: number =
      family === undefined ? -1 : placeHumanArmFamily(families, family);
    if (family !== undefined && place < 0) place = families.push(family) - 1;
    armFamilies.push(family);
    members.push({ carry, place });
  }
  let chosen: IChosen;
  let laid: IAdmittedHumanArmTrajectory | undefined;
  // A choice decided above this plan for every one of its families is read,
  // not searched: each family's values there, resolved by its key once.
  const decided: (readonly number[] | undefined)[] =
    decision === undefined
      ? []
      : families.map(
          (
            family: IAutoMovieHumanLimbGoal.IFamily,
          ): readonly number[] | undefined =>
            decision.values[placeHumanArmFamily(decision.families, family)],
        );
  const fixed: readonly (readonly number[])[] | undefined =
    decision !== undefined &&
    families.length > 0 &&
    decided.every(
      (values: readonly number[] | undefined): boolean => values !== undefined,
    )
      ? (decided as readonly (readonly number[])[])
      : undefined;
  const warnings: IAutoMovieMotionError[] = [];
  function trial(choice?: readonly (readonly number[])[]): ITrial {
    const reading: IChosen = readAt(choice);
    try {
      if (still === true) {
        const held: ReturnType<typeof stands> = stands(reading);
        if (held.warnings !== undefined) warnings.push(...held.warnings);
        return held.success
          ? { chosen: reading, laid: undefined }
          : { chosen: reading, laid: undefined, errors: held.errors };
      }
      const observed: ReturnType<typeof lay> = lay(reading);
      if (observed.warnings !== undefined) warnings.push(...observed.warnings);
      return observed.success
        ? { chosen: reading, laid: observed.value }
        : { chosen: reading, laid: undefined, errors: observed.errors };
    } catch (error: unknown) {
      if (!isHumanMotionAbort(error) || error.structural) throw error;
      return {
        chosen: reading,
        laid: undefined,
        errors: error.findings?.map((finding) =>
          toHumanMotionError(finding.refusal, finding.time, finding.point)) ?? [error],
      };
    }
  }
  if (families.length === 0) {
    const taken: ITrial = trial();
    if (taken.errors !== undefined) return withContactWarnings({ success: false, value: null, errors: taken.errors }, { warnings });
    if (still === true) return withContactWarnings({ success: true, value: [] }, { warnings });
    ({ chosen, laid } = taken);
  } else {
    // The trajectory is admitted where it is laid admitted, or where its
    // reading misses no term but its speed past the model's tolerance
    // (`IEvaluation.placement`) and the planner's own retime along its path
    // (TOPP-RA, `prepareHumanArmTrajectoryTiming`) gives it that pace within
    // its span, as the solve retimes such a trajectory in place
    // (`planHumanArmTrajectory`). A speed the span cannot give is the
    // choice's to find elsewhere, not a replan's to stretch.
    function admitted(tried: ITrial): boolean {
      if (still === true) return tried.errors === undefined;
      const laid: IAdmittedHumanArmTrajectory | undefined =
        tried.laid;
      if (laid === undefined) return false;
      if (laid.admitted || certificateOnly) return laid.admitted;
      if (
        (laid.read.evaluation?.placement.value ?? Infinity) >
        HUMAN_ARM_TRAJECTORY_TOLERANCE
      )
        return false;
      const context: (typeof laid.read)["context"] = laid.read.context;
      const timing: IHumanArmTrajectoryTiming =
        prepareHumanArmTrajectoryTiming(context)(laid.read.x);
      return (
        timing.success &&
        timing.timed.times[timing.timed.times.length - 1]! <=
          context.times[context.n - 1]! - context.times[0]!
      );
    }
    // Every family at its preferred values where the plan admits them: the
    // plan's own admission there is its solve, which a laid trajectory only
    // screens for. Where the laid trajectory misses but the solve admits the
    // preferred values, the search would read every other value on lays the
    // solve would have refined, then fall back to the preferred values and
    // solve them; so the solve is tried there first, and the search runs
    // only where it refuses.
    let taken: ITrial;
    if (fixed === undefined) {
      const first: number[][] = humanArmPlannedChoicePreferred(families);
      if (still !== true)
        for (const [place, family] of families.entries())
          if ("choose" in family) family.choose(first[place]!);
      const preferred: ITrial = trial(first);
      const preferredAdmitted: boolean = admitted(preferred);
      if (
        still !== true &&
        !certificateOnly &&
        preferred.errors === undefined &&
        !preferredAdmitted
      ) {
        // A refused attempt leaves the record of the refusing group as it
        // was: the plan's refusal is the final solve's.
        const attempt: Result = solve(preferred.chosen, preferred.laid, undefined, true);
        if (attempt.success) return withContactWarnings(attempt, { warnings });
        if (attempt.warnings !== undefined) warnings.push(...attempt.warnings);
      }
      const choice: IHumanArmPlannedChoice<ITrial> = motionHumanArmPlannedChoice(
        families,
        (values: readonly (readonly number[])[]): ITrial | undefined => {
          const tried: ITrial = trial(values);
          return admitted(tried) ? tried : undefined;
        },
        { admitted: preferredAdmitted ? preferred : undefined },
      );
      for (const [place, family] of families.entries())
        if ("choose" in family) family.choose(choice.values[place]!);
      taken = choice.trial ?? preferred;
    } else {
      for (const [place, family] of families.entries())
        if ("choose" in family) family.choose(fixed[place]!);
      taken = trial(fixed);
    }
    if (taken.errors !== undefined)
      return withContactWarnings({ success: false, value: null, errors: taken.errors }, { warnings });
    // A trial of a choice decided above admits this trajectory by the same
    // admission its own search reads, or refuses it, with no solve.
    if (
      !certificateOnly &&
      fixed !== undefined &&
      decision!.trial &&
      !admitted(taken)
    )
      return withContactWarnings({ success: false, value: null, errors: [toHumanMotionError({
        kind: "reach",
        axis: families
          .map(({ key }: IAutoMovieHumanLimbGoal.IFamily): string => key)
          .join(","),
        value: "decided",
        feasible: { kind: "alternatives", values: [] },
        reason:
          "the trajectory laid at the plan's choice of its goals is not admitted",
        fix: "choose the plan's goals elsewhere in their families",
      })] }, { warnings });
    if (still === true) return withContactWarnings({ success: true, value: [] }, { warnings });
    chosen = taken.chosen;
    laid = taken.laid;
  }
  const result: Result = solve(chosen, laid, refusal);
  if (result.success) decision?.transport?.remember?.(result.value);
  return withContactWarnings(result, { warnings });

  /**
   * The plan solved on a reading and its laid trajectory, naming the group in a
   * record where the solve refuses.
   */
  function solve(
    chosen: IChosen,
    laid: IAdmittedHumanArmTrajectory | undefined,
    record: IHumanArmPlannedRefusal | undefined,
    tentative: boolean = false,
  ): Result {
    const { without, read, aimed, fitted, instants }: IHumanArmPlannedReads =
      chosen.reads;
    const { waypoints, problem }: IHumanArmPlannedProblemReaders =
      chosen.readers;
    const played = motionHumanArmPlannedSolve(
      {
        body,
        span,
        carries,
        plan,
        laid,
        fitted,
        aimed,
        without,
        read,
        instants,
        waypoints,
        problem,
        refusal: (): IHumanArmPlannedRefusal | undefined => record,
        planned: humanArmPlannedPlanned,
      },
      tentative,
      certificateOnly,
    );
    if (!played.success) return played;
    const value = played.value.map((read, a) => {
      const choice = chosen.choices[a];
      return choice === undefined
        ? read
        : Object.assign(
            (t: number): IAutoMovieMotionHumanArmTrajectory.IPlayed => read(t),
            { choice },
          );
    });
    return { ...played, value };
  }
}

/**
 * A plan's readings and problem at one choice of its goals' families.
 */
interface IChosen {
  /** The candidate each arm will retain if this trial is taken. */
  choices: readonly (IAutoMovieHumanLimbGoal.Choice | undefined)[];

  /**
   * The readings.
   */
  reads: IHumanArmPlannedReads;

  /**
   * The problem's readers on them.
   */
  readers: IHumanArmPlannedProblemReaders;
}

/**
 * A choice's readings and the trajectory laid on them, or the refusal laying it
 * gave.
 */
interface ITrial {
  /**
   * The readings.
   */
  chosen: IChosen;

  /**
   * The trajectory, none where none was laid.
   */
  laid: IAdmittedHumanArmTrajectory | undefined;

  /**
   * The refusal laying the trajectory gave, if any.
   */
  errors?: readonly IAutoMovieMotionError[];
}
