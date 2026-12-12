import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineMath,
  type AutoMovieEngineMotionKeyCurve,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_PATH_FINEST } from "../action-preparation/HUMAN_PATH_FINEST";
import { worldHumanLimbGoal } from "../action-preparation/worldHumanLimbGoal";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { prepareHumanHandTraceElbow } from "../hand-kinematics/prepareHumanHandTraceElbow";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { radiansHumanCurve } from "../prepared-tracks/radiansHumanCurve";
import type { IHandTraceTrack } from "./prepare-human-hand-trace-track/IHandTraceTrack";
import type { ITraceKey } from "./prepare-human-hand-trace-track/ITraceKey";
import type { ITraceInsert } from "./prepare-human-hand-trace-track/ITraceInsert";
import type { ITraceMiss } from "./prepare-human-hand-trace-track/ITraceMiss";
import type { ITraceProbe } from "./prepare-human-hand-trace-track/ITraceProbe";
import type { ITraceSpan } from "./prepare-human-hand-trace-track/ITraceSpan";
import type { ITraceWristReading } from "./prepare-human-hand-trace-track/ITraceWristReading";
import type { ITraceWrist } from "./prepare-human-hand-trace-track/ITraceWrist";
import { TRACE_CONTACT_FINEST } from "./prepare-human-hand-trace-track/TRACE_CONTACT_FINEST";
import { TRACE_PROBE_SHARES } from "./prepare-human-hand-trace-track/TRACE_PROBE_SHARES";
import { spanCoefficients } from "./prepare-human-hand-trace-track/spanCoefficients";
import { traceElbowRefusal } from "./prepare-human-hand-trace-track/traceElbowRefusal";
import { traceRefusal } from "./prepare-human-hand-trace-track/traceRefusal";
import { traceTrack } from "./prepare-human-hand-trace-track/traceTrack";
import { traceWristAim } from "./prepare-human-hand-trace-track/traceWristAim";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { ITraceDisplay } from "./prepare-human-hand-trace-track/ITraceDisplay";

/**
 * Fit and admit a displayed hand point on its timed course.
 *
 * Before the prepared-track conversion, Trace `ba7c116fc^` let the wrist
 * yield to the hand-local contact. Re-aim that contact here before playback.
 * As in Godot 7c97c297793ce, `scene/3d/two_bone_ik_3d.cpp`'s
 * `_process_joints`, the chain closes on the point and pole. Every channel
 * uses the same action clock and shared stop/pass curves (Godot
 * `Animation::makima_tangent` at that revision).
 */
export function prepareHumanHandTraceTrack(
  context: IAutoMovieMotionHumanActionContext,
  props: IHandTraceTrack,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const { side, held, input, stops, touch }: IHandTraceTrack = props;
  const anchors: readonly number[] = props.beats ?? stops;
  const start: number = stops[0]!;
  const end: number = stops[stops.length - 1]!;
  const limb: AutoMovieHumanLimb = `${side}Arm`;
  const elbow: `${typeof side}LowerArm` = `${side}LowerArm`;
  const placeWrist: ReturnType<typeof preparePlacePreparedBone> =
    preparePlacePreparedBone(body, `${side}Hand`);
  const stopped: ReadonlySet<number> = new Set(stops);
  const command: string = "AutoMovieMotionHumanTrace.along";
  const continueFit: ReturnType<typeof prepareFitHumanLimb> =
    prepareFitHumanLimb(body, limb, "continuous");
  const fit: ReturnType<typeof prepareFitHumanLimb> =
    prepareFitHumanLimb(body, limb);
  const elbowAt: ReturnType<typeof prepareHumanHandTraceElbow> | undefined = props.elbow === undefined
    ? undefined
    : prepareHumanHandTraceElbow(context, side, props.surface, props.elbow);
  const stationary: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const warnings: IAutoMovieMotionError[] = [];
  const probes: Map<number, ITraceProbe> = new Map();
  const poses: Map<number, IAutoMoviePose> = new Map();
  function probe(time: number): IAutoMovieResult<ITraceProbe, IAutoMovieMotionError, null> {
    const known: ITraceProbe | undefined = probes.get(time);
    if (known !== undefined) return { success: true, value: known };
    const placed: ReturnType<IHandTraceTrack["observe"]> = props.observe(time);
    if (!placed.success) return placed;
    if (placed.warnings !== undefined) warnings.push(...placed.warnings);
    const { transform, posture }: typeof placed.value = placed.value;
    const rule: ReturnType<NonNullable<typeof elbowAt>> | undefined = elbowAt?.(posture, time);
    if (rule?.success === false) return rule;
    if (rule?.warnings !== undefined) warnings.push(...rule.warnings);
    const read: ITraceProbe = {
      point: props.point(time),
      posture,
      ...(rule === undefined ? {} : { elbow: rule.value }),
      sample: {
        transform,
        velocity: stationary,
        angularVelocity: stationary,
        acceleration: stationary,
      },
      local: AutoMovieEngineRigidTransform.prepareLocalPoint(transform),
    };
    probes.set(time, read);
    return { success: true, value: read };
  }
  function pose(time: number): IAutoMoviePose {
    const known: IAutoMoviePose | undefined = poses.get(time);
    if (known !== undefined) return known;
    const read: IAutoMoviePose = props.pose(time, probes.get(time)!.posture);
    poses.set(time, read);
    return read;
  }
  type ElbowAt = NonNullable<ITraceProbe["elbow"]>;

  function prepareLay(
    track: IAutoMovieMotionHumanPreparedLimb,
  ): (time: number, probe: ITraceProbe) => IAutoMovieMotionHumanPosture {
    const lay: ReturnType<typeof prepareLayPreparedLimb> =
      prepareLayPreparedLimb(body, { ...track, source: 0 });
    return (time: number, { posture, sample }: ITraceProbe): IAutoMovieMotionHumanPosture =>
      lay(time, [sample], posture);
  }
  function naturalSurface(laid: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
    // The opening pose supplies this point from its wrist and posed digits.
    return AutoMovieEngineRigidTransform.preparePoint(placeWrist(laid))(
      held.offset,
    );
  }

  function worldPoint(time: number): IAutoMovieVector3 {
    const { point, sample }: ITraceProbe = probes.get(time)!;
    return AutoMovieEngineRigidTransform.preparePoint(sample.transform)(point);
  }

  function tryTurn(
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
    const lever: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      held.offset,
    );
    // The hold probes one fit key at a time. Its mutable data is local to
    // this candidate and never appears in the returned track.
    const position: number[] = [0, 0, 0];
    const swivel: number[] = [0];
    const twist: number[] = [0];
    const base: IAutoMovieMotionHumanPreparedLimb = {
      type: "limb",
      start,
      end,
      limb,
      input,
      position: { width: 3, degree: 0, times: [start], coefficients: position },
      rotation: {
        width: 4,
        degree: 0,
        times: [start],
        coefficients: [0, 0, 0],
        origins: [rotation.x, rotation.y, rotation.z, rotation.w],
      },
      swivel: { width: 1, degree: 0, times: [start], coefficients: swivel },
      twist: { width: 1, degree: 0, times: [start], coefficients: twist },
    };
    const atWrist: ReturnType<typeof prepareLay> = prepareLay(base);
    function key(
      time: number,
      turn: number,
      pronation: number,
      previousWrist?: IAutoMovieVector3,
      branch?: number,
      preceding?: ITraceKey,
    ): IAutoMovieResult<ITraceKey, IAutoMovieMotionError, null> {
      const located: ReturnType<typeof probe> = probe(time);
      if (!located.success) return located;
      const admitted: ITraceProbe = located.value;
      const { point, sample, local, elbow: rule }: ITraceProbe = admitted;
      const type: ITraceKey["type"] = stopped.has(time) ? "stop" : "pass";
      const center: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        point,
        lever,
      );
      const world: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> | undefined = rule === undefined
        ? undefined
        : AutoMovieEngineRigidTransform.prepareCompose(sample.transform);
      swivel[0] = turn;
      twist[0] = pronation;
      function aim(goal: IAutoMovieVector3): IAutoMovieResult<ITraceWristReading, IAutoMovieMotionError, null> {
        position[0] = goal.x;
        position[1] = goal.y;
        position[2] = goal.z;
        if (rule === undefined)
          return { success: true, value: local(naturalSurface(lay())) };
        const fitted: ReturnType<ElbowAt["fit"]> = rule.fit(pose(time), world!({ position: goal, rotation }), branch, lay);
        if (!fitted.success) return fitted;
        return { ...fitted, value: { ...local(fitted.value.shown.point), trial: fitted.value } };

        function lay(seed?: IAutoMovieSwivelSeed): IAutoMovieMotionHumanPosture {
          if (seed !== undefined) {
            swivel[0] = (seed.swivel * Math.PI) / 180;
            twist[0] = ((seed.twist ?? 0) * Math.PI) / 180;
          }
          return atWrist(time, admitted);
        }
      }
      let aimed: ReturnType<typeof traceWristAim> = traceWristAim(previousWrist ?? center, point, touch / 8, aim);
      if (!aimed.success) return aimed;
      if (aimed.warnings !== undefined) warnings.push(...aimed.warnings);
      if (aimed.value.gap > touch / 4 && previousWrist !== undefined) {
        aimed = traceWristAim(center, point, touch / 8, aim);
        if (!aimed.success) return aimed;
        if (aimed.warnings !== undefined) warnings.push(...aimed.warnings);
      }
      if (aimed.value.gap > touch / 4 && preceding !== undefined) {
        // Continue from the wrist already admitted on the adjoining course key.
        const admittedWrist: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          preceding.center,
          preceding.correction,
        );
        const continued: ReturnType<typeof traceWristAim> = traceWristAim(admittedWrist, point, touch / 8, aim);
        if (!continued.success) return continued;
        if (continued.warnings !== undefined) warnings.push(...continued.warnings);
        if (continued.value.gap < aimed.value.gap) aimed = continued;
      }
      const corrected: ITraceWrist = aimed.value;
      if (corrected.gap > touch / 4)
        return traceRefusal(context, limb, { time, gap: corrected.gap, bound: touch / 4 }, worldPoint(time));
      const trial: ITraceWristReading["trial"] = corrected.reading.trial;
      if (rule !== undefined && trial !== undefined) {
        const problem: ReturnType<ElbowAt["problem"]> = rule.problem(trial.laid, trial.shown);
        if (!problem.success) return problem;
        if (problem.warnings !== undefined) warnings.push(...problem.warnings);
        if (problem.value !== undefined)
          return traceElbowRefusal(context, limb, time, problem.value, worldPoint(time));
      }
      return { success: true, value: {
        time,
        type,
        center,
        correction: AutoMovieEngineVector3.subtract(corrected.position, center),
        ...(trial === undefined ? {} : { seed: trial.seed }),
      } };
    }

    const times: number[] = [start];
    for (let index: number = 1; index < anchors.length; ++index) {
      const from: number = anchors[index - 1]!;
      const to: number = anchors[index]!;
      for (const share of [0.25, 0.5, 0.75]) {
        const time: number = from + share * (to - from);
        if (
          time - times.at(-1)! >= HUMAN_PATH_FINEST &&
          to - time >= HUMAN_PATH_FINEST
        )
          times.push(time);
      }
      times.push(to);
    }
    let previous: IAutoMovieSwivelSeed | undefined;
    function naturalSeed(time: number, index: number): IAutoMovieResult<IAutoMovieSwivelSeed, IAutoMovieMotionError, null> {
      const located: ReturnType<typeof probe> = probe(time);
      if (!located.success) return located;
      const { point, sample }: ITraceProbe = located.value;
      const goal: IHumanLimbKey["goal"] = {
        point: AutoMovieEngineVector3.subtract(point, lever),
        rotation,
        bend: held.elbow,
        reach: "exact",
      };
      const worldGoal: ReturnType<typeof worldHumanLimbGoal> =
        worldHumanLimbGoal(sample.transform, goal);
      const entry: IAutoMoviePose = pose(time);
      context.work?.({ kind: "fit", operation: "fitHumanLimb", command });
      const fitted: ReturnType<typeof fit> = previous === undefined
        ? fit(entry, worldGoal, [], undefined, undefined, context.offset + time)
        : continueFit(entry, worldGoal, [], undefined, {
            ...previous,
            tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
          }, context.offset + time);
      if (!fitted.success)
        return { ...fitted, errors: fitted.errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError => ({
          ...finding,
          axis: `keys[${index}].${finding.axis}`,
          path: `keys[${index}].${finding.path}`,
        })) };
      const seed: IAutoMovieSwivelSeed | null = fitted.value.seed;
      if (seed === null)
        return withContactWarnings(refuseHumanMotion({
          performer: context.subject,
          kind: "reach",
          axis: `keys[${index}].goal`,
          value: previous === undefined ? worldGoal.point : goal.point,
          reason: `the ${limb} took no swivel at its key: its chain is not hinged or is degenerate there`,
          fix: "move the goal within the limb's reach, off its root",
        }, context.offset + time, worldGoal.point), fitted);
      previous = seed;
      return { ...fitted, value: seed };
    }
    function angular(
      seeds: readonly IAutoMovieSwivelSeed[],
      times: readonly number[],
      read: (seed: IAutoMovieSwivelSeed) => number,
      angle: boolean,
    ): IAutoMovieMotionHumanPreparedCurve {
      return radiansHumanCurve(
        prepareHumanCurve({
          type: "scalar",
          angle,
          keys: times.map((time: number, index: number): AutoMovieEngineMotionKeyCurve.IKey => ({
            time,
            type: stopped.has(time) ? "stop" : "pass",
            value: read(seeds[index]!),
          })),
        }),
      );
    }
    function posed(
      seeds: readonly IAutoMovieSwivelSeed[],
      times: readonly number[],
    ): IAutoMovieMotionHumanPreparedLimb {
      return {
        ...base,
        swivel: angular(seeds, times, (seed: IAutoMovieSwivelSeed): number => seed.swivel, true),
        // Pronation is a bounded clinical coordinate. The circular swivel's
        // shortest alias can be a full turn outside the wrist chain's ROM.
        twist: angular(seeds, times, (seed: IAutoMovieSwivelSeed): number => seed.twist ?? 0, false),
      };
    }
    // Natural traces continue the opening seed and refine only contact.
    // Explicit rules refit the angular channels together with the wrist.
    let natural: IAutoMovieMotionHumanPreparedLimb | undefined;
    if (elbowAt === undefined) {
      const seeds: IAutoMovieSwivelSeed[] = [];
      for (const [index, time] of times.entries()) {
        const fitted: ReturnType<typeof naturalSeed> = naturalSeed(time, index);
        if (!fitted.success) return fitted;
        if (fitted.warnings !== undefined) warnings.push(...fitted.warnings);
        seeds.push(fitted.value);
      }
      natural = posed(seeds, times);
    }
    let branch: number | undefined;
    const naturalTurn: ReturnType<typeof prepareReadPreparedScalar> | undefined = natural === undefined
      ? undefined
      : prepareReadPreparedScalar(natural.swivel);
    const naturalTwist: ReturnType<typeof prepareReadPreparedScalar> | undefined = natural === undefined
      ? undefined
      : prepareReadPreparedScalar(natural.twist);
    const keys: ITraceKey[] = [];
    for (const time of times) {
      const fitted: ReturnType<typeof key> = key(
        time,
        naturalTurn?.(time) ?? 0,
        naturalTwist?.(time) ?? 0,
        undefined,
        branch,
        natural === undefined ? undefined : keys.at(-1),
      );
      if (!fitted.success) return fitted;
      branch ??= fitted.value.seed?.branch;
      keys.push(fitted.value);
    }
    const admitted: Map<number, ITraceSpan> = new Map();
    const bound: number = touch / 2;
    const boundSquared: number = bound * bound;
    for (;;) {
      const track: IAutoMovieMotionHumanPreparedLimb = traceTrack(
        natural ?? posed(
          keys.map(({ seed }: ITraceKey): IAutoMovieSwivelSeed => seed!),
          keys.map(({ time }: ITraceKey): number => time),
        ),
        keys,
      );
      const lay: ReturnType<typeof prepareLay> = prepareLay(track);
      function displayed(time: number): IAutoMovieResult<ITraceDisplay, IAutoMovieMotionError, null> {
        const located: ReturnType<typeof probe> = probe(time);
        if (!located.success) return located;
        const { local, elbow: rule }: ITraceProbe = located.value;
        const laid: IAutoMovieMotionHumanPosture = lay(time, located.value);
        if (rule === undefined)
          return { success: true, value: { point: local(naturalSurface(laid)) } };
        const shown: ReturnType<ElbowAt["read"]> = rule.read(laid);
        const problem: ReturnType<ElbowAt["problem"]> = rule.problem(laid, shown);
        if (!problem.success) return problem;
        if (problem.warnings !== undefined) warnings.push(...problem.warnings);
        return { success: true, value: {
          point: local(shown.point),
          ...(problem.value === undefined ? {} : { problem: problem.value }),
        } };
      }
      const inserts: ITraceInsert[] = [];
      for (let index: number = 1; index < keys.length; ++index) {
        const from: number = keys[index - 1]!.time;
        const to: number = keys[index]!.time;
        const coefficients: readonly number[] = [
          ...spanCoefficients(track.position, index - 1),
          ...(natural === undefined
            ? [
                ...spanCoefficients(track.swivel, index - 1),
                ...spanCoefficients(track.twist, index - 1),
              ]
            : []),
        ];
        const known: ITraceSpan | undefined = admitted.get(from);
        if (
          known?.to === to &&
          coefficients.length === known.coefficients.length &&
          coefficients.every(
            (value: number, i: number): boolean => value === known.coefficients[i],
          )
        )
          continue;
        let deepest: number = 1;
        let insert: ITraceMiss | undefined;
        let matched: number = from;
        for (const share of TRACE_PROBE_SHARES) {
          const time: number = from + share * (to - from);
          const shown: ReturnType<typeof displayed> = displayed(time);
          if (!shown.success) return shown;
          const { point: actual, problem }: ITraceDisplay = shown.value;
          const expected: IAutoMovieVector3 = probes.get(time)!.point;
          if (problem !== undefined && insert?.elbowProblem === undefined) {
            deepest = Infinity;
            insert = { time, gap: 0, bound, elbowProblem: problem };
          }
          const timed: number = AutoMovieEngineVector3.distance(
            actual,
            expected,
          );
          // Squared distance keeps the local interpolation smooth even
          // where the laid point coincides with the curve. Constrain the
          // closest point to the still-untraversed part of this span.
          function distanceSquared(t: number): number {
            const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
              actual,
              props.point(t),
            );
            return AutoMovieEngineVector3.dot(delta, delta);
          }
          let at: number = Math.max(matched, time);
          let squared: number = at === time
            ? timed * timed
            : distanceSquared(at);
          if (squared > boundSquared && matched < to) {
            const nearest: AutoMovieEngineMath.IBracketedMinimumResult =
              AutoMovieEngineMath.bracketedMinimum(
                distanceSquared,
                matched,
                to,
                Number.EPSILON,
              );
            if (nearest.value < squared) {
              squared = nearest.value;
              at = nearest.at;
            }
            for (const endpoint of [matched, to]) {
              const endSquared: number = distanceSquared(endpoint);
              if (endSquared >= squared) continue;
              squared = endSquared;
              at = endpoint;
            }
          }
          if (squared <= boundSquared) matched = at;
          const depth: number = Math.min(0, expected.y) - actual.y;
          const contact: number = Math.max(Math.sqrt(squared), depth);
          const timing: number = timed / AutoMovieEngineFilmTolerance.REFINEMENT;
          const score: number = Math.max(timing, contact / bound);
          if (score <= deepest) continue;
          deepest = score;
          insert = timing > contact / bound
            ? { time, gap: timed, bound: AutoMovieEngineFilmTolerance.REFINEMENT }
            : {
                time,
                gap: contact,
                bound,
                course: {
                  delta: AutoMovieEngineVector3.subtract(actual, props.point(at)),
                  span: to - from,
                  slip: at - time,
                  depth,
                },
              };
        }
        if (insert !== undefined) inserts.push({ ...insert, index });
        else admitted.set(from, { to, coefficients });
      }
      if (inserts.length === 0) {
        for (const time of natural === undefined
          ? keys.map((key: ITraceKey): number => key.time)
          : anchors) {
          const shown: ReturnType<typeof displayed> = displayed(time);
          if (!shown.success) return shown;
          const { point, problem }: ITraceDisplay = shown.value;
          const gap: number = AutoMovieEngineVector3.distance(point, probes.get(time)!.point);
          if (gap > bound)
            return traceRefusal(context, limb, { time, gap, bound }, worldPoint(time));
          if (problem !== undefined)
            return traceElbowRefusal(context, limb, time, problem, worldPoint(time));
        }
        return { success: true, value: track };
      }
      // Split all failing spans against the same version of the track.
      const previousWrist: (time: number) => IAutoMovieVector3 =
        prepareReadPreparedVector(track.position);
      const turnAt: (time: number) => number = prepareReadPreparedScalar(
        track.swivel,
      );
      const pronationAt: (time: number) => number = prepareReadPreparedScalar(
        track.twist,
      );
      for (const insert of inserts.reverse()) {
        const from: number = keys[insert.index - 1]!.time;
        const to: number = keys[insert.index]!.time;
        // A wrist may cross a ROM boundary between recorded poses.
        // Keep the existing finer contact lattice at that boundary.
        const finest: number = insert.course === undefined
          ? HUMAN_PATH_FINEST
          : Math.min(
              HUMAN_PATH_FINEST,
              Math.max(TRACE_CONTACT_FINEST, (to - from) / 4),
            );
        const earliest: number = from + finest;
        const latest: number = to - finest;
        if (earliest > latest)
          return insert.elbowProblem === undefined
            ? traceRefusal(context, limb, insert, worldPoint(insert.time))
            : traceElbowRefusal(context, limb, insert.time, insert.elbowProblem, worldPoint(insert.time));
        const time: number = Math.min(
          latest,
          Math.max(earliest, insert.time),
        );
        const fitted: ReturnType<typeof key> = key(time, turnAt(time), pronationAt(time), previousWrist(time), branch);
        if (!fitted.success) return fitted;
        keys.splice(insert.index, 0, fitted.value);
      }
    }
  }

  return withContactWarnings(select(), { warnings });

  function select(): ReturnType<typeof tryTurn> {
    const opening: ReturnType<typeof tryTurn> = tryTurn(held.rotation);
    if (opening.success || opening.errors.some(({ kind }: IAutoMovieMotionError): boolean => kind !== "reach"))
      return opening;

    // Use the un-oriented hand on the middle of the stroke as a second
    // attitude, with the same pole.
    const middle: number = start + (end - start) / 2;
    const located: ReturnType<typeof probe> = probe(middle);
    if (!located.success) return located;
    const { point, elbow: rule, sample: { transform: frame } }: ITraceProbe = located.value;
    const goal: ReturnType<typeof worldHumanLimbGoal> = worldHumanLimbGoal(frame, {
      point: AutoMovieEngineVector3.subtract(
        point,
        AutoMovieEngineQuaternion.rotateVector(held.rotation, held.offset),
      ),
      bend: held.elbow,
      rotation: held.rotation,
    });
    const bend: IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> | undefined =
      rule?.bend({ position: goal.point, rotation: goal.rotation! });
    if (bend !== undefined && !bend.success) return bend;
    if (bend?.warnings !== undefined) warnings.push(...bend.warnings);
    context.work?.({ kind: "fit", operation: "fitHumanLimb", command });
    const refit: ReturnType<typeof fit> = fit(pose(middle), {
      point: goal.point,
      bend: bend?.value ?? goal.bend,
      ...(rule === undefined ? {} : { elbow: "placed" }),
    }, [], undefined, undefined, context.offset + middle);
    if (!refit.success)
      return refit.errors.every(({ kind }: IAutoMovieMotionError): boolean => kind === "reach") ? withContactWarnings(opening, refit) : refit;
    if (refit.warnings !== undefined) warnings.push(...refit.warnings);
    const neutral: IAutoMoviePose = refit.value.pose;
    const lower: IAutoMovieQuaternion = body.poseResolution
      .prepareBones([elbow])
      .map(neutral)[AutoMovieEngineBoneIndex[elbow]]!.worldRotation;
    const neutralTurn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.inverse(frame.rotation),
      AutoMovieEngineQuaternion.multiply(
        lower,
        body.chains[limb]!.effectorBaseRotation,
      ),
    );
    const alternative: ReturnType<typeof tryTurn> = tryTurn(neutralTurn);
    return alternative.success || alternative.errors.some(({ kind }: IAutoMovieMotionError): boolean => kind !== "reach")
      ? alternative
      : opening;
  }
}
