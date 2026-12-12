import {
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { captureHumanArmFitInput } from "../arm-targeting/captureHumanArmFitInput";
import { sameHumanArmFitInput } from "../arm-targeting/sameHumanArmFitInput";
import { humanArmTrajectoryGrid } from "../arm-trajectory/humanArmTrajectoryGrid";
import { HUMAN_POSTURE_LIMBS } from "../body-kinematics/HUMAN_POSTURE_LIMBS";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import { prepareRefitHumanPosture } from "../body-kinematics/prepareRefitHumanPosture";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { TrajectoryHumanElbowPathLimb } from "../walk-tempo/TrajectoryHumanElbowPathLimb";
import { prepareTrajectoryHumanElbowPathSeed } from "../walk-tempo/prepareTrajectoryHumanElbowPathSeed";
import { trajectoryHumanElbowPathLaid } from "../walk-tempo/trajectoryHumanElbowPathLaid";
import type { ITrajectoryLimbSwivelKnotsSwivelKnot } from "./ITrajectoryLimbSwivelKnotsSwivelKnot";
import type { ITrajectoryLimbSwivelsPrepare } from "./ITrajectoryLimbSwivelsPrepare";
import { TRAJECTORY_SWIVEL_STRIDES_ACCEPT } from "./TRAJECTORY_SWIVEL_STRIDES_ACCEPT";
import type { TrajectoryLimbSwivelKnotsRates } from "./TrajectoryLimbSwivelKnotsRates";
import type { TrajectoryLimbSwivelsReader } from "./TrajectoryLimbSwivelsReader";
import {
  prepareTrajectoryLimbSwivelKnotsBetween,
} from "./prepareTrajectoryLimbSwivelKnotsBetween";
import {
  prepareTrajectoryLimbSwivelKnotsRates as trajectoryLimbSwivelKnotsRates,
} from "./prepareTrajectoryLimbSwivelKnotsRates";
import { trajectorySwivelStridesAfter } from "./trajectorySwivelStridesAfter";

/*
 * The swivel-and-branch trajectory of a plan's limb goals, read by a display that
 * keeps the goals and places each limb in closed form at the trajectory's swivel
 * (`IAutoMovieSwivelNear.prescribed`, `trajectoryLimbSwivelsSwivels`).
 */

/**
 * The swivel-and-branch trajectory of a plan's limb goals, for a display that
 * keeps the goals and places each limb in closed form at the trajectory's swivel
 * (`IAutoMovieSwivelNear.prescribed`).
 *
 * The trajectory continues each limb's swivel, branch and forearm twist along
 * time, one knot after another (interval continuation: the swivel is the one
 * free coordinate of an arm on its goal, Tolani, Goswami and Badler 2000,
 * section 3.2.4, and its feasible arc moves with the goal). Its knots lie on
 * the frame grid (`HUMAN_ARM_TRAJECTORY_STEP`) and at the plan's
 * instants. The first is placed at the swivels the limbs enter the span with
 * (`IPrepare.entry`), cold without them; every later one is a fit continuing
 * the knot just before it, so each knot is reached from its neighbour by the
 * continued fit's own bounded step and no knot depends on a farther one. The
 * other limbs a knot's resolve fits (a seated leg on its rest) continue the
 * knot before's fits too, so no knot after the first sweeps any limb. Where a
 * continued arm's admitted arc vanishes, its fit refuses (`fitHumanLimb`)
 * rather than jumping, and the arm's change to the elbow path that takes the
 * turn is planned over the stretch between the plan's instants about it
 * (`trajectoryHumanElbowPath`). A second between two knots lies on the minimum-jerk
 * path through the knots (Flash and Hogan 1985: a quintic between each two
 * whose position, velocity and acceleration carry across each knot,
 * `trajectoryLimbSwivelKnotsRates` and `between`). The goals stay the displayed
 * ones; only the branch, swivel and twist come from the trajectory, so no read
 * searches. The knots and the path through them are made in order when the
 * trajectory is made, so a read only evaluates them and the trajectory is the same in
 * any reading order.
 * Parameter props: The posture reader, the limbs, the span and the knotted
 * instants.
 * Returns: Each limb's swivel and branch at a second.
 */
export function trajectoryLimbSwivelsSwivels(
  props: ITrajectoryLimbSwivelsPrepare,
): IAutoMovieResult<TrajectoryLimbSwivelsReader, IAutoMovieMotionError, null> {
  const {
    body,
    posture: goals,
    limbs,
    span,
  }: ITrajectoryLimbSwivelsPrepare = props;
  // A seed continued across `steps` grid frames refines within one step a
  // frame (`IAutoMovieSwivelNear.steps`): the swivel's speed limit, which a
  // fit spanning one frame keeps by default.
  // `prescribed` places the limb at the seed.
  function prepareNear(
    prescribed: boolean,
  ): (
    seeds: Places<IAutoMovieSwivelSeed>,
    steps: number,
  ) => Places<IAutoMovieSwivelNear> {
    const fixed: Pick<IAutoMovieSwivelNear, "tolerance" | "prescribed"> = {
      tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
      ...(prescribed ? { prescribed: true } : {}),
    };
    return (seeds, steps) => {
      const stepped: Pick<IAutoMovieSwivelNear, "steps"> =
        steps === 1 ? {} : { steps };
      return seeds.map(
        (
          seed: IAutoMovieSwivelSeed | undefined,
        ): IAutoMovieSwivelNear | undefined =>
          seed === undefined ? undefined : { ...seed, ...fixed, ...stepped },
      );
    };
  }
  const nearPrescribed: ReturnType<typeof prepareNear> = prepareNear(true);
  const nearRefined: ReturnType<typeof prepareNear> = prepareNear(false);

  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const refit: ReturnType<typeof prepareRefitHumanPosture> =
    prepareRefitHumanPosture(body, { assembled: true });
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const leftSeed: ReturnType<typeof prepareTrajectoryHumanElbowPathSeed> =
    prepareTrajectoryHumanElbowPathSeed(body, "leftArm");
  const rightSeed: ReturnType<typeof prepareTrajectoryHumanElbowPathSeed> =
    prepareTrajectoryHumanElbowPathSeed(body, "rightArm");

  const leftAngles: ReturnType<typeof prepareHumanArmAnglesAngles> =
    prepareHumanArmAnglesAngles("left");
  const rightAngles: ReturnType<typeof prepareHumanArmAnglesAngles> =
    prepareHumanArmAnglesAngles("right");

  // Each traced limb with its place among the posture's limbs and its shown
  // seed, and whether a place is one of the other limbs a knot's resolve may
  // fit.
  const members: readonly IMember[] = limbs.map(
    (limb: AutoMovieHumanLimb): IMember => ({
      limb,
      place: HUMAN_POSTURE_LIMBS.indexOf(limb),
      shown: prepareReadHumanLimbSeed(body, limb),
    }),
  );
  const others: readonly boolean[] = HUMAN_POSTURE_LIMBS.map(
    (_: AutoMovieHumanLimb, place: number): boolean =>
      !members.some((member: IMember): boolean => member.place === place),
  );
  function fit(
    t: number,
    posture: IAutoMovieMotionHumanPosture,
    from: IFit | undefined,
    near: ReturnType<typeof prepareNear>,
    planned: Places<IAutoMovieSwivelSeed> | undefined,
    steps: number,
  ): IFit {
    // A knot continues the knot just before it (its branch, swivel and
    // twist, refined, where they stay legal), the warm start a display
    // holds a limb's branch by, or the knot `steps` frames before it; a
    // limb whose elbow path the trajectory planned here is placed where the
    // plan puts it.
    const goal: Places<IAutoMovieHumanLimbGoal> = listed(posture.limbs);
    const holds: readonly boolean[] = held(goal);
    // A knot whose traced goals all carry their law's own planned swivel
    // (`IAutoMovieHumanLimbGoal.seed`, the sail's tiller arm) reads that
    // swivel: every reader places such a limb at its seed in closed form
    // over any seed it continues (`refitHumanPosture`), so a resolve here
    // would refit the other limbs and place the seeded ones for knots no
    // reader takes. The other limbs' continuation seeds carry on from the
    // knot before.
    const traced: AutoMovieHumanLimb[] = members
      .filter(({ place }: IMember): boolean => holds[place]!)
      .map(({ limb }: IMember): AutoMovieHumanLimb => limb);
    if (
      planned === undefined &&
      traced.length !== 0 &&
      members.every(
        ({ place }: IMember): boolean =>
          goal[place] === undefined || goal[place]!.seed !== undefined,
      )
    ) {
      const seeds: Places<IAutoMovieSwivelSeed> = goal.map(
        (
          one: IAutoMovieHumanLimbGoal | undefined,
          place: number,
        ): IAutoMovieSwivelSeed | undefined =>
          others[place]! ? undefined : one?.seed,
      );
      return {
        time: t,
        seeds: recorded(seeds),
        placed: seeds,
        others: from?.others ?? [],
        held: traced,
        holds,
      };
    }
    const prescribed: Places<IAutoMovieSwivelNear> =
      planned === undefined ? [] : nearPrescribed(planned, 1);
    const refined: Places<IAutoMovieSwivelNear> =
      from === undefined ? [] : near(from.placed, steps);
    const continued: (IAutoMovieSwivelNear | undefined)[] =
      HUMAN_POSTURE_LIMBS.map(
        (_: AutoMovieHumanLimb, place: number) =>
          prescribed[place] ?? refined[place],
      );
    // Every other limb the knot before fitted (a seated leg on its rest, a
    // foot on a rail) continues that fit too, refined from its seed rather
    // than swept afresh at every knot; the trajectory does not give it to the
    // display, whose legs keep their own fits.
    if (from !== undefined)
      for (let place: number = 0; place < others.length; ++place) {
        const seed: IAutoMovieSwivelSeed | undefined = from.others[place];
        if (
          seed !== undefined &&
          continued[place] === undefined &&
          goal[place] !== undefined
        )
          continued[place] = {
            ...seed,
            tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
            ...(steps === 1 ? {} : { steps }),
          };
      }
    // A limb whose goal begins after the knot before (a hand laid on the
    // floor mid-turn, a fist taking its grip), the plan writing it no goal
    // there, has no fit there to continue: its fit starts from the swivel
    // and branch its arm has in the plan's own posture at this second,
    // its joints without the goal, refined from there as a continued knot
    // is, so the trajectory takes the limb on from the arm the plan showed
    // rather than from a cold fit, which may take another solution of the
    // same goal (Tolani, Goswami and Badler 2000, section 3.2.4: the
    // feasible swivel nearest the reference). A limb whose goal the knot
    // before held but whose fit reported no seed there keeps its own fit.
    if (from !== undefined) {
      for (const { place, shown } of members) {
        if (
          continued[place] !== undefined ||
          !holds[place]! ||
          from.holds?.[place] !== false
        )
          continue;
        const seed: IAutoMovieSwivelSeed | null = shown(
          resolve({ ...posture, limbs: {} }).pose,
        );
        // The swivel and the branch only: the forearm's turn the goal's own
        // hand attitude fixes once the elbow is placed, and the shown arm's
        // turn is of a hand not yet on the goal.
        if (seed !== null)
          continued[place] = {
            swivel: seed.swivel,
            branch: seed.branch,
            tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
          };
      }
    }
    // A continued knot's seeds are the resolve's limb fits on the second's
    // assembly (`refitHumanPosture`'s assembled route); a cold one is the
    // plain resolve.
    let solved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded;
    if (
      continued.every(
        (one: IAutoMovieSwivelNear | undefined): boolean => one === undefined,
      )
    )
      solved = resolve(posture);
    else {
      const assembly: IAutoMovieMotionHumanPosture.IAssembled =
        assemble(posture);
      solved = refit(assembly.pose, assembly.limbs, recorded(continued));
    }
    const solves: Places<IAutoMovieSwivelSeed | null> = listed(solved.seeds);
    const seeds: (IAutoMovieSwivelSeed | undefined)[] = [];
    // A held limb whose fit reports no seed here (its fit fell back to the
    // bend planes, the legal reach shell missed) keeps the knot before's
    // seed, the continuation the fallback's other solution must not break;
    // with none before, it is seeded by the swivel and branch its fitted arm
    // shows, read in closed form (`readHumanLimbSeed`). So the trajectory leaves
    // no second a read would fill from another solution, and the next knot
    // continues the arm, never cold.
    for (const { place, shown } of members) {
      const seed: IAutoMovieSwivelSeed | null | undefined =
        solves[place] ??
        (!holds[place]!
          ? undefined
          : (from?.placed[place] ?? shown(solved.pose)));
      if (seed !== undefined && seed !== null) seeds[place] = seed;
    }
    return {
      time: t,
      admission: solved.admission,
      seeds: recorded(seeds),
      placed: seeds,
      others: solves.map(
        (
          seed: IAutoMovieSwivelSeed | null | undefined,
          place: number,
        ): IAutoMovieSwivelSeed | undefined =>
          others[place]! ? (seed ?? undefined) : undefined,
      ),
      held: traced,
      holds,
    };
  }
  // Which limbs, by place, are traced and have a goal.
  function held(goal: Places<IAutoMovieHumanLimbGoal>): readonly boolean[] {
    return others.map(
      (other: boolean, place: number): boolean =>
        !other && goal[place] !== undefined,
    );
  }

  // Put the frame grid between the plan's instants so a rounded frame and
  // its event cannot introduce a near-zero interval in the spline.
  const instants: readonly number[] = props.instants ?? [];
  const times: readonly number[] = humanArmTrajectoryGrid({
    ...span,
    ready: span.start,
    relax: span.start,
    knots: instants.filter(
      (time: number): boolean => time > span.start && time < span.end,
    ),
  });

  // Each knot's index among the caller's prepared samples, or -1 off them. One
  // merge of the two ascending grids lets a knot read its sample by index
  // (ozz-animation `SamplingJob`: a context filled once and read by index).
  const samples: readonly number[] = props.grid?.times ?? [];
  let cursor: number = 0;
  const sampled: readonly number[] = times.map((time: number): number => {
    while (cursor < samples.length && samples[cursor]! < time) ++cursor;
    return samples[cursor] === time ? cursor : -1;
  });
  function postureAt(k: number): IAutoMovieMotionHumanPosture {
    const j: number = sampled[k]!;
    return j < 0 ? goals(times[k]!) : props.grid!.postures[j]!;
  }

  // Whether each knot of the grid is one of the plan's instants.
  const stops: readonly boolean[] = times.map((time: number): boolean =>
    instants.some((instant: number): boolean => instant === time),
  );

  // The first knot places the limbs at the swivels they enter the span
  // with (prescribed: refined only where that placement does not stand),
  // so the trajectory leaves the cut where the display showed the arm; each
  // knot after it continues the one before.
  const entered: IFit | undefined =
    props.entry === undefined
      ? undefined
      : {
          time: span.start,
          seeds: props.entry,
          placed: listed(props.entry),
          others: [],
        };
  // A knot whose posture, goals included, is the knot before's keeps that
  // knot's fit: the base, goals and contacts are fixed, so the hold reuses
  // the prepared pose (`primitives/evaluation.md`, prepared reuse), as
  // `AutoMovieMotionHumanArmChain` keeps an unchanged instant; a refit would
  // only step the held swivel a resolution away and back.
  function readAt(k: number): IRead {
    const posture: IAutoMovieMotionHumanPosture = postureAt(k);
    return { posture, input: captureHumanArmFitInput(posture) };
  }
  function laidAt(
    k: number,
    { posture, input }: IRead,
    before: IFit | undefined,
    from: IFit | undefined,
    near: ReturnType<typeof prepareNear>,
  ): IFit {
    return before !== undefined && sameHumanArmFitInput(input, before.input)
      ? { ...before, time: times[k]!, input }
      : { ...fit(times[k]!, posture, from, near, undefined, 1), input };
  }
  // A knot stands fitted on every grid frame only where the swivels need
  // it: a predictor-corrector continuation with step-size control (Allgower
  // and Georg 1990, "Numerical Continuation Methods", sections 6.1 and
  // 9.2). The knot a stride ahead is fitted continuing the last knot
  // fitted, the same corrector a dense trajectory runs from the knot before, so
  // where a continued fit keeps any seed on a flat stretch (a forearm at its
  // twist limit) the stride holds as the dense trajectory would rather than
  // keeping an extrapolated swivel; the knots strode over are laid on the
  // line between the stride's two fitted knots.
  //
  // The bound and the stride's length are `trajectorySwivelStrides`': each
  // swivel and forearm twist of a laid knot within the engine's stated
  // resolution of a swivel (`AutoMovieEngineRomTolerance`) of the dense
  // trajectory, which a far miss within `TRAJECTORY_SWIVEL_STRIDES_ACCEPT` keeps where
  // the swivel is locally quadratic over the stride. So a stride stands
  // where every arm keeps its branch, lands inside the bracket its fit
  // refines, and misses the line by at most that. The far knot's fit spans
  // the stride's m frames and refines within m steps of the last knot
  // (`IAutoMovieSwivelNear.steps`): the swivel's speed limit of one step a
  // frame, the dense trajectory's own, held as a rate rather than one step a
  // fit, as a slew-rate limiter bounds its output's change by its rate times
  // the time elapsed (Modelica Standard Library 7ac7a113d,
  // `Modelica/Blocks/Nonlinear.mo`, `SlewRateLimiter`; ruckig 4b30fdc,
  // `max_velocity` over each `delta_time`).
  //
  // The stride's length is the step-size controller's
  // (`trajectorySwivelStridesAfter`): after a miss e, the next stride is the
  // last one times `SAFETY` (`ACCEPT` / e)^(1/2), the secant's error being of
  // second order, grown at most `GROWTH` times and not at all right after a
  // refused stride, which shrinks by the same rule.
  // A dense knot is a stride of one whose miss comes free, so the trajectory
  // strides only after its swivels kept the bound. What the miss cannot see
  // is read instead: every knot a stride passes has its posture read, and
  // the stride ends before the first whose held goals differ from the last
  // knot's, so a goal that begins or ends inside it is fitted where it
  // does. A stride never passes one of the plan's instants or the span's
  // end, which stay fitted knots (AutoKnots' knots at the path's event
  // times, others only where the bound needs them: Vitenti et al. 2024).
  //
  // A knot carries the strides laid up to it (`IStrode`), and a buffered
  // stride serves only the knots laid after its own, so a stretch `laid`
  // plans afresh (`planned`) starts them anew.
  // Each arm's swivel and forearm twist at knot j on the line through the
  // last two fitted knots; the last knot's own where only one is fitted or
  // the arm changed branch between them.
  function predicted(
    prior: IFitted | undefined,
    last: IFitted,
    j: number,
  ): Places<IAutoMovieSwivelSeed> {
    const ratio: number =
      prior === undefined
        ? 0
        : (times[j]! - times[last.index]!) /
          (times[last.index]! - times[prior.index]!);
    return last.knot.placed.map(
      (
        seed: IAutoMovieSwivelSeed | undefined,
        place: number,
      ): IAutoMovieSwivelSeed | undefined => {
        if (seed === undefined) return undefined;
        const was: IAutoMovieSwivelSeed | undefined =
          prior?.knot.placed[place];
        return was === undefined || was.branch !== seed.branch
          ? seed
          : {
              ...seed,
              swivel:
                seed.swivel +
                AutoMovieEngineMath.shortestDegrees(seed.swivel - was.swivel) *
                  ratio,
              ...(seed.twist === undefined || was.twist === undefined
                ? {}
                : { twist: seed.twist + (seed.twist - was.twist) * ratio }),
            };
      },
    );
  }
  // Whether a posture holds a goal on exactly the traced limbs a knot
  // holds.
  function holding(posture: IAutoMovieMotionHumanPosture, knot: IFit): boolean {
    return held(listed(posture.limbs)).every(
      (holds: boolean, place: number): boolean =>
        holds === (knot.holds?.[place] ?? false),
    );
  }
  // The stride laid from a knot on; where none stands, whether one was refused.
  function strode(k: number, now: IRead, before: IStrode): IStrode | boolean {
    const last: IFitted | undefined = before.fitted.at(-1);
    if (
      last === undefined ||
      last.index !== k - 1 ||
      last.knot !== before.knot
    )
      return before.refused;
    // A held posture is the dense trajectory's copy, no fit to save.
    if (sameHumanArmFitInput(now.input, last.knot.input)) return before.refused;
    const prior: IFitted | undefined = before.fitted.at(-2);
    let limit: number = k;
    while (limit < times.length - 1 && !stops[limit]!) ++limit;
    let m: number = Math.min(before.stride, limit - last.index);
    const reads: IRead[] = [];
    for (let i: number = k; i <= last.index + m; ++i) {
      const read: IRead = i === k ? now : readAt(i);
      if (!holding(read.posture, last.knot)) {
        m = i - 1 - last.index;
        break;
      }
      reads.push(read);
    }
    let refused: boolean = before.refused;
    while (m >= 2) {
      const j: number = last.index + m;
      const expected: Places<IAutoMovieSwivelSeed> = predicted(prior, last, j);
      const { posture, input }: IRead = reads[j - k]!;
      const trial: IFit | undefined = tried(j, posture, last.knot, m);
      const miss: number =
        trial === undefined ? Infinity : missed(expected, trial, last.knot, m);
      if (trial !== undefined && miss <= TRAJECTORY_SWIVEL_STRIDES_ACCEPT) {
        const far: IFit = { ...trial, input };
        const gap: number = times[j]! - times[last.index]!;
        const knots: readonly IFit[] = Array.from(
          { length: j - k + 1 },
          (_: unknown, place: number): IFit =>
            k + place === j
              ? far
              : along(
                  last.knot,
                  far,
                  (times[k + place]! - times[last.index]!) / gap,
                  times[k + place]!,
                ),
        );
        return {
          knot: knots[0]!,
          fitted: [last, { index: j, knot: far }],
          ahead: { knots, start: k, last: j },
          stride: trajectorySwivelStridesAfter(m, miss, refused),
          refused: false,
        };
      }
      refused = true;
      m = trajectorySwivelStridesAfter(m, miss, true);
    }
    return refused;
  }
  // A knot tried a stride ahead; none where its fit refuses.
  function tried(
    j: number,
    posture: IAutoMovieMotionHumanPosture,
    from: IFit,
    steps: number,
  ): IFit | undefined {
    const trial: IFit = fit(times[j]!, posture, from, nearRefined, undefined, steps);
    return trial.admission?.success === false ? undefined : trial;
  }
  // Every knot is fitted here, in order, and the minimum-jerk path through
  // them (`trajectoryLimbSwivelKnotsRates`, Flash and Hogan 1985) is prepared
  // over all of them: the trajectory returned only evaluates them.
  // Where a continued arm's admitted arc vanishes while another elbow path
  // takes the hand's turn, its change of path is planned and the stretch's
  // knots place the arm where the plan puts it, the other limbs continued
  // (`trajectoryHumanElbowPathLaid`).
  const laid: ReturnType<typeof trajectoryHumanElbowPathLaid<IStrode>> = trajectoryHumanElbowPathLaid<IStrode>({
    body,
    times,
    instants,
    posture: goals,
    admission: ({ knot }: IStrode): IFit["admission"] => knot.admission,
    first: (): IStrode => {
      const knot: IFit = laidAt(
        0,
        readAt(0),
        undefined,
        entered,
        nearPrescribed,
      );
      return {
        knot,
        fitted: [{ index: 0, knot }],
        ahead: undefined,
        stride: 1,
        refused: false,
      };
    },
    next: (k: number, before: IStrode): IStrode => {
      // A knot of the stride laid after the knot before.
      if (before.ahead !== undefined) {
        const { knots, start, last }: IAhead = before.ahead;
        return {
          ...before,
          knot: knots[k - start]!,
          ahead: k === last ? undefined : before.ahead,
        };
      }
      const now: IRead = readAt(k);
      const stride: IStrode | boolean =
        before.stride >= 2 ? strode(k, now, before) : before.refused;
      if (typeof stride !== "boolean") return stride;
      const knot: IFit = laidAt(
        k,
        now,
        before.knot,
        before.knot,
        nearRefined,
      );
      // A dense knot is a stride of one: its miss of the line through
      // the two knots fitted before it sets the next stride.
      const last: IFitted | undefined = before.fitted.at(-1);
      const miss: number =
        last === undefined ||
        last.index !== k - 1 ||
        last.knot !== before.knot
          ? Infinity
          : missed(
              predicted(before.fitted.at(-2), last, k),
              knot,
              last.knot,
              1,
            );
      return {
        knot,
        fitted: [...before.fitted.slice(-1), { index: k, knot }],
        ahead: undefined,
        stride: trajectorySwivelStridesAfter(1, miss, stride),
        refused: false,
      };
    },
    arm: (
      { knot }: IStrode,
      k: number,
      limb: TrajectoryHumanElbowPathLimb,
    ): IAutoMovieMotionHumanArmAngles.IAngles =>
      (limb === "leftArm" ? leftAngles : rightAngles)(
        resolve(postureAt(k), {
          near: recorded(nearPrescribed(knot.placed, 1)),
        }).pose,
      ),
    seed: (
      { knot }: IStrode,
      limb: TrajectoryHumanElbowPathLimb,
    ): IAutoMovieSwivelSeed | undefined =>
      limb === "leftArm" ? knot.placed[0] : knot.placed[1],
    planned: (
      k: number,
      before: IStrode,
      limb: TrajectoryHumanElbowPathLimb,
      arm: IAutoMovieMotionHumanArmTrajectory.IPlayed,
    ): IStrode => {
      const posture: IAutoMovieMotionHumanPosture = postureAt(k);
      const seed: IAutoMovieSwivelSeed | null = (
        limb === "leftArm" ? leftSeed : rightSeed
      )(posture, arm);
      // A planned stretch is no continuation to stride from.
      return {
        knot: fit(
          times[k]!,
          posture,
          before.knot,
          nearRefined,
          seed === null
            ? undefined
            : limb === "leftArm"
              ? [seed]
              : [undefined, seed],
          1,
        ),
        fitted: [],
        ahead: undefined,
        stride: 1,
        refused: false,
      };
    },
  });
  if (!laid.success) return { ...laid, value: null };
  const knots: readonly IFit[] = laid.value.map(({ knot }: IStrode): IFit => knot);
  const rates: readonly TrajectoryLimbSwivelKnotsRates[] =
    trajectoryLimbSwivelKnotsRates(knots, limbs);
  const segmentAt: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareSegment(
      times.length,
      (index: number): number => times[index]!,
      "next",
    );
  if (times.length === 1) {
    const { seeds }: IFit = knots[0]!;
    return { ...laid, value: (): ReturnType<TrajectoryLimbSwivelsReader> => seeds };
  }
  const between: readonly ReturnType<
    typeof prepareTrajectoryLimbSwivelKnotsBetween
  >[] = knots
    .slice(0, -1)
    .map(
      (
        knot: IFit,
        k: number,
      ): ReturnType<typeof prepareTrajectoryLimbSwivelKnotsBetween> =>
        prepareTrajectoryLimbSwivelKnotsBetween(
          knot,
          knots[k + 1]!,
          rates[k]!,
          rates[k + 1]!,
        ),
    );
  function read(t: number): ReturnType<TrajectoryLimbSwivelsReader> {
    const inside: number = Math.min(Math.max(t, span.start), span.end);
    return between[segmentAt(inside)]!(inside);
  }
  return { ...laid, value: read };
}

/**
 * A fitted knot of a swivel trajectory and its index on the trajectory's grid.
 */
interface IFitted {
  index: number;
  knot: IFit;
}

/**
 * A traced limb with its place among the posture's limbs and the reader of its
 * seed as the display shows it.
 */
interface IMember {
  limb: AutoMovieHumanLimb;
  place: number;
  shown: ReturnType<typeof prepareReadHumanLimbSeed>;
}

/**
 * A value for each limb of a posture, in the order of `HUMAN_POSTURE_LIMBS`;
 * undefined for a limb that has none.
 */
type Places<T> = readonly (T | undefined)[];

/**
 * A fitted knot with its seeds by the limbs' places.
 */
interface IFit extends ITrajectoryLimbSwivelKnotsSwivelKnot {
  admission?: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["admission"];
  /**
   * The prepared posture data, present only where the original fit stands.
   */
  input?: ReturnType<typeof captureHumanArmFitInput> | undefined;

  /**
   * Each traced limb's seed.
   */
  placed: Places<IAutoMovieSwivelSeed>;

  /**
   * Every other limb's seed the knot's resolve reported.
   */
  others: Places<IAutoMovieSwivelSeed>;

  /**
   * By the limbs' places, which of the traced limbs the plan writes a goal for
   * at its second; unknown for the entered knot.
   */
  holds?: readonly boolean[];
}

/**
 * The knots of a stride laid ahead of its first knot.
 */
interface IAhead {
  /**
   * The stride's knots, from its first to its fitted one.
   */
  knots: readonly IFit[];

  /**
   * The grid index of the first of `knots`.
   */
  start: number;

  /**
   * The grid index of the last of `knots`.
   */
  last: number;
}

/**
 * A knot laid, with the strides laid up to it, from which the next is laid.
 */
interface IStrode {
  /**
   * The knot.
   */
  knot: IFit;

  /**
   * The last two knots fitted up to it.
   */
  fitted: readonly IFitted[];

  /**
   * The stride the knot is of, while knots of it lie after the knot.
   */
  ahead: IAhead | undefined;

  /**
   * The next stride, grid frames.
   */
  stride: number;

  /**
   * Whether a stride was refused just before.
   */
  refused: boolean;
}

/**
 * A posture and its captured input data at a knot.
 */
interface IRead {
  posture: IAutoMovieMotionHumanPosture;
  input: ReturnType<typeof captureHumanArmFitInput>;
}

/**
 * A record of the limbs by their places.
 */
function listed<T>(
  record: Readonly<Partial<Record<AutoMovieHumanLimb, T>>>,
): Places<T> {
  return [record.leftArm, record.rightArm, record.leftLeg, record.rightLeg];
}

/**
 * The limbs' values by their places as a record.
 */
function recorded<T>(
  list: Places<T>,
): Partial<Record<AutoMovieHumanLimb, T>> {
  const [leftArm, rightArm, leftLeg, rightLeg] = list;
  return {
    ...(leftArm === undefined ? {} : { leftArm }),
    ...(rightArm === undefined ? {} : { rightArm }),
    ...(leftLeg === undefined ? {} : { leftLeg }),
    ...(rightLeg === undefined ? {} : { rightLeg }),
  };
}

/**
 * How far a tried knot's swivels and forearm twists lie from their prediction,
 * degrees: the largest of its arms'; infinite where an arm's goal begins or
 * ends, an arm changes branch or gains or loses its twist, or a swivel lands
 * near the edge of the bracket its fit, continued from the last knot across
 * `steps` grid frames, refines within (`AutoMovieEngineHingedArmSwivel.reach`),
 * where the optimum may lie further off.
 */
function missed(
  predicted: Places<IAutoMovieSwivelSeed>,
  knot: IFit,
  last: IFit,
  steps: number,
): number {
  if (
    last.holds!.some(
      (held: boolean, place: number): boolean => held !== knot.holds![place],
    )
  )
    return Infinity;
  let worst: number = 0;
  for (let place: number = 0; place < HUMAN_POSTURE_LIMBS.length; ++place) {
    const seed: IAutoMovieSwivelSeed | undefined = knot.placed[place];
    const expected: IAutoMovieSwivelSeed | undefined = predicted[place];
    if (seed === undefined && expected === undefined) continue;
    if (
      seed === undefined ||
      expected === undefined ||
      expected.branch !== seed.branch
    )
      return Infinity;
    if ((seed.twist === undefined) !== (expected.twist === undefined))
      return Infinity;
    const from: IAutoMovieSwivelSeed | undefined = last.placed[place];
    if (
      from === undefined ||
      Math.abs(AutoMovieEngineMath.shortestDegrees(seed.swivel - from.swivel)) >=
        AutoMovieEngineHingedArmSwivel.reach({ steps }) -
          2 * AutoMovieEngineHingedArmSwivel.RESOLUTION
    )
      return Infinity;
    worst = Math.max(
      worst,
      Math.abs(
        AutoMovieEngineMath.shortestDegrees(seed.swivel - expected.swivel),
      ),
      seed.twist === undefined ? 0 : Math.abs(seed.twist - expected.twist!),
    );
  }
  return worst;
}

/**
 * The knot a ratio of the way from one fitted knot to the next, at its own
 * second: each arm's swivel and forearm twist on the line between the two on
 * one branch, both of which the trajectory's path interpolates
 * (`trajectoryLimbSwivelKnotsRates`); every other record the first knot's.
 */
function along(from: IFit, to: IFit, ratio: number, t: number): IFit {
  const placed: Places<IAutoMovieSwivelSeed> = from.placed.map(
    (
      seed: IAutoMovieSwivelSeed | undefined,
      place: number,
    ): IAutoMovieSwivelSeed | undefined => {
      if (seed === undefined) return undefined;
      const next: IAutoMovieSwivelSeed | undefined = to.placed[place];
      return next === undefined || next.branch !== seed.branch
        ? seed
        : {
            ...seed,
            swivel:
              seed.swivel +
              AutoMovieEngineMath.shortestDegrees(next.swivel - seed.swivel) *
                ratio,
            ...(seed.twist === undefined || next.twist === undefined
              ? {}
              : { twist: seed.twist + (next.twist - seed.twist) * ratio }),
          };
    },
  );
  return {
    ...from,
    input: undefined,
    time: t,
    seeds: recorded(placed),
    placed,
  };
}
