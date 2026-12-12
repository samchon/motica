import { nclose, qclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
  IAutoMoviePose,
  IAutoMovieVector3,
  IAutoMovieMotionHumanColliders,
} from "@automovie/interface";
import { armPlannerAuthored } from "../../test/motions/armPlanner/armPlannerAuthored";
import { armPlannerPlayback } from "../../test/motions/armPlanner/armPlannerPlayback";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { prepareResolveHumanArmChain } from "../../arm-placement/prepareResolveHumanArmChain";
import type { ISite } from "../human-arm-trajectory-model/ISite";
import type { IHumanArmBase } from "../kinematics/IHumanArmBase";
import { prepareHumanArmFrame } from "../kinematics/prepareHumanArmFrame";
import { prepareHumanArmSetup } from "../kinematics/prepareHumanArmSetup";
import type { IAdmittedHumanArmTrajectory } from "../solver/IAdmittedHumanArmTrajectory";
import { prepareAdmittedHumanArmTrajectory } from "../solver/prepareAdmittedHumanArmTrajectory";
import type { IProblem, IProblem as IHumanArmTrajectoryProblem } from "./IProblem";
import { solve } from "./solve";
import { armTrajectoryReading } from "../../test/motions/armTrajectoryReading";
import { motionHumanBody } from "../../test/human/motionHumanBody";
import type { ISolved } from "./ISolved";

/** The film's frame rate, frames a second. */
const FPS: number = 30;

/** The fixed wrist pace the laid path is held to, metres a second. */
const PACE: number = 0.075;

/** The resting arm, clinical degrees. */
const REST: IAutoMovieMotionHumanArmClearance.IArm = {
  upper: [0, 25, 0],
  lower: [85, 0, -25],
  hand: [0, 10, 0],
};

interface IHeld {
  /** The distance the wrist travels between the two sites, metres. */
  wristTravel: number;
  /** Whether the slow clock admits the path. */
  slow: boolean;
  /** The laid fast path's refusal. */
  laid: IAdmittedHumanArmTrajectory["refused"];
  /** The planner's refusal of the fast clock. */
  refusal: IAutoMovieMotionError;
}

function requireSolved(...args: Parameters<typeof solve>): ISolved {
  const result = solve(...args);
  assert.ok(result.success, result.success ? undefined : result.errors[0]?.reason);
  return result.value;
}

describe("solve", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const pose: IAutoMoviePose = { skeleton: body.skeleton.id, root: null, joints: [] };
  const base = { pose, others: [] };

  /** A free interval joins two wrist cues whose seconds stay fixed. */
  test("lays the gap between distinct held sites with and without a prepared route", () => {
    const arm: ReturnType<typeof armPlannerAuthored> = armPlannerAuthored(body, "right");
    const place: ReturnType<typeof arm.place> = arm.place(base);
    const raised: IAutoMovieMotionHumanArmClearance.IArm = { ...REST, lower: [96, 0, -25] };
    const first: ISite = armPlannerAuthored.wristSite(arm, base, REST);
    const second: ISite = armPlannerAuthored.wristSite(arm, base, raised);
    const clock: readonly number[] = [0, 1.25, 2, 3.25, 5];
    const problem = (times: readonly number[]): IProblem => ({
      body,
      times,
      bases: times.map(() => base),
      arms: [{
        side: "right",
        rest: REST,
        guess: REST,
        sites: times.map((t: number): ISite | undefined =>
          t === clock[1] ? first : t === clock[3] ? second : undefined),
      }],
      ratio: (): number => 1,
    });
    const laid: IAdmittedHumanArmTrajectory = prepareAdmittedHumanArmTrajectory(
      problem(clock),
      [[undefined, REST, undefined, raised, undefined]],
    );
    assert.ok(laid.admitted, laid.refused);
    for (const route of [laid, undefined]) {
      const play = requireSolved(problem, clock, route).trajectories[0]!;
      const wrist = (t: number): IAutoMovieVector3 => place(arm.encode(play(t))).wrist;
      const departure: IAutoMovieVector3 = wrist(clock[1]!);
      const arrival: IAutoMovieVector3 = wrist(clock[3]!);
      const between: IAutoMovieVector3 = wrist(clock[2]!);
      assert.ok(AutoMovieEngineVector3.distance(departure, first.point) <= first.disc);
      assert.ok(AutoMovieEngineVector3.distance(arrival, second.point) <= second.disc);
      const chord: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(arrival, departure);
      const progress: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(between, departure), chord,
      );
      assert.ok(progress > 0 && progress < AutoMovieEngineVector3.dot(chord, chord));
    }
  });

  /**
   * A stationary shoulder whose wrist is held at the resting arm's site at the
   * second key and at a moved arm's site at the third, over a fast clock of two
   * frames and a slow one of ten seconds.
   */
  function held(side: AutoMovieHumanSide, arm: IAutoMovieMotionHumanArmClearance.IArm): IHeld {
    const setup = prepareHumanArmSetup(body, side);
    const encode = prepareEncodeHumanArm(setup);
    const place = prepareResolveHumanArmChain(setup)(prepareHumanArmFrame(setup, true)(base));
    const site = (at: IAutoMovieMotionHumanArmClearance.IArm): ISite => {
      const placed = place(encode(at));
      return { point: placed.wrist, contact: { x: 0, y: 0, z: 0 }, rotation: placed.hand, disc: 0.001 };
    };
    const from: ISite = site(REST);
    const to: ISite = site(arm);
    const problem = (times: readonly number[]): IProblem => ({
      body,
      times,
      bases: times.map(() => base),
      arms: [{ side, rest: REST, sites: [undefined, from, to] }],
      ratio: (seconds: number): number =>
        Math.max(0, Math.min(1, (seconds - times[0]!) / (times[1]! - times[0]!))),
    });
    const lay = (times: readonly number[]): IAdmittedHumanArmTrajectory =>
      prepareAdmittedHumanArmTrajectory(problem(times), [[undefined, REST, arm]], 1, () => PACE);
    const fast: readonly number[] = [0, 1 / FPS, 2 / FPS];
    const laid: IAdmittedHumanArmTrajectory = lay(fast);
    const result = solve(problem, fast, laid, undefined, true);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    return {
      wristTravel: Math.hypot(
        to.point.x - from.point.x,
        to.point.y - from.point.y,
        to.point.z - from.point.z,
      ),
      slow: lay([0, 5, 10]).admitted,
      laid: laid.refused,
      refusal: result.errors[0]!,
    };
  }

  /** The longer frame-aligned duration a refusal of the fast clock asks for. */
  function minimum(refusal: IAutoMovieMotionError): number {
    assert.equal(refusal?.kind, "reach");
    assert.equal(refusal?.axis, "duration");
    assert.equal(refusal?.value, 2 / FPS);
    const feasible = refusal?.feasible;
    assert.ok(feasible?.kind === "range" && feasible.unit === "s" && feasible.minimum !== null);
    const seconds: number = feasible.minimum;
    assert.ok(seconds > 2 / FPS);
    assert.ok(nclose(seconds * FPS, Math.round(seconds * FPS)));
    return seconds;
  }

  test("asks a quick elbow change for the time its wrist travel needs", () => {
    const strike: IHeld = held("left", { ...REST, lower: [105, 0, -25] });
    assert.ok(strike.slow);
    assert.equal(strike.laid, "speed");
    assert.ok(strike.wristTravel > 0.02);
    assert.ok(minimum(strike.refusal) >= strike.wristTravel / PACE);
  });

  test("asks a quick turn of the hand about a fixed wrist for more time", () => {
    const tip: IHeld = held("right", { ...REST, hand: [25, 10, 0] });
    assert.ok(tip.slow);
    assert.equal(tip.laid, "speed");
    // The wrist stays put: the fingertip's pace alone refuses the clock.
    assert.ok(nclose(tip.wristTravel, 0, 1e-12));
    minimum(tip.refusal);
  });

  /*
   * Two arms hold their wrists on sites that slide 6 cm along +X over 18
   * frames, past a marker solid; the right arm's authored elbow overshoots at
   * frame 9. The right site is world-fixed to the slide, or carried by the
   * left forearm.
   */
  for (const target of ["partner", "forearm"] as const)
    test(`repairs a paired route refused for speed on its own clock: ${target} site`, () => {
      const sides = ["right", "left"] as const;
      const arms = sides.map((side) => armPlannerAuthored(body, side, false));
      const overshot: IAutoMovieMotionHumanArmClearance.IArm = { ...REST, lower: [89, 0, -25] };
      const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      const intervals: number = 18;
      const spike: number = 9;
      const grid: number[] = Array.from({ length: intervals + 1 }, (_, i) => i / FPS);
      const end: number = grid[intervals]!;
      const pace: number = 0.2;
      const disc: number = 0.03;
      const slide = (t: number): IAutoMovieVector3 => ({ ...zero, x: (0.06 * t) / end });
      const frames = arms.map((arm) => arm.place(arm.base())(arm.encode(REST)));
      const [right, left] = frames as [(typeof frames)[0], (typeof frames)[0]];
      const on: ISite["on"] =
        target === "forearm"
          ? {
              arm: 1,
              owner: "lower",
              point: AutoMovieEngineQuaternion.rotateVector(
                AutoMovieEngineQuaternion.inverse(left.lower),
                AutoMovieEngineVector3.subtract(right.wrist, left.elbow),
              ),
            }
          : undefined;
      const marker: IAutoMovieVector3 = {
        x: (right.wrist.x + left.wrist.x) / 2,
        y: (right.wrist.y + left.wrist.y) / 2,
        z: Math.max(right.wrist.z, left.wrist.z) + 0.25,
      };
      const base = (t: number): IHumanArmBase => ({
        ...arms[0]!.base(slide(t)),
        externals: [
          {
            subject: target === "partner" ? "partner" : "ringStand",
            part: "clearanceMarker",
            rigid: true,
            pose: {
              position: AutoMovieEngineVector3.add(marker, slide(t)),
              rotation: AutoMovieEngineQuaternion.identity(),
            },
            shapes: [
              {
                id: "clearance-marker",
                kind: "sphere",
                material: "wood",
                radius: 0.04,
                transform: { position: zero, rotation: AutoMovieEngineQuaternion.identity() },
              },
            ],
          },
        ],
      });
      const site = (a: number, t: number): ISite =>
        a === 0 && on !== undefined
          ? { point: right.wrist, contact: zero, disc, on }
          : {
              point: AutoMovieEngineVector3.add(frames[a]!.wrist, slide(t)),
              rotation: frames[a]!.hand,
              contact: zero,
              disc,
            };
      const problem = (times: readonly number[]): IProblem => ({
        body,
        times,
        bases: times.map(base),
        arms: sides.map((side, a) => ({
          side,
          rest: REST,
          guess: REST,
          sites: times.map((t) => site(a, t)),
        })),
        ratio: () => 1,
      });
      const whole: IProblem = problem(grid);

      // The overshoot stays inside its site's disc but outruns the pace.
      const before = arms[0]!.place(base(grid[spike - 1]!))(arms[0]!.encode(REST)).wrist;
      const after = arms[0]!.place(base(grid[spike]!))(arms[0]!.encode(overshot)).wrist;
      assert.ok(AutoMovieEngineVector3.distance(before, after) * FPS > pace);
      assert.ok(
        AutoMovieEngineVector3.distance(
          AutoMovieEngineVector3.add(right.wrist, slide(grid[spike]!)),
          after,
        ) < disc,
      );
      const laid: IAdmittedHumanArmTrajectory = prepareAdmittedHumanArmTrajectory(
        whole,
        [grid.map((_, i) => (i === spike ? overshot : REST)), grid.map(() => REST)],
        1,
        () => pace,
      );
      assert.equal(laid.refused, "speed");

      // The offending frame lies between two knots; the solve recovers the
      // grasp on the authored clock without another solution handed to it.
      const solved = requireSolved(problem, [0, 6, 12, intervals].map((i) => grid[i]!), laid);
      const clock: readonly number[] = solved.state.times;
      assert.ok(nclose(clock[0]!, grid[0]!, 1e-12));
      assert.ok(nclose(clock[clock.length - 1]!, end, 1e-12));
      const wrists: IAutoMovieVector3[][] = grid.map((t, k) => {
        const placed = arms.map((arm, a) =>
          arm.place(whole.bases[k]!)(arm.encode(solved.trajectories[a]!(t))),
        );
        placed.forEach((value, a) => {
          const expected: IAutoMovieVector3 =
            a === 0 && on !== undefined
              ? AutoMovieEngineVector3.add(
                  placed[1]!.elbow,
                  AutoMovieEngineQuaternion.rotateVector(placed[1]!.lower, on.point),
                )
              : AutoMovieEngineVector3.add(frames[a]!.wrist, slide(t));
          assert.ok(
            AutoMovieEngineVector3.distance(value.wrist, expected) <= disc + 0.001,
            `${sides[a]} wrist at frame ${k}`,
          );
        });
        return placed.map(({ wrist }) => wrist);
      });
      // A carried site moves off the start: no stationary grasp could hold it.
      if (on !== undefined)
        assert.ok(AutoMovieEngineVector3.distance(wrists[intervals]![0]!, right.wrist) > disc + 0.001);
      for (let k: number = 1; k < grid.length; ++k)
        wrists[k]!.forEach((point, a) =>
          assert.ok(
            AutoMovieEngineVector3.distance(wrists[k - 1]![a]!, point) <=
              pace * (grid[k]! - grid[k - 1]!) + 1e-9,
            `${sides[a]} pace at frame ${k}`,
          ),
        );
      // Sites, ranges, swept clearance and C2 joins hold on playback.
      assert.deepEqual(armPlannerPlayback.model(whole, solved, () => pace), []);
    });
});

/**
 * A straight punch diverts around an opposing forearm that crosses between frames.
 *
 * Scenarios:
 *
 * 1. Both frame readings are clear, but the straight sweep is refused.
 * 2. A repair with explicit crossing samples clears them and lands at the cue.
 * 3. The same problem produces the same solution again.
 */
describe("solve straight punch", () => {
  test("diverts a straight punch around a forearm crossing between frames, deterministically", () => {
    const body = motionHumanBody("m-average");
    const arm = armPlannerAuthored(body, "right");
    const base = arm.base();
    const at = arm.place(base);
    const ratio = (t: number): number => Math.min(1, t / 0.4, (1.4 - t) / 0.4);
    const punch = (t: number): IAutoMovieMotionHumanArmClearance.IArm => ({
      upper: [20 + 20 * ratio(t), 25, 0],
      lower: [78 - 12 * ratio(t), 0, -20],
      hand: [0, 8, 0],
    });
    const crossing = 18.5 / 30;
    const out = at(arm.encode(punch(crossing)));
    const middle = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(out.elbow, out.wrist),
      0.5,
    );
    const across = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(
        AutoMovieEngineVector3.subtract(out.wrist, out.elbow),
        { x: 0, y: 1, z: 0 },
      ),
    );
    const centre = (t: number) =>
      AutoMovieEngineVector3.add(
        middle,
        AutoMovieEngineVector3.scale(
          across,
          0.22 * Math.max(-1, Math.min(1, 2 * (30 * t - 18.5))),
        ),
      );
    const radius = 0.025;
    const shapes = [armTrajectoryReading.sphere(radius)];
    const rotation = AutoMovieEngineQuaternion.identity();
    const opposing = (t: number): IAutoMovieMotionHumanColliders.IPlaced => ({
      bone: "leftLowerArm",
      pose: { position: centre(t), rotation },
      shapes,
    });
    const site = armPlannerAuthored.wristSite(arm, base, punch(0.9));
    const problem = (times: readonly number[]): IHumanArmTrajectoryProblem => ({
      body,
      times,
      bases: times.map((t) => ({ ...base, others: [opposing(t)] })),
      arms: [
        {
          side: "right",
          rest: punch(0),
          guess: punch(0.9),
          sites: times.map((t) => (t >= 0.8 && t <= 0.95 ? site : undefined)),
        },
      ],
      ratio,
    });
    const grid = Array.from({ length: 43 }, (_, i) => i / 30);
    const knots = [0, 0.3, 0.5, 0.7, 0.9, 1.1, 1.4];
    for (const t of [18 / 30, 19 / 30])
      assert.ok(armPlannerAuthored.forearmDistance(out, centre(t)) > radius, `the straight punch clears at ${t} s`);
    assert.ok(armPlannerAuthored.forearmDistance(out, centre(crossing)) < radius, "the straight punch crosses the forearm between frame readings");
    const laid = prepareAdmittedHumanArmTrajectory(
      problem(grid),
      [grid.map(punch)],
      1,
      () => 2,
    );
    assert.deepStrictEqual(laid.refused, "swept", "the straight punch fails its sweep");
  
    // Give the repair the crossing instants so it checks the arm's placement
    // there as well as the adjoining probe chords.
    const crossingTimes = [18.25 / 30, crossing, 18.75 / 30];
    const refined = [...grid.slice(0, 19), ...crossingTimes, ...grid.slice(19)];
    const route = prepareAdmittedHumanArmTrajectory(
      problem(refined),
      [refined.map(punch)],
      1,
      () => 2,
    );
    assert.ok(!route.admitted, "the sampled seed also requires repair");
    const solved = requireSolved(problem, knots, route);
    const play = solved.trajectories[0]!;
    const failures = armPlannerPlayback(arm.setup, play, solved.state.times);
    for (const t of crossingTimes) {
      const shown = at(arm.encode(play(t)));
      const overlap = radius - armPlannerAuthored.forearmDistance(shown, centre(t));
      if (overlap > 0)
        failures.push(`forearm axis is ${1000 * overlap} mm inside at ${t} s`);
    }
    const miss = AutoMovieEngineVector3.distance(
      at(arm.encode(play(0.9))).wrist,
      site.point,
    );
    if (miss > site.disc + 0.001)
      failures.push(`the repaired punch misses its cue by ${1000 * miss} mm`);
    assert.deepStrictEqual(failures, [], "the repaired punch clears the crossing and meets its cue within its ranges");
    const repeated = requireSolved(problem, knots, route).state;
    const state = solved.state;
    const original = state.x[0]!;
    const replayed = repeated.x[0]!;
    assert.ok(Object.is(repeated.penalty, state.penalty) &&
        repeated.times.length === state.times.length &&
        repeated.times.every((t, i) => Object.is(t, state.times[i])) &&
        replayed.length === original.length &&
        replayed.every(
          (row, i) =>
            row.length === original[i]!.length &&
            row.every((q, d) => Object.is(q, original[i]![d])),
        ), "repeating the same solve gives the same state bit for bit");
  });
});

/**
 * Both wrists stay on fixed crutch handles as the pelvis descends.
 *
 * Scenarios:
 *
 * 1. The two wrists stay on their separate handles throughout the descent.
 * 2. Each arm moves far enough to compensate for its lowered shoulder.
 */
describe("solve crutch sit", () => {
  test("keeps both wrists on their crutch handles as the pelvis descends", () => {
    const body = motionHumanBody("m-average");
    const sides = ["right", "left"] as const;
    const arms = sides.map((side) => armPlannerAuthored(body, side, false));
    const rest: IAutoMovieMotionHumanArmClearance.IArm = {
      upper: [0, 25, 0],
      lower: [85, 0, -25],
      hand: [0, 10, 0],
    };
    const start = arms[0]!.base();
    const handles = arms.map((arm) =>
      armPlannerAuthored.wristSite(arm, start, rest),
    );
    const descent = 0.06;
    const duration = 1.2;
    const knots = [0, 0.3, 0.6, 0.9, duration];
    const base = (t: number) =>
      arms[0]!.base({ x: 0, y: -descent * (t / duration), z: 0 });
    const problem = (times: readonly number[]): IHumanArmTrajectoryProblem => ({
      body,
      times,
      bases: times.map(base),
      arms: sides.map((side, i) => ({
        side,
        rest,
        guess: rest,
        sites: times.map(() => handles[i]!),
      })),
      ratio: () => 1,
    });
  
    const solved = requireSolved(problem, knots);
    for (const t of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, duration])
      arms.forEach((arm, i) => {
        const at = arm.place(base(t));
        const shown = at(arm.encode(solved.trajectories[i]!(t)));
        const unchanged = at(arm.encode(rest));
        const handle = handles[i]!;
        assert.ok(AutoMovieEngineVector3.distance(shown.wrist, handle.point) <=
            handle.disc + 0.001, `${sides[i]} wrist at ${t} s remains on its stationary handle`);
        if (t === duration)
          assert.ok(AutoMovieEngineVector3.distance(shown.wrist, unchanged.wrist) >
              descent / 2, `${sides[i]} arm compensates for the lowered pelvis`);
      });
    arms.forEach((arm, i) =>
      assert.deepStrictEqual(armPlannerPlayback(arm.setup, solved.trajectories[i]!, solved.state.times), [], `${sides[i]} arm preserves joint ranges and smooth joins`),
    );
  });
});

/**
 * A colliding forearm seed gives way to a clear reach beside a partner's head.
 *
 * Scenarios:
 *
 * 1. The starting seed puts the forearm through the head collider.
 * 2. The planned reach clears the head as the hand reaches the dressing cue.
 */
describe("solve dressing reach", () => {
  test("replaces a forearm seed through a partner's head with a clear reach to the cue", () => {
    const body = motionHumanBody("m-average");
    const arm = armPlannerAuthored(body, "right");
    const rest: IAutoMovieMotionHumanArmClearance.IArm = {
      upper: [20, 32, 20],
      lower: [75, 0, -30],
      hand: [8, 0, 0],
    };
    const fitting: IAutoMovieMotionHumanArmClearance.IArm = {
      ...rest,
      upper: [13, 32, 20],
    };
    const guess: IAutoMovieMotionHumanArmClearance.IArm = {
      ...rest,
      upper: [48, 32, 20],
    };
    const at = arm.place(arm.base());
    const colliding = at(arm.encode(guess));
    const centre = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(colliding.elbow, colliding.wrist),
      0.5,
    );
    const radius = 0.07;
    const head: IAutoMovieMotionHumanColliders.IPlaced = {
      bone: "head",
      pose: { position: centre, rotation: AutoMovieEngineQuaternion.identity() },
      shapes: [armTrajectoryReading.sphere(radius)],
    };
    const base = { ...arm.base(), others: [head] };
    const site = armPlannerAuthored.wristSite(arm, base, fitting);
    const knots = [0, 0.3, 0.6, 0.9, 1.2];
    const problem = (times: readonly number[]): IHumanArmTrajectoryProblem => ({
      body,
      times,
      bases: times.map(() => base),
      arms: [
        {
          side: "right",
          rest,
          guess,
          sites: times.map((t) => (t >= 0.3 && t <= 0.9 ? site : undefined)),
        },
      ],
      ratio: (t) => Math.min(1, t / 0.3, (1.2 - t) / 0.3),
    });
  
    assert.ok(armPlannerAuthored.forearmDistance(colliding, centre) < radius, "the initial fit puts the forearm inside the partner's head");
    const solved = requireSolved(problem, knots);
    const play = solved.trajectories[0]!;
    for (let frame = 0; frame <= 36; ++frame) {
      const t = frame / 30;
      const shown = at(arm.encode(play(t)));
      assert.ok(armPlannerAuthored.forearmDistance(shown, centre) >= radius, `the forearm clears the head at frame ${frame}`);
      if (frame >= 9 && frame <= 27)
        assert.ok(AutoMovieEngineVector3.distance(shown.wrist, site.point) <=
            site.disc + 0.001, `the hand reaches the dressing cue at frame ${frame}`);
    }
    assert.deepStrictEqual(armPlannerPlayback(arm.setup, play, solved.state.times), [], "the dressing reach preserves joint ranges and smooth joins");
  });
});

/**
 * A small performer turns the wrist close to the hat without moving the cue.
 *
 * Scenarios:
 *
 * 1. A held wrist high in its flexion range turns to the prescribed angle.
 * 2. The wrist remains on the same cue and returns to its starting angle.
 */
describe("solve small hat tip", () => {
  test("turns a small performer's held wrist to its angle and back on the same cue", () => {
    const body = motionHumanBody("f-small");
    const arm = armPlannerAuthored(body, "right");
    const base = arm.base();
    const poised: IAutoMovieMotionHumanArmClearance.IArm = {
      upper: [129, 43, 45],
      lower: [112, 0, -82],
      hand: [38, -10, 0],
    };
    const tipped: IAutoMovieMotionHumanArmClearance.IArm = {
      ...poised,
      hand: [46, -10, 0],
    };
    const at = arm.place(base);
    const before = at(arm.encode(poised));
    const cue = armPlannerAuthored.wristSite(arm, base, tipped);
    const site = { ...cue, freedom: { type: "fixed" } } as const;
    const knots = [0, 0.3, 0.6, 0.9, 1.2];
    const problem = (times: readonly number[]): IHumanArmTrajectoryProblem => ({
      body,
      times,
      bases: times.map(() => base),
      arms: [
        {
          side: "right",
          rest: poised,
          guess: tipped,
          sites: times.map((t) => (t >= 0.3 && t <= 0.9 ? site : undefined)),
        },
      ],
      ratio: (t) => Math.min(1, t / 0.3, (1.2 - t) / 0.3),
    });
  
    const solved = requireSolved(problem, knots);
    const play = solved.trajectories[0]!;
    for (const t of [0.3, 0.45, 0.6, 0.75, 0.9]) {
      const tipped = at(arm.encode(play(t)));
      assert.ok(AutoMovieEngineVector3.distance(tipped.wrist, cue.point) <=
          cue.disc + 0.001, `the wrist keeps its cue at ${t} s`);
      assert.ok(qclose(tipped.hand, cue.rotation!, 1e-4) &&
          !qclose(tipped.hand, before.hand, 1e-4), `the wrist turns to the brim at ${t} s`);
    }
    assert.ok(qclose(at(arm.encode(play(1.2))).hand, before.hand), "the wrist returns to its starting attitude");
    assert.deepStrictEqual(armPlannerPlayback(arm.setup, play, solved.state.times), [], "the hat tip preserves joint ranges and smooth joins");
  });
});
