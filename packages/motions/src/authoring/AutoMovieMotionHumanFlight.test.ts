import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineAir,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineMotionBallistic,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidSocket,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanFlightFallen,
  IAutoMovieMotionHumanFlightRotated,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCut,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFlight,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  prepareHumanFlightFeetFirstWaterEntry,
} from "../internal/airborne-motion/prepareHumanFlightFeetFirstWaterEntry";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";
import { toHumanMotionError } from "../internal/human-refusal-diagnostics/toHumanMotionError";
import { JUMP_PUSH_DESCENT } from "../internal/jump/JUMP_PUSH_DESCENT";
import { jumpLandingHeading } from "../internal/jump/jumpLandingHeading";
import { ZERO } from "../internal/reference-frames/ZERO";
import { prepareHumanBeneathObservation } from "../internal/reference-frames/prepareHumanBeneathObservation";
import { makeRng } from "../internal/test/motions/authoring/makeRng";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * Pins Flight's terminal descent, timed inflation and touchdown.
 *
 * Scenarios:
 * 1. Measure still-air free falls short of and near terminal speed.
 * 2. Measure a high fall with a canopy and place its opening, inflation and
 *    touchdown in a delayed phase window with authored body keys.
 * 3. Refuse a missed target, insufficient inflation height and an off-clock
 *    canopy opening.
 *
 */
describe("fall", () => {
  test("Pins Flight's terminal descent, timed inflation and touchdown", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const g: number = AutoMovieEngineGravity.STANDARD;
    const areaPerAcceleration: number = (2 * body.massModel.mass * g) / AutoMovieEngineAir.DENSITY;
    const terminal: number = 50;
    const canopyTerminal: number = 6;
    const drag: number = areaPerAcceleration / terminal ** 2;
    const short: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { at: { x: 3, y: 20, z: -2 } },
    );
    const high: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { at: { x: 3, y: 2400, z: -2 } },
    );
    const near: IAutoMovieMotionHumanFlightFallen = requireHumanValidation(
      AutoMovieMotionHumanFlight.measureFall(short, { drag }),
    );
    const far: IAutoMovieMotionHumanFlightFallen = requireHumanValidation(
      AutoMovieMotionHumanFlight.measureFall(high, { drag }),
    );
    const shortDrop: number = short.entry.posture.root.y;
    const highDrop: number = high.entry.posture.root.y;
    const shortSpeed: number = terminal * Math.sqrt(-Math.expm1((-2 * g * shortDrop) / terminal ** 2));
    assert.ok(near.speed < far.speed && far.speed <= terminal &&
      nclose(near.speed, shortSpeed, 1e-8) && nclose(far.terminal, terminal, 1e-12) && nclose(far.speed, terminal, 1e-5), "the fall approaches √(g/k) from below");
    assert.deepEqual(far.open, far.land, "without a canopy the measure aliases opening to touchdown");

    const inflation: number = 1.2;
    const height: number = 120;
    const canopy: IAutoMovieMotionHumanFlight.ICanopy = {
      height,
      drag: areaPerAcceleration / canopyTerminal ** 2,
      inflation,
    };
    const measured: IAutoMovieMotionHumanFlightFallen = requireHumanValidation(
      AutoMovieMotionHumanFlight.measureFall(high, { drag, canopy }),
    );
    const expectedOpen: number = (terminal / g) * Math.acosh(Math.exp((g * (highDrop - height)) / terminal ** 2));
    assert.ok(nclose(measured.open, expectedOpen, 1e-8) &&
      nclose(measured.speed, canopyTerminal, 1e-5) && measured.land > measured.open + inflation, "opens at the requested height and settles to the canopy's speed");

    const lead: number = 0.25;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "exit" | "deploy" | "full"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(high, {
      phases: [
        { name: "wait", length: lead, fixed: true, event: false },
        { name: "exit", length: measured.open, fixed: true, event: false },
        { name: "deploy", length: inflation, fixed: true, event: false },
        {
          name: "full",
          length: measured.land - measured.open - inflation,
          fixed: true,
          event: false,
        },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.fall(
      high,
      {
        phases,
        start: "exit",
        open: "deploy",
        end: "end",
        drag,
        canopy,
        keys: [
          {
            time: "deploy",
            posture: {
              yaw: 25,
              pitch: 0,
              roll: 0,
              lift: 0,
              joints: { leftLowerArm: [35, 0, 0] },
            },
          },
          {
            time: "full",
            stop: true,
            posture: {
              yaw: 50,
              pitch: 0,
              roll: 0,
              lift: 0,
              joints: { leftLowerArm: [80, 0, 0] },
            },
          },
        ],
      },
    ));
    const opened: number = phases.time("deploy");
    const full: number = phases.time("full");
    const touchdown: number = phases.end;
    assert.deepEqual(part.events.map((event): string => event.name), ["opened", "inflated", "touchdown"], "the fall has three events");
    assert.ok(nclose(part.events[0]!.time, opened, 1e-12) &&
      nclose(part.events[1]!.time, full, 1e-12) && nclose(part.events[2]!.time, touchdown, 1e-12), "events use the delayed action clock");
    assert.deepEqual([part.ends?.kind, part.contacts.length], ["airborne", 0], "touchdown leaves landing support to the next part");
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(high, {
        phases,
        base: part,
        parts: [],
      })),
    );
    const posture = (t: number): IAutoMovieMotionHumanPosture => read(
      t,
      [],
      undefined,
      high.entry.posture,
    );
    const y = (t: number): number => posture(t).root.y;
    const d: number = 1e-4;
    const beforeOpen: number = (y(opened - d) - y(opened)) / d;
    const afterOpen: number = (y(opened) - y(opened + d)) / d;
    const beforeFull: number = (y(full - d) - y(full)) / d;
    const afterFull: number = (y(full) - y(full + d)) / d;
    const earliestSlowdown: number = canopyTerminal *
      ((terminal / canopyTerminal + Math.tanh(g * inflation / canopyTerminal)) /
        (1 + terminal / canopyTerminal * Math.tanh(g * inflation / canopyTerminal)));
    assert.ok(nclose(y(opened), height, 0.001) &&
      nclose(beforeOpen, afterOpen, 0.01) && nclose(beforeOpen, terminal, 0.01) &&
      nclose(beforeFull, afterFull, 0.01) && beforeFull > earliestSlowdown && beforeFull < beforeOpen, "the drag ramp preserves speed at both boundaries and slows the fall gradually");
    assert.ok(nclose(y(touchdown - d), canopyTerminal * d, 0.001) &&
      nclose((y(touchdown - 2 * d) - y(touchdown - d)) / d, measured.speed, 0.01), "the displayed fall meets the ground at the measured speed");
    assert.ok(nclose(posture(opened).yaw, 25, 1e-8) &&
      nclose(posture(full).joints.leftLowerArm![0], 80, 1e-8) && nclose(posture(touchdown - d).yaw, 50, 1e-8), "whole-body keys span the transition and hold until touchdown");

    const missed: IAutoMovieMotionHumanFlight.IFallMeasure = AutoMovieMotionHumanFlight.measureFall(
      high,
      {
        drag,
        land: {
          type: "world",
          transform: {
            position: { x: 4, y: 0, z: -2 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
      },
    );
    const tooLow: IAutoMovieMotionHumanFlight.IFallMeasure = AutoMovieMotionHumanFlight.measureFall(
      high,
      { drag, canopy: { ...canopy, height: 1 } },
    );
    assert.ok(!missed.success && missed.errors[0]?.kind === "reach" && missed.errors[0]?.path === "land" &&
      !tooLow.success && tooLow.errors[0]?.kind === "parameter" && tooLow.errors[0]?.path === "canopy.height", "measure returns the landing miss and low-opening refusals");
    const badOpen = readMotionFinding(AutoMovieMotionHumanFlight.fall(high, {
          phases,
          start: "exit",
          open: "full",
          end: "end",
          drag,
          canopy,
        }));
    assert.deepEqual([badOpen?.kind, badOpen?.path], ["parameter", "open"], "fall refuses an opening named at the full-inflation instant");
  });
});

/**
 * The flight owner solves a ballistic take-off in closed form and moves the
 * root along its parabola.
 *
 * Scenarios:
 *
 * 1. `solve` with an apex: the vertical speed reaches exactly the apex
 *    (`vy² / 2g`), and the projectile arrives on descent or right at the apex.
 *    A body-relative apex uses the thigh and shank's combined length.
 * 2. `solve` with a time: the projectile arrives at `end` after exactly that
 *    time.
 * 3. `solve` refuses neither or both of apex and time and a non-positive one
 *    with `parameter`, and an apex below the rise with `reach`.
 * 4. `arc` leaves its take-off point with the declared rate and descends at
 *    the rate given by gravity. Its peak is at `vy / g`. Zero gravity coasts.
 * 5. `arc` records zero momentum-carrying flights,
 *    emits `land` at `end` only with `land`, refuses a landing it misses by
 *    more than a centimetre, and refuses an end before the take-off and a
 *    negative gravity. Without a velocity, it solves the projectile from the
 *    posture before it at take-off to where that posture holds the root at
 *    `end`.
 * 6. The inherited attitude includes a short keyed turn and return. A jump
 *    during the arc is refused. At the end the landing takes over, even when
 *    the arc spans adjacent representable seconds.
 * 7. Two reads of the same second agree exactly in either order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the closed forms, the refusals, the flight record and sample order.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the owner's solves and parts and evaluates their prepared postures and refusals.
 * @evidence contracts/development/testing.md#independent-expectations Positions and rates follow the drag-free projectile equations. The rotation hits its authored yaw at a named key. The interior jump exceeds the angular bound on either side of any continuous curve.
 */
describe("flight", () => {
  test("The flight owner solves a ballistic take-off in closed form and moves the root along its parabola", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: 0, z: 0 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          joints: body.relaxed,
          limbs: {},
        },
      },
    );
    const g: number = AutoMovieEngineGravity.STANDARD;
    const world = (position: IAutoMovieVector3): IAutoMovieMotionFrameTarget => ({
      type: "world",
      transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    });
    const projectile = (
      from: IAutoMovieVector3,
      v: IAutoMovieVector3,
      t: number,
    ): IAutoMovieVector3 => ({
      x: from.x + v.x * t,
      y: from.y + v.y * t - (g * t * t) / 2,
      z: from.z + v.z * t,
    });

    // 1 and 2: seeded pairs of points, each solved by apex and by time.
    const rng: () => number = makeRng(4331);
    let apexHolds: boolean = true;
    let timeHolds: boolean = true;
    for (let i: number = 0; i < 16; ++i) {
      const from: IAutoMovieVector3 = {
        x: rng() * 4 - 2,
        y: 0.8 + rng() * 0.6,
        z: rng() * 4 - 2,
      };
      const to: IAutoMovieVector3 = {
        x: rng() * 4 - 2,
        y: 0.5 + rng() * 2.6,
        z: rng() * 4 - 2,
      };
      const apex: number = Math.max(0, to.y - from.y) + 0.05 + rng() * 0.8;
      const byApex: IAutoMovieMotionHumanFlight.ISolved =
        requireMotionValue(AutoMovieMotionHumanFlight.solve(context, {
          start: world(from),
          end: world(to),
          apex,
        }));
      apexHolds &&=
        byApex.velocity.y - g * byApex.duration < 0 &&
        nclose((byApex.velocity.y * byApex.velocity.y) / (2 * g), apex, 1e-9) &&
        vclose(projectile(from, byApex.velocity, byApex.duration), to, 1e-9);
      const seconds: number = 0.3 + rng() * 0.9;
      const byTime: IAutoMovieMotionHumanFlight.ISolved =
        requireMotionValue(AutoMovieMotionHumanFlight.solve(context, {
          start: world(from),
          end: world(to),
          duration: seconds,
        }));
      timeHolds &&=
        nclose(byTime.duration, seconds, 1e-12) &&
        vclose(projectile(from, byTime.velocity, seconds), to, 1e-9);
    }
    assert.ok(apexHolds, "an apex-solved flight peaks at the apex and arrives at the target");
    assert.ok(timeHolds, "a time-solved flight arrives at the target after that time");

    // 3: the solve's refusals.
    function refusal(build: () => IAutoMovieResult<unknown, IAutoMovieMotionError>): readonly [string, string] {
      const finding = readMotionFinding(build());
      return [finding.kind, finding.path];
    }
    const low: IAutoMovieMotionFrameTarget = world({ x: 0, y: 1, z: 0 });
    const hop: IAutoMovieMotionHumanFlight.ISolved = requireMotionValue(AutoMovieMotionHumanFlight.solve(
      context,
      {
        start: low,
        end: low,
        apex: { type: "leg-length", share: 0.25 },
      },
    ));
    const measuredApex: number = (body.measure.thigh + body.measure.shank) / 4;
    assert.ok(nclose(hop.velocity.y ** 2 / (2 * g), measuredApex, 1e-12) &&
        nclose(hop.duration, 2 * hop.velocity.y / g, 1e-12), "a leg-scaled hop rises a quarter of the thigh and shank length");
    const rim: IAutoMovieMotionFrameTarget = world({ x: 0, y: 3.05, z: 1 });
    const atApex: IAutoMovieMotionHumanFlight.ISolved =
      requireMotionValue(AutoMovieMotionHumanFlight.solve(context, {
        start: low,
        end: rim,
        apex: 3.05 - 1,
      }));
    assert.ok(nclose(atApex.velocity.y - g * atApex.duration, 0, 1e-12) &&
        vclose(
          projectile({ x: 0, y: 1, z: 0 }, atApex.velocity, atApex.duration),
          { x: 0, y: 3.05, z: 1 },
          1e-12,
        ), "an arrival at the apex occurs at zero vertical speed");
    assert.deepEqual([
        refusal(() =>
          AutoMovieMotionHumanFlight.solve(context, { start: low, end: rim }),
        ),
        refusal(() =>
          AutoMovieMotionHumanFlight.solve(context, {
            start: low,
            end: rim,
            apex: 3,
            duration: 1,
          }),
        ),
        refusal(() =>
          AutoMovieMotionHumanFlight.solve(context, {
            start: low,
            end: rim,
            duration: 0,
          }),
        ),
        refusal(() =>
          AutoMovieMotionHumanFlight.solve(context, {
            start: low,
            end: rim,
            apex: 1,
          }),
        ),
      ], [
        ["parameter", "apex"],
        ["parameter", "apex"],
        ["parameter", "seconds"],
        ["reach", "apex"],
      ], "solve refuses neither or both, a non-positive value and an apex below the rise");

    // 4: the arc's root.
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "wait", length: 0.25, fixed: true, event: false },
          { name: "airborne", length: 0.04, fixed: true },
          { name: "turn", length: 0.04, fixed: true },
          { name: "crest", length: 0.04, fixed: true },
          { name: "square", length: 0.48 - Number.EPSILON / 2, fixed: true },
          { name: "arrival", length: Number.EPSILON / 2, fixed: true },
          { name: "contact", length: 0.2, fixed: true },
          { name: "release", length: 0.4, fixed: true },
        ],
      }));
    const start: number = phases.time("airborne");
    const contact: number = phases.time("contact");
    const velocity: IAutoMovieVector3 = { x: 0.4, y: 2.2, z: 1.1 };
    function prepared(
      base: IAutoMovieMotionHumanPreparedPart,
      parts: readonly IAutoMovieMotionHumanPreparedPart[] = [],
    ): (time: number) => IAutoMovieMotionHumanPosture {
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts }));
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number): IAutoMovieMotionHumanPosture =>
        read(time, [], ["root"], entry);
    }
    const arc: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.arc(
      context,
      { phases, start: "airborne", end: "contact", velocity },
    ));
    const fly: (time: number) => IAutoMovieMotionHumanPosture = prepared(arc);
    const root = (time: number): IAutoMovieVector3 => fly(time).root;
    const peak: number = start + velocity.y / g;
    const h: number = 0.1;
    const step: number = 0.001;
    const beforeEnd: number = contact - step;
    const peakHeight: number = entry.root.y + velocity.y ** 2 / (2 * g);
    const launch: IAutoMovieVector3 = root(start);
    const early: IAutoMovieVector3 = root(peak);
    const late: IAutoMovieVector3 = root(beforeEnd);
    assert.ok(vclose(launch, entry.root, 0) &&
        vclose(late, projectile(entry.root, velocity, beforeEnd - start), 1e-12) &&
        nclose(early.y, peakHeight, 1e-12) &&
        nclose(root(peak - h).y, peakHeight - (g * h * h) / 2, 1e-12) &&
        nclose(root(peak + h).y, peakHeight - (g * h * h) / 2, 1e-12), "the root leaves its place and rides the parabola, level at vy / g");
    // A centered difference gives the exact midpoint rate of a quadratic.
    const launchRate: number = (root(start + 2 * step).y - launch.y) / (2 * step);
    const arrivalRate: number =
      (late.y - root(contact - 3 * step).y) / (2 * step);
    assert.ok(nclose(launchRate, velocity.y - g * step, 1e-10) &&
        nclose(arrivalRate, velocity.y - g * (contact - start - 2 * step), 1e-10), "gravity sets the vertical rate at take-off and just before landing");
    const coast: (time: number) => IAutoMovieMotionHumanPosture = prepared(
      requireMotionValue(AutoMovieMotionHumanFlight.arc(context, {
        phases,
        start: "airborne",
        end: "contact",
        velocity,
        gravity: 0,
      })),
    );
    assert.ok(vclose(
        coast(beforeEnd).root,
        AutoMovieEngineVector3.add(
          entry.root,
          AutoMovieEngineVector3.scale(velocity, beforeEnd - start),
        ),
        1e-12,
      ), "zero gravity coasts on a straight line");

    // 5: the flight record, the landing and the arc's refusals.
    assert.deepEqual(arc.flights, 0, "the arc records zero momentum-carrying flights");
    const landed: IAutoMovieVector3 = projectile(
      entry.root,
      velocity,
      contact - start,
    );
    const landing: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanFlight.arc(context, {
        phases,
        start: "airborne",
        end: "contact",
        velocity,
        land: world(landed),
      }));
    assert.ok(arc.events.length === 0 &&
        landing.events.length === 1 &&
        landing.events[0]!.name === "land" &&
        nclose(landing.events[0]!.time, contact, 1e-12), "a met landing emits land at the arc's end; none without one");
    assert.deepEqual([
        refusal(() =>
          AutoMovieMotionHumanFlight.arc(context, {
            phases,
            start: "airborne",
            end: "contact",
            velocity,
            land: world({ ...landed, y: landed.y + 0.05 }),
          }),
        ),
        refusal(() =>
          AutoMovieMotionHumanFlight.arc(context, {
            phases,
            start: "contact",
            end: "airborne",
            velocity,
          }),
        ),
        refusal(() =>
          AutoMovieMotionHumanFlight.arc(context, {
            phases,
            start: "airborne",
            end: "contact",
            velocity,
            gravity: -1,
          }),
        ),
      ], [
        ["reach", "land"],
        ["parameter", "to"],
        ["parameter", "gravity"],
      ], "the arc refuses a missed landing, an end before take-off and negative gravity");

    // 5b: without a velocity, the arc flies from the posture before it at
    // take-off to where that posture holds the root at its end (a hang base's
    // stance on the rim), the projectile through both.
    const caught: IAutoMovieVector3 = AutoMovieEngineVector3.add(entry.root, {
      x: 0.3,
      y: 1.1,
      z: 0.6,
    });
    const span: number = contact - start;
    const carried: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanFlight.arc(context, {
        phases,
        start: "airborne",
        end: "release",
        gravity: 0,
        velocity: AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.subtract(caught, entry.root),
          1 / span,
        ),
      }));
    const meeting: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanFlight.arc(
        AutoMovieMotionHumanAuthoring.over(context, [carried]),
        { phases, start: "airborne", end: "contact" },
      ));
    const between: (time: number) => IAutoMovieMotionHumanPosture = prepared(
      carried,
      [meeting],
    );
    const solved: IAutoMovieVector3 = {
      x: (caught.x - entry.root.x) / span,
      y: (caught.y - entry.root.y + (g * span * span) / 2) / span,
      z: (caught.z - entry.root.z) / span,
    };
    assert.ok(vclose(between(contact).root, caught, 1e-12) &&
        vclose(
          between(beforeEnd).root,
          projectile(entry.root, solved, beforeEnd - start),
          1e-12,
        ) &&
        vclose(
          between(start + span / 3).root,
          projectile(entry.root, solved, span / 3),
          1e-12,
        ), "an arc without a velocity meets the posture before it at its end");

    // 6: the turn rests again before the first quarter point of the arc.
    const yaw: number = 8;
    const facing: (angle: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    const forward: IAutoMovieQuaternion = facing(0);
    const turned: IAutoMovieQuaternion = facing(yaw);
    const narrow: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(
      context,
      {
        phases,
        frame: "world",
        keys: [
          { time: "turn", root: { position: entry.root, rotation: forward } },
          { time: "crest", root: { position: entry.root, rotation: turned } },
          { time: "square", root: { position: entry.root, rotation: forward } },
        ],
      },
    ));
    const inherited: (time: number) => IAutoMovieMotionHumanPosture = prepared(
      requireMotionValue(AutoMovieMotionHumanFlight.arc(
        AutoMovieMotionHumanAuthoring.over(context, [narrow]),
        { phases, start: "airborne", end: "contact", velocity },
      )),
    );
    const angleTolerance: number = AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE;
    assert.ok(nclose(inherited(phases.time("crest")).yaw, yaw, angleTolerance) &&
        nclose(inherited(start + span / 4).yaw, 0, angleTolerance), "a short turn between the arc's initial probes keeps its keyed yaw");
    const touchdown: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanPose.root(context, {
        phases,
        frame: "world",
        keys: [
          { time: "contact", root: { position: entry.root, rotation: turned } },
          { time: "end", root: { position: entry.root, rotation: turned } },
        ],
      }));
    const jumped: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [touchdown]);
    const ending: (time: number) => IAutoMovieMotionHumanPosture = prepared(
      touchdown,
      [
        requireMotionValue(AutoMovieMotionHumanFlight.arc(jumped, {
          phases,
          start: "airborne",
          end: "contact",
          velocity,
        })),
      ],
    );
    assert.ok(nclose(ending(beforeEnd).yaw, 0, angleTolerance) &&
        nclose(ending(contact).yaw, yaw, angleTolerance), "the arc hands the attitude over to the landing at its declared second");
    const arrival: number = phases.time("arrival");
    const lastStep: (time: number) => IAutoMovieMotionHumanPosture = prepared(
      touchdown,
      [
        requireMotionValue(AutoMovieMotionHumanFlight.arc(jumped, {
          phases,
          start: "arrival",
          end: "contact",
          velocity,
        })),
      ],
    );
    assert.ok(nclose(contact - arrival, Number.EPSILON / 2, 0) &&
        nclose(lastStep(arrival).yaw, 0, angleTolerance) &&
        nclose(lastStep(contact).yaw, yaw, angleTolerance), "probes rounded to the end of a one-step arc check the incoming yaw");
    assert.deepEqual(refusal(() =>
        AutoMovieMotionHumanFlight.arc(jumped, {
          phases,
          start: "airborne",
          end: "release",
          velocity,
        }),
      ), ["parameter", "to"], "an attitude jump inside the arc cannot meet the angular bound");

    // 7: replay the same two seconds in the reverse order.
    assert.ok(vclose(root(beforeEnd), late, 0) && vclose(root(peak), early, 0), "reads agree exactly whatever the sample order");
  });
});

/**
 * Pins the tail of a moving release and its splice into a hands-first entry.
 *
 * Scenarios:
 * 1. The authored pre-flight movement displaces the release from the entry pose.
 * 2. Dry shape changes keep the ballistic hip path and meet immersion on the
 *    same displayed limb positions and hip rate.
 * 3. A line-up at or after the water crossing is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the release, dry flight and fixed-shape seam.
 * @evidence contracts/development/testing.md#behavioral-verification The exported Flight commands build the dry and immersed parts and public playback reads their displayed pose.
 * @evidence contracts/development/testing.md#independent-expectations Authored velocity and gravitational acceleration independently predict the incoming hip trajectory, while rig FK observes the seam's wrists and ankles.
 */
describe("flight dive lineup", () => {
  test("Pins the tail of a moving release and its splice into a hands-first entry", async () => {
    const body = await humanFixtureBody("m-average");
    const height: number = 2.7;
    const water: number = 0;
    const context = motionActionContext(
      body,
      {},
      { at: { x: 0, y: height, z: 0 } },
    );
    const release: number = 0.32;
    const gravity: number = 8;
    const velocity: IAutoMovieVector3 = { x: 0.75, y: 1.65, z: 1.1 };
    const before: IAutoMovieMotionHumanPhases<"start" | "end" | "push" | "air"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "push", length: release, fixed: true, event: false },
        { name: "air", length: 1, fixed: true, event: false },
      ],
    }));
    const origin: IAutoMovieVector3 = context.entry.posture.root;
    const lifted: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      origin,
      velocity,
      release,
    );
    const rotation = AutoMovieEngineQuaternion.identity();
    const launch: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(context, {
      frame: "world",
      phases: before,
      keys: [
        { time: "start", root: { position: origin, rotation }, velocity },
        { time: "air", root: { position: lifted, rotation }, velocity },
      ],
    }));
    const shape: IAutoMovieMotionHumanPosture = {
      ...context.entry.posture,
      pitch: 176,
      joints: {
        leftUpperArm: [173, 7, 0],
        rightUpperArm: [173, 7, 0],
        leftLowerArm: [13, 0, 0],
        rightLowerArm: [5, 0, 0],
      },
      limbs: {},
    };
    const { entry, prepareLineup } = requireMotionValue(AutoMovieMotionHumanFlight.prepareDive(
      AutoMovieMotionHumanAuthoring.over(context, [launch]),
      { support: { kind: "ground", height }, water, shape, release, gravity },
    ));
    const line: number = entry.time - 0.15;
    const stop: number = entry.time + 0.8;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "launch" | "gather" | "lined" | "water" | "stopped"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "launch", length: release, fixed: true, event: false },
        { name: "gather", length: line - release, fixed: true, event: false },
        { name: "lined", length: 0.15, fixed: true, event: false },
        { name: "water", length: 0.8, fixed: true, event: false },
        { name: "stopped", length: 0.1, fixed: true, event: false },
      ],
    }));
    const dry = requireMotionValue(prepareLineup({ phases, end: "lined" }));
    const wet = requireMotionValue(entry.prepareImmersion({
      phases,
      start: "lined",
      stop: "stopped",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: launch,
      parts: [dry, wet],
    }));
    const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = (t: number): IAutoMovieResolvedBones => body.poseResolution.resolveMap(
      display(sample(t, [], undefined, context.entry.posture)),
    );
    const hips = (t: number): IAutoMovieVector3 => bones(
      t,
    )[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const d: number = 0.0001;
    const hipStart: IAutoMovieVector3 = hips(release);
    const hipEnd: IAutoMovieVector3 = hips(line);
    const duration: number = line - release;
    assert.ok((
      vclose(hipStart, AutoMovieEngineVector3.addScaled(hips(0), velocity, release), 0.00001) &&
      vclose(hipEnd, AutoMovieEngineVector3.add(hipStart, { x: velocity.x * duration, y: velocity.y * duration - gravity * duration ** 2 / 2, z: velocity.z * duration }), 0.00001) &&
      vclose(AutoMovieEngineVector3.scale(AutoMovieEngineVector3.subtract(hips(line + d), hips(line - d)), 0.5 / d), { ...velocity, y: velocity.y - gravity * duration }, 0.002)
    ), "release uses the displayed pre-flight translation and exits ballistically");
    const previous: IAutoMovieResolvedBones = bones(line - d);
    const lined: IAutoMovieResolvedBones = bones(line);
    const wrist = AutoMovieEngineBoneIndex[entry.hand];
    assert.ok((
      [AutoMovieEngineBoneIndex.leftFoot, AutoMovieEngineBoneIndex.rightFoot, AutoMovieEngineBoneIndex.leftHand, AutoMovieEngineBoneIndex.rightHand].every((bone): boolean =>
        vclose(previous[bone]!.worldPosition, lined[bone]!.worldPosition, 0.002)) &&
      lined[wrist]!.worldPosition.y > water &&
      nclose(bones(entry.time)[wrist]!.worldPosition.y, water, 0.00001) && nclose(phases.time("stopped"), stop, 1e-10)
    ), "the terminal shape and leading wrist are shared with immersion");
    assert.ok(readMotionFinding(prepareLineup({ phases, end: "stopped" })), "a wet line-up is refused");
  });
});

/**
 * Pins the displayed dry-to-immersed seam of a feet-first water entry.
 *
 * Scenarios:
 * 1. A moving launch over a named support reaches the water with the right foot.
 * 2. The dry keys and terminal flight meet on the same action clock, and the
 *    entry and stop preserve the expected one-sided rates.
 * 3. A shallow stop, a late line-up, a tilted launch and drift outside the patch are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the placed release, shared contact clock and finite-patch refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public Flight command and samples the composed display on a stored body.
 * @evidence contracts/development/testing.md#independent-expectations The displayed shape offset and constant-acceleration equations locate the contact and stop within ten micrometres, while one-sided differences check their rates within one millimetre per second.
 */
describe("flight feet first immersion", () => {
  const FEET = [
    "heelLeft",
    "soleLeft",
    "ballLeft",
    "toeLeft",
    "heelRight",
    "soleRight",
    "ballRight",
    "toeRight",
  ] as const;

  const BONES = [
    "hips",
    "head",
    "leftHand",
    "rightHand",
    "leftFoot",
    "rightFoot",
  ] as const;

  test("Pins the displayed dry-to-immersed seam of a feet-first water entry", async () => {
    const body = await humanFixtureBody("m-average");
    const height: number = 3.2;
    const surface: number = 0.25;
    const offset: number = 6.375;
    const release: number = 0.32;
    const gravity: number = 8;
    const velocity: IAutoMovieVector3 = { x: 0.6, y: 1.25, z: 1.05 };
    const reads: number[] = [];
    const frame: IAutoMovieRigidTransform = {
      position: { x: 0, y: height, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const board: IAutoMovieMotionHumanProp = {
      subject: "board",
      frame,
      points: {
        deck: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
      },
      motion: (t: number): IAutoMovieRigidTransform => {
        reads.push(t);
        return frame;
      },
    };
    const support: IAutoMovieMotionHumanFlight.IFeetFirstWaterEntry["support"] = {
      kind: "prop",
      subject: "board",
      point: "deck",
    };
    const context = motionActionContext(
      body,
      {},
      {
        at: frame.position,
        offset,
        props: [board],
        supports: [
          { part: "leftFoot", kind: "plant", support },
          { part: "rightFoot", kind: "plant", support },
        ],
      },
    );
    const preflight: IAutoMovieMotionHumanPhases<"start" | "end" | "push" | "air"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "push", length: release, fixed: true, event: false },
        { name: "air", length: 1, fixed: true, event: false },
      ],
    }));
    const root: IAutoMovieVector3 = context.entry.posture.root;
    const releaseRoot: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      root,
      velocity,
      release,
    );
    const launch: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(
      context,
      {
        phases: preflight,
        frame: "world",
        keys: [
          {
            time: "start",
            root: { position: root, rotation: frame.rotation },
            velocity,
          },
          {
            time: "air",
            root: { position: releaseRoot, rotation: frame.rotation },
            velocity,
          },
        ],
      },
    ));
    const beneath: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(
      context,
      [launch],
    );
    const shape: IAutoMovieMotionHumanPosture = {
      ...context.entry.posture,
      joints: { leftUpperLeg: [30, 0, 0], leftLowerLeg: [75, 0, 0] },
      limbs: {},
    };
    const props: IAutoMovieMotionHumanFlight.IFeetFirstWaterEntry = {
      support,
      release,
      gravity,
      shape,
      water: { height: surface, x: [-2, 4], z: [-2, 4] },
    };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const hipIndex: number = AutoMovieEngineBoneIndex.hips;
    const placedShape: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(shape),
    );
    const shapeMarkers: IAutoMovieVector3[] = markers(placedShape);
    const lowest: number = Math.min(...shapeMarkers.map((marker) => marker.y));
    const highest: number = Math.max(...shapeMarkers.map((marker) => marker.y));
    const releaseHips: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      body.poseResolution.resolveMap(context.entry.pose)[hipIndex]!.worldPosition,
      velocity,
      release,
    );
    const drop: number = releaseHips.y + lowest - placedShape[hipIndex]!.worldPosition.y - surface;
    const duration: number = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * gravity * drop)) / gravity;
    const entryVelocity: IAutoMovieVector3 = {
      ...velocity,
      y: velocity.y - gravity * duration,
    };
    const braking: number = (2 * (highest - lowest + 0.25)) / -entryVelocity.y;
    const tolerance: number = 0.00001;
    reads.length = 0;
    const prepared = requireMotionValue(AutoMovieMotionHumanFlight.prepareFeetFirstWaterEntry(
      beneath,
      props,
    ));
    const { entry } = prepared;
    const line: number = release + duration / 2;
    const key: number = release + (line - release) / 2;
    const late: number = entry.time - 0.001;
    const shallow: number = entry.time + braking / 3;
    const stop: number = entry.time + braking;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "launch" | "shape" | "shapeKey" | "lined" | "late" | "shallow" | "stopped"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "launch", length: release, fixed: true, event: false },
        { name: "shape", length: key - release, fixed: true, event: false },
        { name: "shapeKey", length: line - key, fixed: true, event: false },
        { name: "lined", length: late - line, fixed: true, event: false },
        { name: "late", length: shallow - late, fixed: true, event: false },
        { name: "shallow", length: stop - shallow, fixed: true, event: false },
        { name: "stopped", length: 0.2, fixed: true, event: false },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepared.prepareImmersion({
      phases,
      start: "lined",
      stop: "stopped",
      keys: [{ time: "shapeKey", posture: shape }],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: launch,
        parts: [part],
        decisive: "waterEntry",
      },
    ));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const atHit: IAutoMovieResolvedBones = bonesAt(entry.time);
    const hipAtHit: IAutoMovieVector3 = atHit[hipIndex]!.worldPosition;
    const socketAtHit: IAutoMovieVector3 = socket(atHit, entry.socket);
    assert.ok((
      entry.foot === "rightFoot" &&
      nclose(entry.time, release + duration, tolerance) &&
      nclose(socketAtHit.y, surface, tolerance) &&
      vclose(socketAtHit, entry.point, tolerance) &&
      vclose(hipAtHit, flightHips(entry.time), tolerance) &&
      vclose(entry.velocity, entryVelocity, tolerance) &&
      markers(atHit).every((marker) => marker.y >= surface - tolerance)
    ), "the displayed right foot leads the marker crossing");

    const dt: number = 0.00001;
    const lined: number = phases.time("lined");
    const beforeLine: IAutoMovieResolvedBones = bonesAt(lined - dt);
    const atLine: IAutoMovieResolvedBones = bonesAt(lined);
    const lineVelocity: IAutoMovieVector3 = {
      ...velocity,
      y: velocity.y - gravity * (lined - release),
    };
    const linedMarkers: IAutoMovieVector3[] = markers(atLine);
    const beforeHit: IAutoMovieResolvedBones = bonesAt(entry.time - dt);
    const afterHit: IAutoMovieResolvedBones = bonesAt(entry.time + dt);
    assert.ok((
      vclose(bonesAt(release)[hipIndex]!.worldPosition, releaseHips, tolerance) &&
      vclose(atLine[hipIndex]!.worldPosition, flightHips(lined), tolerance) &&
      vclose(rate(beforeLine[hipIndex]!.worldPosition, atLine[hipIndex]!.worldPosition), lineVelocity, 0.001) &&
      vclose(rate(atLine[hipIndex]!.worldPosition, bonesAt(lined + dt)[hipIndex]!.worldPosition), lineVelocity, 0.001) &&
      markers(beforeLine).every((marker, i) => (
        marker.y > surface && vclose(marker, linedMarkers[i]!, 0.001)
      )) &&
      markers(beforeHit).every((marker) => marker.y > surface) &&
      socket(afterHit, entry.socket).y < surface &&
      vclose(rate(socket(beforeHit, entry.socket), socketAtHit), entryVelocity, 0.001) &&
      vclose(rate(socketAtHit, socket(afterHit, entry.socket)), entryVelocity, 0.001) &&
      vclose(rate(hipAtHit, afterHit[hipIndex]!.worldPosition), entryVelocity, 0.001)
    ), "the dry keys join the held shape and retain the entry tangent");

    const stopped: IAutoMovieResolvedBones = bonesAt(phases.time("stopped"));
    const held: IAutoMovieResolvedBones = bonesAt(stop + 0.1);
    const stoppedMarkers: IAutoMovieVector3[] = markers(stopped);
    const heldMarkers: IAutoMovieVector3[] = markers(held);
    const mid: IAutoMovieVector3 = bonesAt(
      entry.time + braking / 2,
    )[hipIndex]!.worldPosition;
    assert.ok((
      vclose(mid, AutoMovieEngineVector3.addScaled(hipAtHit, entryVelocity, (3 * braking) / 8), tolerance) &&
      vclose(stopped[hipIndex]!.worldPosition, AutoMovieEngineVector3.addScaled(hipAtHit, entryVelocity, braking / 2), tolerance) &&
      vclose(rate(bonesAt(stop - dt)[hipIndex]!.worldPosition, stopped[hipIndex]!.worldPosition), { x: 0, y: 0, z: 0 }, 0.001) &&
      stoppedMarkers.every((marker, i) =>
        marker.y < surface && marker.x >= -2 && marker.x <= 4 &&
        marker.z >= -2 && marker.z <= 4 && vclose(marker, heldMarkers[i]!, tolerance),
      )
    ), "braking stops and holds all fourteen markers within the patch");
    const entryEvents = motion.events.filter(
      (event) => event.name === "waterEntry",
    );
    assert.ok((
      entryEvents.length === 1 && entryEvents[0]!.time === entry.time &&
      motion.events.some((event) => event.name === "lineup" && event.time === lined) &&
      motion.events.some((event) => event.name === "immersionStopped" && event.time === phases.time("stopped")) &&
      part.flights === 1 && part.ends?.kind === "immersed" &&
      entry.contacts.length === 2 && entry.contacts.every(
        (contact) => contact.start === 0 && nclose(contact.end * entry.time, release, tolerance),
      )
    ), "the composed part publishes the measured crossing and the named stop");
    const tooLate = readMotionFinding(prepared.prepareImmersion({ phases, start: "late", stop: "stopped" }));
    const tooShallow = readMotionFinding(prepared.prepareImmersion({ phases, start: "lined", stop: "shallow" }));
    assert.deepEqual(reads, [offset], "dry and wet admissions do not read the launch support again");
    const maxEntryX: number = Math.max(
      ...markers(atHit).map((marker) => marker.x),
    );
    const narrow = requireMotionValue(AutoMovieMotionHumanFlight.prepareFeetFirstWaterEntry(
      beneath,
      {
        ...props,
        water: {
          ...props.water,
          x: [-2, maxEntryX + entryVelocity.x * braking / 4],
        },
      },
    ));
    const offPatch = readMotionFinding(narrow.prepareImmersion({ phases, start: "lined", stop: "stopped" }));
    const tilted = readMotionFinding(AutoMovieMotionHumanFlight.prepareFeetFirstWaterEntry(beneath, {
        ...props,
        support: {
          kind: "ground",
          frame: {
            position: frame.position,
            rotation: AutoMovieEngineQuaternion.prepareFromEuler()({
              order: "XYZ",
              x: 15,
              y: 0,
              z: 0,
            }),
          },
        },
      }));
    assert.deepEqual([tooLate?.path, tooShallow?.path, offPatch?.path, tilted?.path], ["line-up", "immersion duration", "water", "support"], "infeasible line-up, stop depth, patch and support give typed refusals");

    function bonesAt(t: number): IAutoMovieResolvedBones {
      return body.poseResolution.resolveMap(
        display(read(t, [], undefined, context.entry.posture)),
      );
    }

    function flightHips(t: number): IAutoMovieVector3 {
      const elapsed: number = t - release;
      return {
        x: releaseHips.x + velocity.x * elapsed,
        y: releaseHips.y + velocity.y * elapsed - gravity * elapsed ** 2 / 2,
        z: releaseHips.z + velocity.z * elapsed,
      };
    }

    function markers(bones: IAutoMovieResolvedBones): IAutoMovieVector3[] {
      return [
        ...BONES.map((name) => bones[AutoMovieEngineBoneIndex[name]]!.worldPosition),
        ...FEET.map((name) => socket(bones, name)),
      ];
    }

    function socket(bones: IAutoMovieResolvedBones, name: typeof FEET[number]): IAutoMovieVector3 {
      const site = body.surfaces.sockets[name];
      const bone = bones[AutoMovieEngineBoneIndex[site.bone]]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, site.point),
      );
    }

    function rate(from: IAutoMovieVector3, to: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(to, from),
        1 / dt,
      );
    }
  });
});

/**
 * Pins the first displayed foot marker on a bounded water patch.
 *
 * Scenarios:
 * 1. An asymmetric shape puts the right foot first after a moving release.
 * 2. The key placement and its tangent agree with a uniformly accelerated flight.
 * 3. Inverted shapes, off-patch entry, off-patch stops and insufficient dry
 *    line-up clearance give typed refusals.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the rendered marker, its release and its admissible geometry.
 * @evidence contracts/development/testing.md#behavioral-verification The marker measurement reads a real motion carrier and the displayed posture is resolved independently by the public FK reader.
 * @evidence contracts/development/testing.md#independent-expectations The foot socket's displayed offset and the analytic acceleration predict both the crossing and its tangent.
 */
describe("flight feet first water entry", () => {
  function refusal(run: () => IAutoMovieResult<unknown, IAutoMovieMotionError> | undefined): string {
    const result: IAutoMovieResult<unknown, IAutoMovieMotionError> | undefined = run();
    assert.ok(result, "the measured stage refuses the given input");
    return readMotionFinding(result).path;
  }

  /** Use the engine gate to supply the independent trajectory for the marker stage. */
  const free: Parameters<typeof prepareHumanFlightFeetFirstWaterEntry>[3] = (release, origin, drop, velocity, gravity) => {
    const down: IAutoMovieVector3 = { x: 0, y: -gravity, z: 0 };
    const time: number = release + AutoMovieEngineMotionBallistic.prepareGate(
      down, 0, { centre: { ...origin, y: origin.y - drop }, normal: { x: 0, y: -1, z: 0 }, radius: 100 }, 10,
    )(origin, velocity)!;
    const read = AutoMovieEngineMotionBallistic.prepare({
      origin,
      velocity,
      gravity: down,
      radius: 0,
      start: release,
      end: time,
    }).at;
    const hit = read(time);
    return { success: true, value: {
      time,
      hips: hit.position,
      velocity: hit.velocity,
      hipsAt: (second) => read(second).position,
    } };
  };

  test("Pins the first displayed foot marker on a bounded water patch", async () => {
    const body = await humanFixtureBody("m-average");
    const height: number = 3.2;
    const release: number = 0.32;
    const gravity: number = 8;
    const velocity: IAutoMovieVector3 = { x: 0.6, y: 1.25, z: 1.05 };
    const context = motionActionContext(
      body,
      {},
      { at: { x: 0, y: height, z: 0 } },
    );
    const clock: IAutoMovieMotionHumanPhases<"start" | "end" | "push" | "air"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "push", length: release, fixed: true, event: false },
        { name: "air", length: 1, fixed: true, event: false },
      ],
    }));
    const root: IAutoMovieVector3 = context.entry.posture.root;
    const end: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      root,
      velocity,
      release,
    );
    const rotation = AutoMovieEngineQuaternion.identity();
    const launch: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(context, {
      frame: "world",
      phases: clock,
      keys: [
        { time: "start", root: { position: root, rotation }, velocity },
        { time: "air", root: { position: end, rotation }, velocity },
      ],
    }));
    const below = AutoMovieMotionHumanAuthoring.over(context, [launch]);
    const shape: IAutoMovieMotionHumanPosture = {
      ...context.entry.posture,
      joints: { leftUpperLeg: [30, 0, 0], leftLowerLeg: [75, 0, 0] },
      limbs: {},
    };
    const props = {
      release,
      gravity,
      shape,
      support: { kind: "ground", height },
      water: { height: 0.25, x: [-2, 4], z: [-2, 4] },
    } as const;
    const measured =
      requireMotionValue(prepareHumanFlightFeetFirstWaterEntry(below, props, height, free));
    const { entry } = measured;
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bonesAt = (posture: IAutoMovieMotionHumanPosture): IAutoMovieResolvedBones =>
      body.poseResolution.resolveMap(display(posture));
    const shown: IAutoMovieResolvedBones = bonesAt(entry.posture);
    const model: IAutoMovieResolvedBones = bonesAt(shape);
    const hipIndex: number = AutoMovieEngineBoneIndex.hips;
    const hipAtRelease: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      bonesAt(context.entry.posture)[hipIndex]!.worldPosition,
      velocity,
      release,
    );
    const feet = [
      "heelLeft",
      "soleLeft",
      "ballLeft",
      "toeLeft",
      "heelRight",
      "soleRight",
      "ballRight",
      "toeRight",
    ] as const;
    const soleHeight: number = Math.min(
      ...feet.map((name) => socket(model, name).y),
    );
    const drop: number = hipAtRelease.y + soleHeight - model[hipIndex]!.worldPosition.y - props.water.height;
    const duration: number = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * gravity * drop)) / gravity;
    const tolerance: number = 1e-6;

    assert.ok((
      entry.foot === "rightFoot" &&
      nclose(entry.time, release + duration, tolerance) &&
      nclose(entry.point.y, props.water.height, tolerance) &&
      vclose(entry.point, socket(shown, entry.socket), tolerance) &&
      feet.every((name) => socket(shown, name).y >= props.water.height - tolerance) &&
      feet.slice(0, 4).every((name) => socket(shown, name).y > props.water.height + tolerance)
    ), "the selected right-foot marker is at the first displayed crossing");
    assert.ok((
      nclose(entry.bracket.start, entry.time, tolerance) &&
      nclose(entry.bracket.end, entry.time, tolerance) &&
      vclose(entry.velocity, { ...velocity, y: velocity.y - gravity * duration }, tolerance) &&
      vclose(entry.hips, shown[hipIndex]!.worldPosition, tolerance)
    ), "the crossing has the analytic incoming hip velocity");

    const early: number = release + duration / 2;
    assert.equal(measured.certifyLineup(entry.hipsAt(early), early), undefined);
    assert.deepEqual(refusal(() => measured.certifyLineup(entry.hips, entry.time)), "line-up", "a late dry line-up is refused");
    assert.deepEqual(refusal(() =>
        prepareHumanFlightFeetFirstWaterEntry(
          below,
          { ...props, shape: { ...shape, pitch: 180 } },
          height,
          free,
        ),
      ), "shape", "an inverted posture cannot qualify as feet first");
    assert.deepEqual(refusal(() =>
        prepareHumanFlightFeetFirstWaterEntry(
          below,
          { ...props, water: { ...props.water, x: [8, 9] } },
          height,
          free,
        ),
      ), "water", "the crossing must lie on the finite patch");
    assert.deepEqual(refusal(() =>
        prepareHumanFlightFeetFirstWaterEntry(
          below,
          { ...props, water: { ...props.water, x: [0, 0] } },
          height,
          free,
        ),
      ), "water", "a zero-width patch is refused");
    assert.deepEqual(refusal(() =>
        measured.admitPatch(
          AutoMovieEngineVector3.addScaled(entry.posture.root, entry.velocity, 10),
          entry.time + 20,
        ),
      ), "water", "drifting beyond the patch by the stop is refused");

    function socket(bones: IAutoMovieResolvedBones, name: AutoMovieHumanoidSocket): IAutoMovieVector3 {
      const site = body.surfaces.sockets[name];
      const bone = bones[AutoMovieEngineBoneIndex[site.bone]]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, site.point),
      );
    }
  });
});

/**
 * Pins the finite receiving layer's first arrival and normal compression.
 *
 * Scenarios:
 * 1. A rotating performer crosses the top outline with the feet first.
 * 2. The arriving material point's angular rate contributes to the inward
 *    speed that both the displayed performer and mat layer receive.
 * 3. Moving only the finite mat aside refuses the same approach.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify finite arrival, rotation and a missed face.
 * @evidence contracts/development/testing.md#behavioral-verification The public Flight command binds a real material face and public playback reads its prepared human track.
 * @evidence contracts/development/testing.md#independent-expectations The rotation of a material point about the root and the closed critical-damping equation predict the recorded compression independently.
 */
describe("flight mat arrival", () => {
  test("Pins the finite receiving layer's first arrival and normal compression", async () => {
    const body = await humanFixtureBody("m-average");
    const identity = AutoMovieEngineQuaternion.identity();
    const mat: IAutoMovieMotionHumanProp = {
      subject: "mat",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
      affordances: [
        {
          id: "top",
          kind: "surface",
          width: 2.2,
          depth: 2.2,
          extent: null,
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: identity,
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    };
    const outside: IAutoMovieMotionHumanProp = {
      ...mat,
      subject: "miss",
      frame: { ...mat.frame, position: { x: 8, y: 0, z: 0 } },
    };
    const context = motionActionContext(
      body,
      {},
      { at: { x: 0, y: 0.38, z: 0 }, props: [mat, outside] },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "fall" | "bearing"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "fall", length: 0.8, fixed: true, event: false },
        { name: "bearing", length: 0.4, fixed: true, event: false },
      ],
    }));
    const origin: IAutoMovieVector3 = context.entry.posture.root;
    const velocity: IAutoMovieVector3 = { x: 0, y: -0.8, z: 0 };
    const pitch = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    });
    const fall: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(context, {
      phases,
      frame: "world",
      keys: [
        {
          time: "start",
          root: { position: origin, rotation: identity },
          velocity,
        },
        {
          time: "bearing",
          root: {
            position: { ...origin, y: origin.y + velocity.y * 0.8 },
            rotation: pitch(22),
          },
          velocity,
        },
      ],
    }));
    const under = AutoMovieMotionHumanAuthoring.over(context, [fall]);
    const props = {
      phases,
      mat: { type: "site", entity: "mat", site: "top" },
      start: "start",
      through: "bearing",
      end: "end",
      land: "feet",
      frequency: 2.5,
      travel: 0.2,
    } as const;
    const absentMat: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanFlight.landOnMat(under, { ...props, mat: { ...props.mat, entity: "absent" } }),
    );
    assert.deepEqual([absentMat.kind, absentMat.axis], ["reach", "mat"]);
    const landing = requireMotionValue(AutoMovieMotionHumanFlight.landOnMat(under, props));
    const time: number = landing.events.find(
      (event): boolean => event.name === "touchdown",
    )!.time;
    const contact = landing.contacts[0]!;
    const material = contact.material!;
    assert.ok((
      time > 0.2 && time < 0.8 && Math.abs(material.clearance) < 0.0001 &&
      Math.abs(material.point.x) < 1.1 && Math.abs(material.point.z) < 1.1 &&
      nclose(contact.start * phases.end, time, 1e-10)
    ), "the finite foot witness is attached at first bearing");
    // A support can leave the scene after the crossing. The displayed
    // interval only needs the incoming side and the first bearing.
    type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
    const limit: number = (time + phases.time("bearing")) / 2;
    const observed: number[] = [];
    const support: IAutoMovieMotionHumanPropReader = {
      prop: { ...mat, subject: "lift" },
      frame: (): IAutoMovieRigidTransform => mat.frame,
      prepareSite: (): SiteReader => (film: number): ReturnType<SiteReader> => {
        observed.push(film);
        return film <= limit
          ? { success: true, value: mat.frame }
          : {
              success: false,
              value: null,
              errors: [toHumanMotionError({
                kind: "affordance", axis: "lift", value: film,
                reason: "the lift departed", fix: "release before departure",
              }, film)],
            };
      },
    };
    const carried: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over({
      ...context,
      prop: (id: string): IAutoMovieMotionHumanPropReader =>
        id === "lift" ? support : context.prop(id),
    }, [{
      ...fall,
      inputs: [...fall.inputs, {
        name: "lift", target: { type: "site", entity: "lift", site: "top" },
      }],
    }]);
    const released: IAutoMovieMotionHumanPreparedPart = requireMotionValue(
      AutoMovieMotionHumanFlight.landOnMat(carried, props),
    );
    assert.ok(observed.length > 0 && Math.max(...observed) <= limit);
    assert.deepEqual(released.events, landing.events);
    const onlyAir = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: fall,
        parts: [],
      })),
    );
    const supported = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: fall,
        parts: [landing],
      })),
    );
    const shown = (t: number): IAutoMovieMotionHumanPosture => supported(
      t,
      [],
      undefined,
      context.entry.posture,
    );
    const h: number = 0.0003;
    const before: IAutoMovieMotionHumanPosture = onlyAir(
      time - h,
      [],
      undefined,
      context.entry.posture,
    );
    const after: IAutoMovieMotionHumanPosture = onlyAir(
      time + h,
      [],
      undefined,
      context.entry.posture,
    );
    const omega: number = ((after.pitch - before.pitch) * Math.PI) / (360 * h);
    const normalSpeed: number = -velocity.y + omega * (material.point.z - origin.z);
    const elapsed: number = 0.1;
    const w: number = 2 * Math.PI * props.frequency;
    const staticDepth: number = AutoMovieEngineGravity.STANDARD / w ** 2;
    const expected: number = staticDepth + ((normalSpeed - w * staticDepth) * elapsed - staticDepth) * Math.exp(-w * elapsed);
    const drive = landing.tracks.find((track) => track.type === "prop")!;
    const propRate: number = -drive.position.coefficients[5]!;
    assert.ok((
      Math.abs(normalSpeed + velocity.y) > 0.01 && nclose(propRate, normalSpeed, 0.003) &&
      nclose(shown(time).root.y - shown(time + elapsed).root.y, expected, 0.0001)
    ), "the shared response carries the off-axis material velocity");
    assert.ok(readMotionFinding(AutoMovieMotionHumanFlight.landOnMat(under, { ...props, mat: { ...props.mat, entity: "miss" } })), "the same fall misses a laterally displaced finite face");
  });
});

/**
 * Check the prepared clocks and root motion of the neutral flight commands.
 *
 * Scenarios:
 *
 * 1. A vertical tether joins ballistic drop to spring travel and refuses invalid anchors.
 * 2. A standing push leaves at the requested rate and joins the free arc.
 * 3. A downward entry absorbs impact and plants both feet at the floor cue.
 * 4. A seat leap inherits carrier velocity and lands on the measured clock.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases name the cue or contact that each neutral flight command owns.
 * @evidence contracts/development/testing.md#behavioral-verification Public Flight and Authoring entries measure and prepare the displayed courses.
 * @evidence contracts/development/testing.md#independent-expectations Spring energy, gravity, the supplied release rate and carrier travel bound the displayed samples.
 */
describe("flight neutral", () => {
  /**
   * Pins the virtual cord's delayed release, analytic peak and unused contact channel.
   *
   * Scenarios:
   * 1. Combine a ballistic drop and the undamped oscillator at the named cue.
   * 2. Replay before and after the lowest point in either order.
   * 3. Refuse an anchor off the vertical axis and a path through the scene floor.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The fixture uses a vertical world anchor on a delayed clock.
   * @evidence contracts/development/testing.md#behavioral-verification Both measurement and playback enter through Flight.
   * @evidence contracts/development/testing.md#independent-expectations Spring energy fixes the peak and standard gravity fixes the slack interval.
   */
  async function checkTether(): Promise<void> {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { at: { x: 1, y: 3, z: 2 }, offset: 15 },
    );
    const origin: IAutoMovieVector3 = context.entry.pose.root!.translation;
    const slack: number = 0.3;
    const length: number = 1;
    const omega: number = 7;
    const g: number = AutoMovieEngineGravity.STANDARD;
    const anchor: IAutoMovieVector3 = { ...origin, y: origin.y + length - slack };
    const props: IAutoMovieMotionHumanFlight.IMeasureTether = {
      anchor: world(anchor),
      length,
      stiffness: body.massModel.mass * omega ** 2,
      damping: 0,
    };
    const measure = requireHumanValidation(AutoMovieMotionHumanFlight.measureTether(
      context,
      props,
    ));
    const taut: number = Math.sqrt(2 * slack / g);
    const equilibrium: number = g / omega ** 2;
    const extension: number = equilibrium + Math.hypot(equilibrium, g * taut / omega);
    const turn: number = Math.atan2(g * taut, -omega * equilibrium) / omega;
    assert.ok(nclose(measure.taut, taut, 1e-12) && nclose(measure.lowest, taut + turn, 1e-12) && nclose(measure.drop, length + extension, 1e-12), "the measured capture and turning point agree with free fall and energy");
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "cord"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.4, fixed: true, event: false },
        { name: "cord", length: 2, fixed: true, event: false },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.tether(
      context,
      { ...props, phases, start: "cord", end: "end" },
    ));
    const read: ReturnType<typeof prepareRead> = prepareRead(
      context,
      phases,
      part,
    );
    const start: number = phases.time("cord");
    const first: IAutoMovieMotionHumanPosture = read(start + taut / 2);
    const peak: IAutoMovieMotionHumanPosture = read(start + measure.lowest);
    const rebound: IAutoMovieMotionHumanPosture = read(
      start + measure.lowest + 0.1,
    );
    assert.ok(nclose(first.root.y, origin.y - slack / 4, 1e-10) &&
      nclose(peak.root.y, origin.y - slack - extension, 1e-10) && rebound.root.y > peak.root.y &&
      nclose(read(start + taut / 2).root.y, first.root.y, 1e-12), "the same root passes from slack to stretch and rebounds");
    assert.deepEqual([
        part.events.map((event) => event.name),
        part.contacts.length,
        part.ends?.kind,
      ], [["taut", "lowest", "rebound"], 0, "airborne"], "the flight publishes three cues and no supports");
    const offAxis: IAutoMovieMotionHumanFlight.ITetherMeasure = AutoMovieMotionHumanFlight.measureTether(
      context,
      {
        ...props,
        anchor: world({ ...anchor, x: origin.x + 0.1 }),
      },
    );
    const below: IAutoMovieMotionHumanFlight.ITetherMeasure = AutoMovieMotionHumanFlight.measureTether(
      context,
      { ...props, stiffness: props.stiffness / 100 },
    );
    assert.ok(!offAxis.success && offAxis.errors[0]?.path === "anchor" && !below.success && below.errors[0]?.path === "anchor", "both adjacent refusals identify the anchor");
  }

  /**
   * Pins the prepared push's phase and its shared clock with a ballistic successor.
   *
   * Scenarios:
   * 1. Enter still, crouch, roll onto the balls and leave at the requested rate.
   * 2. Start the arc on the push's displayed release without a root jump.
   * 3. Refuse a one-foot push.
   * 4. A standing broad jump (2 m/s at 35 degrees above level) leaves at that
   *    velocity, its hips released ahead of the feet by the level speed's
   *    least course (its speed times the propulsion over 2.5) and lower than
   *    the vertical push's; a level 20 m/s refuses on `velocity`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The named cue and root samples describe the push and release.
   * @evidence contracts/development/testing.md#behavioral-verification The public Flight and Authoring operations prepare the two parts.
   * @evidence contracts/development/testing.md#independent-expectations The terminal derivative is the supplied vertical velocity and the pre-release contact is a pivot.
   */
  async function checkTakeoff(): Promise<void> {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("m-average"),
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "push" | "flight"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "push", length: 0.5, fixed: true, event: false },
        { name: "flight", length: 0.25, fixed: true, event: false },
      ],
    }));
    const velocity: IAutoMovieVector3 = { ...ZERO, y: 0.8 };
    const props: IAutoMovieMotionHumanFlight.ITakeoff<"start" | "push" | "flight" | "end"> = {
      phases,
      start: "start",
      time: "flight",
      feet: "both",
      velocity,
      depth: 60,
      arms: false,
    };
    const push: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.takeoff(
      context,
      props,
    ));
    const launched: IAutoMovieMotionHumanFlight.IPreparedTakeoff = requireMotionValue(
      AutoMovieMotionHumanFlight.prepareTakeoff(context, props),
    );
    const held: IAutoMovieMotionHumanPrepared = requireMotionValue(
      launched.compose({ phases: { ...phases, end: 1 }, parts: [] }),
    );
    assert.equal(held.end, 1, "release holds until the final clock ends");
    assert.equal(held.contacts[1]!.end, 0.5, "the pivot still ends at half a second");
    const arc: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.arc(
      AutoMovieMotionHumanAuthoring.over(context, [push]),
      { phases, start: "flight", end: "end", velocity },
    ));
    const read: ReturnType<typeof prepareRead> = prepareRead(
      context,
      phases,
      push,
      [arc],
    );
    const time: number = phases.time("flight");
    const dt: number = 0.0001;
    assert.ok(read(time / 2).root.y < read(0).root.y && nclose((read(time).root.y - read(time - dt).root.y) / dt, velocity.y, 0.005), "the push crouches and the arc starts at its same terminal value and rate");
    assert.deepEqual([push.events[0], push.contacts.map((contact) => contact.kind)], [{ name: "takeoff", time }, ["plant", "pivot", "plant", "pivot"]], "only the floor plants and pivots precede takeoff");
    const refused = readMotionFinding(AutoMovieMotionHumanFlight.takeoff(context, { ...props, feet: "left" }));
    assert.deepEqual(refused?.path, "feet", "single-foot branch has a typed refusal");

    // A standing broad jump: 35 degrees above level, 2 m/s along +Z. The push
    // leaves at that velocity from hips released ahead of the still feet,
    // lower than the vertical push's release, and the arc starts there.
    const broad: IAutoMovieVector3 = {
      x: 0,
      y: 2 * Math.sin((35 * Math.PI) / 180),
      z: 2 * Math.cos((35 * Math.PI) / 180),
    };
    const jump: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.takeoff(context, {
      ...props,
      velocity: broad,
      depth: 90,
    }));
    const flight: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.arc(
      AutoMovieMotionHumanAuthoring.over(context, [jump]),
      { phases, start: "flight", end: "end", velocity: broad },
    ));
    const leap: ReturnType<typeof prepareRead> = prepareRead(context, phases, jump, [flight]);
    const rate = (axis: "y" | "z"): number => (leap(time).root[axis] - leap(time - dt).root[axis]) / dt;
    assert.ok(nclose(rate("y"), broad.y, 0.01) && nclose(rate("z"), broad.z, 0.01), `the broad jump leaves at its velocity: ${rate("y")}, ${rate("z")}`);
    // The hips travel the level speed's least course, v T / 2.5 over the
    // propulsion T from the bottom of the crouch to the release.
    const bottom: number = time - phases.time("flight") * (1 - JUMP_PUSH_DESCENT);
    const course: number = (broad.z * (time - bottom)) / 2.5;
    assert.ok(nclose(leap(time).root.z - read(time).root.z, course, 1e-6) && leap(time).root.y < read(time).root.y, "the hips release ahead of the feet by the least course, lower than a vertical push's");
    // A level speed whose course is longer than the legs refuses.
    const far = readMotionFinding(AutoMovieMotionHumanFlight.takeoff(context, {
        ...props,
        velocity: { x: 0, y: 1, z: 20 },
      }));
    assert.ok(far?.path === "velocity" && far.feasible?.kind === "range", `a level speed beyond the legs' span refuses: ${far?.reason}`);
  }

  /**
   * Pins touchdown's incoming vertical rate and the neutral launch's named contact.
   *
   * Scenarios:
   * 1. Absorb a downward airborne entry before rising onto its two fixed feet.
   * 2. Launch a held shape under gravity and plant at the descending floor cue.
   * 3. Refuse staggered feet and a non-foot impact request.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The stationary shape isolates root compression and simultaneous contacts.
   * @evidence contracts/development/testing.md#behavioral-verification Land and impact are tested through their public operations.
   * @evidence contracts/development/testing.md#independent-expectations The incoming rate and free-flight gravity determine the observed join.
   */
  async function checkLanding(): Promise<void> {
    const body = await humanFixtureBody("m-average");
    const speed: number = 0.8;
    const falling: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { base: { kind: "airborne" }, velocity: { ...ZERO, y: -speed } },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "land"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(falling, {
      phases: [{ name: "land", length: 1, fixed: true, event: false }],
    }));
    const landed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.land(
      falling,
      { phases, time: "start", end: "end", feet: "both" },
    ));
    const fallRead: ReturnType<typeof prepareRead> = prepareRead(
      falling,
      phases,
      landed,
    );
    const dt: number = 0.0001;
    assert.ok(nclose((fallRead(dt).root.y - fallRead(0).root.y) / dt, -speed, 0.002) && landed.contacts.length === 2 && landed.ends?.kind === "standing", "landing keeps its incoming rate and stops on both supports");

    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { offset: 7 },
    );
    const g: number = AutoMovieEngineGravity.STANDARD;
    const cue: IAutoMovieMotionHumanPhases<"start" | "end" | "before" | "flight" | "land"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "before", length: 0.2, fixed: true, event: false },
        { name: "flight", length: (2 * speed) / g, fixed: true, event: false },
        { name: "land", length: 1, fixed: true, event: false },
      ],
    }));
    const input: IAutoMovieMotionHumanFlight.IImpact<"start" | "before" | "flight" | "land" | "end"> = {
      phases: cue,
      launch: { type: "velocity", velocity: { ...ZERO, y: speed } },
      land: "feet",
      start: "flight",
      time: "land",
      end: "end",
    };
    const impact: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.impact(
      context,
      input,
    ));
    const read: ReturnType<typeof prepareRead> = prepareRead(
      context,
      cue,
      impact,
    );
    const start: number = cue.time("flight");
    const touch: number = cue.time("land");
    assert.ok(nclose(read(start + speed / g).root.y - read(start).root.y, speed ** 2 / (2 * g), 1e-10) &&
      nclose(read(touch).root.y, read(start).root.y, 1e-10) && impact.events[1]?.time === touch, "apex and touchdown share one ballistic arc from the delayed launch");
    const staggered = readMotionFinding(AutoMovieMotionHumanFlight.land(falling, {
        phases,
        time: "start",
        end: "end",
        feet: "leftFirst",
      }));
    const back = readMotionFinding(AutoMovieMotionHumanFlight.impact(context, { ...input, land: "back" }));
    assert.deepEqual([staggered?.path, back?.path], ["feet", "land"], "the unavailable contact alternatives are refused");
  }

  /**
   * Pins the moving seat's inherited velocity, touchdown clock and support check.
   *
   * Scenarios:
   * 1. Read the seat in film seconds and add the local push to its linear speed.
   * 2. Reuse the measured seconds for the touchdown on the action clock.
   * 3. Refuse the wrong seat and a mistimed touchdown.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The translating seat isolates film placement and inherited rate.
   * @evidence contracts/development/testing.md#behavioral-verification Flight measures and prepares the dismount with a synthetic prop reader.
   * @evidence contracts/development/testing.md#independent-expectations Constant carrier rate and the supplied push determine horizontal release and travel.
   */
  async function checkLeap(): Promise<void> {
    const body = await humanFixtureBody("m-average");
    const offset: number = 9;
    const drift: number = 0.9;
    const fixture: IAutoMovieMotionHumanProp = {
      subject: "seat",
      frame: world({ ...ZERO, y: 0.5 }).transform,
      points: { seat: { point: ZERO, normal: { ...ZERO, y: 1 } } },
      motion: (t: number): IAutoMovieRigidTransform => world({ x: drift * (t - offset), y: 0.5, z: 0 }).transform,
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        at: { ...ZERO, y: 0.5 },
        offset,
        props: [fixture],
        base: { kind: "seated" },
        supports: [
          {
            part: "seat",
            kind: "seat",
            support: { kind: "prop", subject: "seat", point: "seat" },
          },
        ],
      },
    );
    const seat: IAutoMovieMotionFrameTargetSite = {
      type: "site",
      entity: "seat",
      site: "seat",
    };
    const push: IAutoMovieVector3 = { ...ZERO, x: 0.1 };
    const start: number = 0.2;
    const detached: IAutoMovieMotionError = toHumanMotionError({
      kind: "affordance", axis: "seat", value: seat,
      reason: "the carrier lost its seat", fix: "release before detachment",
    }, offset + start);
    type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
    const carrier: IAutoMovieMotionHumanPropReader = {
      ...context.prop("seat"),
      prepareSite: (): SiteReader => (): ReturnType<SiteReader> =>
        ({ success: false, value: null, errors: [detached] }),
    };
    const unavailable: IAutoMovieMotionHumanFlight.ILeapMeasure = AutoMovieMotionHumanFlight.measureLeap(
      { ...context, prop: (): IAutoMovieMotionHumanPropReader => carrier },
      { seat, push, time: start },
    );
    assert.ok(!unavailable.success && unavailable.value === null);
    assert.equal(unavailable.errors[0], detached);
    const measured = requireHumanValidation(AutoMovieMotionHumanFlight.measureLeap(
      context,
      { seat, push, time: start },
    ));
    assert.ok(nclose(measured.velocity.x, 1, 1e-7) && nclose(measured.velocity.y, 0, 1e-7), "release adds the push to the seat's rate");
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold" | "leave" | "touch"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "hold", length: start, fixed: true, event: false },
        { name: "leave", length: measured.duration, fixed: true, event: false },
        { name: "touch", length: 1, fixed: true, event: false },
      ],
    }));
    const props: IAutoMovieMotionHumanFlight.ILeap<"start" | "hold" | "leave" | "touch" | "end"> = {
      phases,
      start: "leave",
      time: "touch",
      end: "end",
      seat,
      push,
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.leap(
      context,
      props,
    ));
    const read: ReturnType<typeof prepareRead> = prepareRead(
      context,
      phases,
      part,
    );
    const origin: IAutoMovieVector3 = context.entry.pose.root!.translation;
    const mid: IAutoMovieMotionHumanPosture = read(start + measured.duration / 2);
    assert.ok(nclose(read(start / 2).root.x, origin.x + drift * start / 2, 1e-7) &&
      nclose(mid.root.x, origin.x + drift * start + measured.duration / 2, 1e-7) &&
      nclose(mid.root.y, origin.y - AutoMovieEngineGravity.STANDARD * measured.duration ** 2 / 8, 1e-7), "the displayed root inherits position and velocity on the placed clock");
    assert.deepEqual(part.events.map((event) => event.name), ["left", "touchdown", "stood"], "the leap publishes the release and standing landing");
    const other: IAutoMovieMotionHumanFlight.ILeapMeasure = AutoMovieMotionHumanFlight.measureLeap(
      context,
      { seat: { ...seat, site: "wrong" }, time: start },
    );
    const timing = readMotionFinding(AutoMovieMotionHumanFlight.leap(context, { ...props, start: "hold" }));
    assert.ok(!other.success && other.errors[0]?.path === "seat" && timing?.path === "time", "a wrong support and conflicting cue are refused");
  }

  function prepareRead<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    phases: IAutoMovieMotionHumanPhases<Instant>,
    base: IAutoMovieMotionHumanPreparedPart,
    parts: readonly IAutoMovieMotionHumanPreparedPart[] = [],
  ): (t: number) => IAutoMovieMotionHumanPosture {
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      context.body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts })),
    );
    return (t: number): IAutoMovieMotionHumanPosture => read(
      t,
      [],
      undefined,
      context.entry.posture,
    );
  }

  function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: { position, rotation: AutoMovieEngineQuaternion.identity() },
    };
  }

  test("Check the prepared clocks and root motion of the neutral flight commands", async () => {
    await checkTether();
    await checkTakeoff();
    await checkLanding();
    await checkLeap();
  });
});

/**
 * Pins moving right-foot support between distinct airborne trajectories.
 *
 * Scenarios:
 * 1. A coast ends over the displayed sole while the other leg clears it.
 * 2. The sole plants while the root moves, the ball holds while the heel rises,
 *    and the outgoing arc inherits the released root and its declared velocity.
 * 3. A push at the placed action's last instant hands off its release pose
 *    and rate with no foot still bearing.
 * 4. A missed receiving plane and a release beyond leg reach are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the incoming, bearing and outgoing seams.
 * @evidence contracts/development/testing.md#behavioral-verification The assertions read a composed, displayed posture and the contact windows on its actual action clock.
 * @evidence contracts/development/testing.md#independent-expectations World FK of the stock heel, sole and ball independently constrains each support and the analytic coasts constrain the root rates.
 */
describe("flight one foot support", () => {
  test("Pins moving right-foot support between distinct airborne trajectories", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const joints: IAutoMovieMotionHumanPosture["joints"] = {};
    for (const { bone, flexion, abduction, twist } of standing.entry.pose.joints)
      joints[bone] = [flexion ?? 0, abduction ?? 0, twist ?? 0];
    joints.leftUpperLeg = [30, 0, 0];
    joints.leftLowerLeg = [75, 0, 0];
    const strike: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      joints,
      limbs: {},
    };
    const start: number = 0.12;
    // The support keeps one nearly extended leg on the same point. Its rocker
    // advances the stock ankle by about 0.033 m, so use a short forward travel.
    const incoming: IAutoMovieVector3 = { x: 0.06, y: -0.4, z: 0.1 };
    const into: IAutoMovieVector3 = { x: 0.08, y: 0.55, z: 0.14 };
    const context = motionActionContext(
      body,
      {},
      {
        posture: {
          ...strike,
          root: AutoMovieEngineVector3.addScaled(strike.root, incoming, -start),
        },
        base: { kind: "airborne" },
      },
    );
    const bearingPhases = [
      { name: "approach", length: start, fixed: true, event: false },
      { name: "strike", length: 0.16, fixed: true, event: false },
      { name: "pivot", length: 0.15, fixed: true, event: false },
    ] as const;
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        ...bearingPhases,
        { name: "release", length: 0.14, fixed: true, event: false },
      ],
    }));
    const coast = requireMotionValue(AutoMovieMotionHumanFlight.arc(context, {
      phases,
      start: "start",
      end: "strike",
      gravity: 0,
      velocity: incoming,
    }));
    const below = AutoMovieMotionHumanAuthoring.over(context, [coast]);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const height: number = socket(
      body.poseResolution.resolveMap(display(strike)),
      "soleRight",
    ).y;
    const pivot: number = phases.time("pivot");
    const end: number = phases.time("release");
    const props = {
      phases,
      side: "right",
      start: "strike",
      pivot: "pivot",
      end: "release",
      depth: 0.045,
      heel: 20,
      velocity: into,
      height,
    } as const;
    const support = requireMotionValue(AutoMovieMotionHumanFlight.supportOneFoot(below, props));
    const departed = requireMotionValue(AutoMovieMotionHumanFlight.arc(
      AutoMovieMotionHumanAuthoring.over(below, [support]),
      {
        phases,
        start: "release",
        end: "end",
        gravity: 0,
        velocity: into,
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: coast,
      parts: [support, departed],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const shown = (t: number): IAutoMovieMotionHumanPosture => read(
      t,
      [],
      undefined,
      context.entry.posture,
    );
    const bones = (t: number): IAutoMovieResolvedBones => body.poseResolution.resolveMap(
      display(shown(t)),
    );
    const eps: number = 0.0001;
    const strikeBone: IAutoMovieResolvedBones = bones(start - eps);
    const bearing: IAutoMovieResolvedBones = bones((start + pivot) / 2);
    const rolling: IAutoMovieResolvedBones = bones((pivot + end) / 2);
    assert.ok((
      vclose(socket(bearing, "soleRight"), socket(strikeBone, "soleRight"), 0.005) &&
      vclose(socket(rolling, "ballRight"), socket(strikeBone, "ballRight"), 0.005) &&
      socket(rolling, "heelRight").y > socket(strikeBone, "heelRight").y + 0.01
    ), "the plant and rocker hold the visible sockets");
    assert.deepEqual(support.contacts.map((contact) => [contact.part, contact.kind]), [
        ["rightFoot", "plant"],
        ["rightFoot", "pivot"],
      ], "only the selected foot bears");
    assert.ok(typeof support.contacts[0]?.socket === "object" && support.contacts[0].socket.type === "point" && support.contacts[1]?.socket === "ball", "the plant has a fixed point and the pivot holds the ball");
    assert.ok((
      vclose(rate(start), incoming, 0.002) && vclose(rate(end), into, 0.002) &&
      vclose(socket(bones(end), "ballRight"), socket(bones(end - eps), "ballRight"), 0.005)
    ), "all three tangent components survive both seams");
    const terminalPhases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: bearingPhases,
    }));
    const terminalCoast = requireMotionValue(AutoMovieMotionHumanFlight.arc(context, {
      phases: terminalPhases,
      start: "start",
      end: "strike",
      gravity: 0,
      velocity: incoming,
    }));
    const terminalSupport = requireMotionValue(AutoMovieMotionHumanFlight.supportOneFoot(
      AutoMovieMotionHumanAuthoring.over(context, [terminalCoast]),
      { ...props, phases: terminalPhases, end: "end" },
    ));
    const terminalMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: terminalPhases,
      base: terminalCoast,
      parts: [terminalSupport],
    }));
    const take = new AutoMovieMotionHumanPerformance({
      seed: "terminal foot support",
      performers: [{
        subject: "actor", body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject("actor")
        .play({ name: "hold", params: {}, template: hold })
        .play({ name: "push", params: {}, template: () => terminalMotion })
        .play({ name: "depart", params: {}, template: hold }).node,
    });
    const [, push, depart] = take.segments("actor");
    const next = depart!.context.entry;
    const releaseBone = body.poseResolution.resolveMap(next.pose);
    assert.ok(next.time - push!.offset > terminalPhases.end, "the fixture rounds the placed terminal second upward on return to local time");
    assert.deepEqual({
        standingSupport: push!.context.entry.feet.right.planted,
        releasePose: vclose(next.pose.root!.translation, shown(end).root, 1e-6),
        releasePosture: vclose(next.posture.root, shown(end).root, 1e-6),
        releaseSocket: vclose(
          socket(releaseBone, "ballRight"),
          socket(bones(end), "ballRight"),
          0.005,
        ),
        releaseRate: vclose(next.velocity.linear, into, 0.002),
        airborne: next.base.kind === "airborne",
        released: next.supports.length === 0 && !next.feet.right.planted,
      }, {
        standingSupport: true,
        releasePose: true,
        releasePosture: true,
        releaseSocket: true,
        releaseRate: true,
        airborne: true,
        released: true,
      }, "terminal handoff keeps pose and rate and releases the support");
    assert.deepEqual(readMotionFinding(AutoMovieMotionHumanFlight.supportOneFoot(below, { ...props, height: height + 0.1 }))?.path, "heelRight", "an elevated receiving plane cannot catch the shown sole");
    assert.deepEqual(readMotionFinding(AutoMovieMotionHumanFlight.supportOneFoot(below, {
          ...props, velocity: { x: 0.5, y: into.y, z: 0.9 },
        }))?.path, "rightLeg.point", "a longer release must stay within the bearing leg's reach");

    function hold(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "hold", length: 1, fixed: true, event: false }],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
      }));
    }

    function socket(bones: IAutoMovieResolvedBones, key: AutoMovieHumanoidSocket): IAutoMovieVector3 {
      const site = body.surfaces.sockets[key];
      const bone = bones[AutoMovieEngineBoneIndex[site.bone]]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, site.point),
      );
    }

    function rate(t: number): IAutoMovieVector3 {
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(shown(t + eps).root, shown(t - eps).root),
        0.5 / eps,
      );
    }
  });
});

/**
 * Pin the one-foot ground seams and their displayed contacts.
 *
 * Scenarios:
 * 1. Push from a still right plant through its ball into an airborne coast.
 * 2. Push from the same plant entered running at the take-off's forward rate,
 *    carrying that rate in, and refuse a turning entry.
 * 3. Absorb a downward approach on one fixed sole and stop on it.
 * 4. Refuse a second bearing foot at takeoff and a displaced landing target.
 */
describe("flight one foot transitions", () => {
  function prepareRead<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    phases: IAutoMovieMotionHumanPhases<Instant>,
    base: IAutoMovieMotionHumanPreparedPart,
    parts: readonly IAutoMovieMotionHumanPreparedPart[] = [],
  ): (time: number) => IAutoMovieMotionHumanPosture {
    const action: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts,
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, action);
    return (time: number): IAutoMovieMotionHumanPosture => read(
      time,
      [],
      undefined,
      context.entry.posture,
    );
  }

  function rate(
    read: (time: number) => IAutoMovieMotionHumanPosture,
    start: number,
    end: number,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.subtract(read(end).root, read(start).root),
      1 / (end - start),
    );
  }

  test("Pin the one-foot ground seams and their displayed contacts", async () => {
    const body = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const joints: IAutoMovieMotionHumanPosture["joints"] = {};
    for (const { bone, flexion, abduction, twist } of standing.entry.pose.joints)
      joints[bone] = [flexion ?? 0, abduction ?? 0, twist ?? 0];
    joints.leftUpperLeg = [30, 0, 0];
    joints.leftLowerLeg = [75, 0, 0];
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      joints,
      limbs: {},
    };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const entered: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(posture),
    );
    const sole: IAutoMovieVector3 = site(entered, "soleRight");
    const ball: IAutoMovieVector3 = site(entered, "ballRight");

    const bound: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        supports: [
          {
            kind: "plant",
            part: "rightFoot",
            support: { kind: "ground", height: sole.y },
          },
        ],
      },
    );
    const context: IAutoMovieMotionHumanActionContext = {
      ...bound,
      entry: {
        ...bound.entry,
        feet: {
          ...bound.entry.feet,
          left: { ...bound.entry.feet.left, planted: false },
        },
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "push" | "flight"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "push", length: 0.4, fixed: true, event: false },
        { name: "flight", length: 0.2, fixed: true, event: false },
      ],
    }));
    const departure: IAutoMovieVector3 = { x: 0, y: 0.55, z: 0.08 };
    const push = {
      phases,
      start: "start",
      time: "flight",
      feet: "right",
      velocity: departure,
      depth: 36,
      arms: false,
    } as const;
    const launched: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.takeoff(
      context,
      push,
    ));
    const coast: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.arc(
      AutoMovieMotionHumanAuthoring.over(context, [launched]),
      { phases, start: "flight", end: "end", gravity: 0, velocity: departure },
    ));
    const launchRead = prepareRead(context, phases, launched, [coast]);
    const release: number = phases.time("flight");
    const dt: number = 0.0001;
    const bearing: IAutoMovieResolvedBones = at(launchRead, release / 4);
    const rolling: IAutoMovieResolvedBones = at(launchRead, 3 * release / 4);
    const nearRelease: IAutoMovieResolvedBones = at(launchRead, release - dt);
    assert.deepEqual({
        windows: launched.contacts.map(({ part, kind }) => [part, kind]),
        events: launched.events.map(({ name, time }) => [name, time]),
        end: launched.ends?.kind,
      }, {
        windows: [
          ["rightFoot", "plant"],
          ["rightFoot", "pivot"],
        ],
        events: [["takeoff", release]],
        end: "airborne",
      }, "only the right foot bears and releases");
    assert.ok((
      vclose(site(bearing, "soleRight"), sole, AutoMovieEngineFilmTolerance.SITE) &&
      vclose(site(rolling, "ballRight"), ball, AutoMovieEngineFilmTolerance.SITE) &&
      site(bearing, "toeLeft").y > sole.y + AutoMovieEngineFilmTolerance.RIGID &&
      site(rolling, "heelRight").y > site(entered, "heelRight").y + 0.01
    ), "the right sole then its ball holds and the left foot clears");
    const heelTurn: number = (AutoMovieEngineQuaternion.angle(
      entered[AutoMovieEngineBoneIndex.rightFoot]!.worldRotation,
      nearRelease[AutoMovieEngineBoneIndex.rightFoot]!.worldRotation,
    ) * 180) / Math.PI;
    const toeTurn: number = (AutoMovieEngineQuaternion.angle(
      toeRotation(entered),
      toeRotation(nearRelease),
    ) * 180) / Math.PI;
    assert.ok((
      heelTurn > 30 && toeTurn > heelTurn &&
      [rolling, nearRelease, at(launchRead, release)].every((sample) => (
        vclose(site(sample, "ballRight"), ball, AutoMovieEngineFilmTolerance.SITE) &&
        site(sample, "toeRight").y >= sole.y - AutoMovieEngineFilmTolerance.RIGID
      ))
    ), "the metatarsal joint clears the toe while the ball stays fixed");
    assert.ok((
      vclose(rate(launchRead, release - dt, release), departure, 0.003) &&
      vclose(rate(launchRead, release, release + dt), departure, 0.003)
    ), "the takeoff and coast carry the same outgoing tangent");
    assert.deepEqual(readMotionFinding(AutoMovieMotionHumanFlight.takeoff(bound, push))?.path, "feet", "a second bearing foot refuses a single-foot push");

    // A running last step: the same stance entered at the take-off's own
    // forward rate, so the root neither brakes nor speeds up across the push.
    const approach: IAutoMovieVector3 = { x: 0, y: 0, z: departure.z };
    const running: IAutoMovieMotionHumanActionContext = {
      ...context,
      entry: {
        ...context.entry,
        velocity: { ...context.entry.velocity, linear: approach },
      },
    };
    const stride: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.takeoff(
      running,
      push,
    ));
    const strideRead = prepareRead(running, phases, stride, [
      requireMotionValue(AutoMovieMotionHumanFlight.arc(
        AutoMovieMotionHumanAuthoring.over(running, [stride]),
        { phases, start: "flight", end: "end", gravity: 0, velocity: departure },
      )),
    ]);
    const striding: IAutoMovieResolvedBones = at(strideRead, release / 4);
    assert.ok((
      vclose(rate(strideRead, 0, dt), approach, 0.003) &&
      vclose(rate(strideRead, release - dt, release), departure, 0.003) &&
      vclose(site(striding, "soleRight"), sole, AutoMovieEngineFilmTolerance.SITE) &&
      strideRead(release).root.z - strideRead(0).root.z > launchRead(release).root.z - launchRead(0).root.z
    ), "a running step enters at its approach rate, keeps its sole and travels further");
    assert.deepEqual(readMotionFinding(AutoMovieMotionHumanFlight.takeoff({
        ...running,
        entry: {
          ...running.entry,
          velocity: { ...running.entry.velocity, angular: { x: 0, y: 1, z: 0 } },
        },
      }, push))?.path, "entry.velocity.angular", "a turning stance refuses the push, naming its turn");

    const incoming: IAutoMovieVector3 = { x: 0, y: -1.1, z: 0.08 };
    const falling: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        velocity: incoming,
        base: { kind: "airborne" },
        supports: [],
      },
    );
    const landingPhases: IAutoMovieMotionHumanPhases<"start" | "end" | "recover"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(falling, {
      phases: [{ name: "recover", length: 0.85, fixed: true, event: false }],
    }));
    const target = {
      type: "world",
      transform: {
        position: sole,
        rotation: entered[AutoMovieEngineBoneIndex.rightFoot]!.worldRotation,
      },
    } as const;
    const touch = {
      phases: landingPhases,
      time: "start",
      end: "end",
      feet: "right",
      depth: 36,
      target: { right: target },
    } as const;
    const landed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.land(
      falling,
      touch,
    ));
    const landingRead = prepareRead(falling, landingPhases, landed);
    assert.deepEqual({
        windows: landed.contacts.map(({ part, kind, start, end }) => [
          part,
          kind,
          start,
          end,
        ]),
        events: landed.events.map(({ name, time }) => [name, time]),
        end: landed.ends?.kind,
      }, {
        windows: [["rightFoot", "plant", 0, 1]],
        events: [
          ["touchdown", 0],
          ["stood", landingPhases.end],
        ],
        end: "standing",
      }, "only the right foot plants from touchdown through recovery");
    const absorbed: IAutoMovieResolvedBones = at(landingRead, 0.14);
    const settled: IAutoMovieResolvedBones = at(landingRead, landingPhases.end);
    assert.ok((
      vclose(rate(landingRead, 0, dt), incoming, 0.003) &&
      landingRead(0.14).root.y < landingRead(0).root.y &&
      vclose(site(absorbed, "soleRight"), sole, AutoMovieEngineFilmTolerance.SITE) &&
      vclose(site(settled, "soleRight"), sole, AutoMovieEngineFilmTolerance.SITE) &&
      site(absorbed, "toeRight").y >= sole.y - AutoMovieEngineFilmTolerance.RIGID &&
      site(absorbed, "toeLeft").y > sole.y + AutoMovieEngineFilmTolerance.RIGID &&
      vclose(rate(landingRead, landingPhases.end - dt, landingPhases.end), { x: 0, y: 0, z: 0 }, 0.003)
    ), "landing retains the incoming rate, fixes its sole and stops");
    assert.deepEqual(readMotionFinding(AutoMovieMotionHumanFlight.land(falling, { ...touch, target: { right: {
        ...target,
        transform: { ...target.transform, position: { ...sole, x: sole.x + 0.1 } },
      } } }))?.path, "target", "a missed single-foot landing target is refused");

    function at(read: (time: number) => IAutoMovieMotionHumanPosture, time: number): IAutoMovieResolvedBones {
      return body.poseResolution.resolveMap(display(read(time)));
    }

    function site(bones: IAutoMovieResolvedBones, socket: AutoMovieHumanoidSocket): IAutoMovieVector3 {
      const frame = body.surfaces.sockets[socket];
      const bone = bones[AutoMovieEngineBoneIndex[frame.bone]]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, frame.point),
      );
    }

    function toeRotation(bones: IAutoMovieResolvedBones): IAutoMovieQuaternion {
      return AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(
          bones[AutoMovieEngineBoneIndex.rightFoot]!.worldRotation,
        ),
        bones[AutoMovieEngineBoneIndex.rightToes]!.worldRotation,
      );
    }
  });
});

/**
 * Check the clocks and displayed root motion of prepared flight transitions.
 *
 * Scenarios:
 *
 * 1. A moving spring bed carries both feet between successive flights.
 * 2. The dropped root meets the braking and held states at the authored seconds.
 * 3. A pendulum releases on its tangent and transfers rope grips to foot plants.
 * 4. A backwards turn follows a ballistic centre and conserves angular momentum.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases name the spring, catch, swing and rotating flight transitions.
 * @evidence contracts/development/testing.md#behavioral-verification The cases prepare the public flight commands and sample their displayed root and contacts.
 * @evidence contracts/development/testing.md#independent-expectations Apex heights, braking rates, pendulum period and ballistic motion constrain the displayed transitions.
 */
describe("flight transitions", () => {
  /**
   * Pins bounce timing, spring travel and the moving contact frame.
   *
   * Scenarios:
   * 1. The first apex is the push and the next apex is capped.
   * 2. The moving bed takes the energy of the first landing. Both feet
   *    plant on its frame through compression and leave for the next flight.
   * 3. An unsustainable apex and a nonintegral bounce count are refused.
   */
  async function checkBounce(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const level: number = standing.entry.feet.left.ankle.y -
      body.rest[AutoMovieEngineBoneIndex.leftFoot]!.y;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [
          {
            subject: "bed",
            frame: world({ x: 0, y: level, z: 0 }).transform,
            points: {},
          },
        ],
      },
    );
    const g: number = AutoMovieEngineGravity.STANDARD;
    const weight: number = body.massModel.mass * g;
    const push: number = 0.25;
    const depth: number = 0.1;
    const energy: number = weight * (push + depth);
    const props: IAutoMovieMotionHumanFlight.IBed = {
      bed: { type: "root", entity: "bed" },
      stiffness: {
        linear: (1.5 * energy) / depth ** 2,
        cubic: energy / depth ** 4,
      },
      push,
      keep: 0.5,
      apex: 0.3,
      count: 2,
    };
    const timing: IAutoMovieMotionHumanFlight.IBounced =
      requireMotionValue(AutoMovieMotionHumanFlight.bounced(context, props));
    const firstSpeed: number = Math.sqrt(2 * g * push);
    const secondSpeed: number = Math.sqrt(2 * g * props.apex);
    const deepest: number = timing.touchdowns[0]! + (Math.PI * depth) / (2 * firstSpeed);
    assert.ok(nclose(timing.heights[0]!, push, 1e-12) &&
        nclose(timing.heights[1]!, props.apex, 1e-12) &&
        nclose(timing.apexes[0]! - timing.takeoffs[0]!, firstSpeed / g, 1e-12) &&
        nclose(timing.takeoffs[1]!, deepest + (Math.PI * depth) / (2 * secondSpeed), 1e-5), "heights and intervals agree with the projectile and spring energy");
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "bout"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "bout", length: timing.duration, fixed: true, event: false },
      ],
    }));
    const absentBed: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanFlight.bounce(context, {
      ...props, phases, start: "start", end: "end", bed: { type: "root", entity: "absent" },
    }));
    assert.deepEqual([absentBed.kind, absentBed.axis], ["affordance", "bed"]);
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.bounce(
      context,
      { ...props, phases, start: "start", end: "end" },
    ));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: part,
        parts: [],
      })),
    );
    const shown = (t: number): IAutoMovieMotionHumanPosture =>
      read(t, [], undefined, context.entry.posture);
    assert.ok(nclose(shown(timing.apexes[0]!).root.y - shown(0).root.y, push, 1e-5) &&
        nclose(shown(deepest).root.y - shown(0).root.y, -depth, 1e-5), "the root rises to apex and descends with the sprung support");
    const drive = part.tracks.find((track) => track.type === "prop");
    if (drive?.type !== "prop") throw new Error("The prepared bed has no prop track");
    const { times, coefficients } = drive.position;
    const segment: number = times.findIndex(
      (time: number): boolean => time > deepest,
    ) - 1;
    const seconds: number = deepest - times[segment]!;
    const y: number = 12 * segment + 4;
    const bedAtDepth: number = coefficients[y]! + seconds *
      (coefficients[y + 1]! + seconds *
        (coefficients[y + 2]! + seconds * coefficients[y + 3]!));
    assert.ok(nclose(bedAtDepth, level - depth, 1e-5), "the displayed bed has the same deflection as the heel trajectory");
    const planted = part.contacts.filter((contact): boolean =>
      contact.start <= deepest / phases.end && deepest / phases.end <= contact.end,
    );
    assert.deepEqual(planted.map((contact) =>
      [contact.part, contact.kind, contact.support]), [
      ["leftFoot", "plant", { kind: "prop", subject: "bed" }],
      ["rightFoot", "plant", { kind: "prop", subject: "bed" }],
    ], "both plants name the driven bed");
    assert.deepEqual(part.events.map((event): string => event.name), ["takeoff0", "apex0", "touchdown0", "takeoff1", "apex1", "touchdown1"], "each flight publishes three ordered events");
    const shortened = readMotionFinding(AutoMovieMotionHumanFlight.bounced(context, { ...props, apex: 0.501 }));
    const fractional = readMotionFinding(AutoMovieMotionHumanFlight.bounced(context, { ...props, count: 1.5 }));
    assert.deepEqual([shortened?.path, fractional?.path], ["apex", "count"], "the measured refusals identify the parameter");
  }

  /**
   * Pins the caught and stopped root states on a delayed clock.
   *
   * Scenarios:
   * 1. Analytic drop, uniform braking and hold meet their positions and rates.
   * 2. A braking bound below the needed acceleration is refused.
   */
  async function checkArrest(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext =
      motionActionContext(body, {}, { at: { x: 1, y: 3, z: 2 } });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "descent"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.25, fixed: true, event: false },
        { name: "descent", length: 3, fixed: true, event: false },
      ],
    }));
    const drop: number = 0.5;
    const stop: number = 1;
    const hold: number = 0.2;
    const props: IAutoMovieMotionHumanFlight.IArrest<"start" | "wait" | "descent" | "end"> =
      { phases, start: "descent", end: "end", drop, stop, hold };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.arrest(
      context,
      props,
    ));
    const g: number = AutoMovieEngineGravity.STANDARD;
    const speed: number = Math.sqrt(2 * g * drop);
    const top: number = context.entry.pose.root!.translation.y;
    const braking: number = (speed ** 2) / (2 * (top - drop - stop));
    const caught: number = phases.time("descent") + speed / g;
    const stopped: number = caught + speed / braking;
    assert.deepEqual(part.events.map((event) => event.name), ["caught", "stopped", "land"], "arrest publishes its stages in order");
    assert.ok(nclose(part.events[0]!.time, caught, 1e-12) &&
        nclose(part.events[1]!.time, stopped, 1e-12), "event times follow the measured speed and braking");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: part,
        parts: [],
      })),
    );
    const y = (t: number): number => read(
      t,
      [],
      undefined,
      context.entry.posture,
    ).root.y;
    const d: number = 1e-4;
    assert.ok(nclose(y(caught), top - drop, 1e-10) &&
        nclose((y(caught - d) - y(caught + d)) / (2 * d), speed, 0.001) &&
        nclose(y(caught + d) - 2 * y(caught + 2 * d) + y(caught + 3 * d), braking * d ** 2, 1e-12) &&
        nclose(y(stopped + hold / 2), stop, 1e-10) &&
        nclose(y(phases.end - d), 0, 1e-8), "the catch preserves speed, then the stopped root holds");
    const refusal = readMotionFinding(AutoMovieMotionHumanFlight.arrest(context, {
        ...props,
        deceleration: braking / 2,
      }));
    assert.deepEqual([refusal?.kind, refusal?.path], ["parameter", "deceleration"], "braking is admitted against the bound");
  }

  /**
   * Pins the simple pendulum's period and tangent release.
   *
   * Scenarios:
   * 1. A target reached by a release at the swing's bottom verifies the
   *    quarter-period and flight interval.
   * 2. An independently driven rope carries both displayed grip sites as
   *    the performer swings, then the grip windows pass to the foot plants.
   * 3. A target outside the swing plane is refused.
   */
  async function checkSwing(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const hips: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "link", link: "hips" },
    })(0)).position;
    const g: number = AutoMovieEngineGravity.STANDARD;
    const radius: number = Math.hypot(0.8, 2);
    const omega: number = Math.sqrt(g / radius);
    const theta: number = Math.atan(0.8 / 2);
    const anchor: IAutoMovieVector3 = {
      x: hips.x + 0.8,
      y: hips.y + 2,
      z: hips.z,
    };
    const time: number = Math.PI / (2 * omega);
    const flight: number = Math.sqrt(0.5 / g);
    const restHip: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.hips]!;
    // The quiet stance is 5 mm down from extension, with its measured lean
    // turned in +X toward the landing.
    const landHipOffset: IAutoMovieVector3 = {
      x: restHip.z + body.upright.lean,
      y: restHip.y - 0.005,
      z: -restHip.x,
    };
    const landing: IAutoMovieVector3 = {
      x: anchor.x + radius * theta * omega * flight - landHipOffset.x,
      y: anchor.y - radius - 0.25 - landHipOffset.y,
      z: hips.z - landHipOffset.z,
    };
    const timed: IAutoMovieMotionHumanFlight.ISwung = requireMotionValue(AutoMovieMotionHumanFlight.swung(context, {
      anchor: world(anchor),
      landing: world(landing),
    }));
    assert.ok(nclose(timed.release, time, 5e-4) &&
        nclose(timed.touchdown - timed.release, flight, 5e-4) &&
        nclose(timed.duration - timed.touchdown, 0.35, 1e-12), "the tangent reaches the lower plane from period divided by four");
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const left: IAutoMovieVector3 = palm(bones, "palmLeft");
    const right: IAutoMovieVector3 = palm(bones, "palmRight");
    const between: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      right,
      left,
    );
    const rope: IAutoMovieMotionHumanProp = {
      subject: "rope",
      points: {},
      frame: world(anchor).transform,
      affordances: [
        {
          kind: "bar",
          id: "grip",
          extent: null,
          length: AutoMovieEngineVector3.length(between),
          frame: {
            translation: AutoMovieEngineVector3.subtract(
              AutoMovieEngineVector3.prepareLerp(left, right)(0.5),
              anchor,
            ),
            rotation: AutoMovieEngineMath.rotationBetween(
              { x: 1, y: 0, z: 0 },
              between,
            ),
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    };
    const posed: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [rope] },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(posed, {
      phases: [
        { name: "held", length: timed.release, fixed: true, event: false },
        {
          name: "release",
          length: timed.duration - timed.release,
          fixed: true,
          event: false,
        },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.swing(
      posed,
      {
        phases,
        start: "start",
        release: "release",
        end: "end",
        anchor: world(anchor),
        landing: world(landing),
        rope: { type: "site", entity: "rope", site: "grip" },
      },
    ));
    assert.deepEqual(part.contacts.map((contact) => [contact.part, contact.kind]), [
        ["leftHand", "grip"],
        ["rightHand", "grip"],
        ["leftFoot", "plant"],
        ["rightFoot", "plant"],
      ], "the performer grips the prop, then plants on the landing");
    assert.ok(part.tracks.some((track): boolean => track.type === "prop" && track.prop === "rope" &&
        nclose(track.end, timed.release, 1e-12)) &&
      nclose(part.contacts[0]!.end * phases.end, timed.release, 1e-12) &&
      nclose(part.contacts[2]!.start * phases.end, timed.touchdown, 1e-12), "the grip and the prop track end at the measured release");
    const show = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(posed, {
        phases,
        base: part,
        parts: [],
      })),
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const timeInSwing: number = timed.release / 2;
    const shown: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(show(timeInSwing, [], undefined, posed.entry.posture)),
    );
    const angle: number = theta * (1 - Math.cos(omega * timeInSwing));
    const pivoted = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
      AutoMovieEngineMath.degrees(angle),
    );
    for (const [name, first] of [
      ["palmLeft", left],
      ["palmRight", right],
    ] as const) {
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        anchor,
        AutoMovieEngineQuaternion.rotateVector(
          pivoted,
          AutoMovieEngineVector3.subtract(first, anchor),
        ),
      );
      assert.ok(AutoMovieEngineVector3.distance(palm(shown, name), expected) <= 0.001, "each hand retains its point on the swinging rope");
    }
    const settled: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(show(timed.duration - 0.01, [], undefined, posed.entry.posture)),
    );
    const compressed: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(show(timed.touchdown + 0.175, [], undefined, posed.entry.posture)),
    );
    assert.ok(compressed[AutoMovieEngineBoneIndex.hips]!.worldPosition.y <
        settled[AutoMovieEngineBoneIndex.hips]!.worldPosition.y - 0.01 &&
      (["leftFoot", "rightFoot"] as const).every((part): boolean => {
        const index: number = AutoMovieEngineBoneIndex[part];
        return AutoMovieEngineVector3.distance(
          compressed[index]!.worldPosition,
          settled[index]!.worldPosition,
        ) <= 0.005;
      }), "the landing absorbs the descent while both feet keep their planted place");
    const refused = readMotionFinding(AutoMovieMotionHumanFlight.swung(context, {
      anchor: world(anchor),
      landing: world({ ...landing, z: landing.z + 1 }),
    }));
    assert.deepEqual([refused?.kind, refused?.axis], ["reach", "landing"], "a cross-plane landing is refused");

    function palm(
      resolved: IAutoMovieResolvedBones,
      name: "palmLeft" | "palmRight",
    ): IAutoMovieVector3 {
      const frame = body.surfaces.regions[name];
      return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(frame)(
        resolved[AutoMovieEngineBoneIndex[frame.bone]]!,
      );
    }
  }

  /**
   * Pins the backwards turning flight and its ballistic centre.
   *
   * Scenarios:
   * 1. A backwards tuck builds on the measured clock and opens in flight.
   * 2. Early, middle and late samples keep the centre on its drag-free
   *    parabola and conserve the displayed angular momentum.
   * 3. Shortening the authored flight clock is refused before shooting.
   * 4. Over a push, the lowest displayed foot contact at release determines
   *    how far a full turn drops before landing. A level floor keeps the
   *    planted ball's height. A lower landing needs a longer window.
   */
  async function checkRotation(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const velocity: IAutoMovieVector3 = { x: 0, y: 4, z: 0.4 };
    const props: IAutoMovieMotionHumanFlight.IMeasureRotate = {
      shape: "tuck",
      somersaults: -1,
      velocity,
    };
    const measured: IAutoMovieMotionHumanFlightRotated = requireHumanValidation(
      AutoMovieMotionHumanFlight.measureRotate(context, props),
    );
    const turn: IAutoMovieMotionHumanFlight.IPreparedRotate = requireMotionValue(
      AutoMovieMotionHumanFlight.prepareRotate(context, props),
    );
    assert.deepEqual(turn.measure, measured, "playback shares the measured flight");
    assert.equal(turn.part.tracks[0]!.end, measured.duration, "the turn spans the flight");
    const g: number = AutoMovieEngineGravity.STANDARD;
    assert.ok(nclose(measured.duration, (2 * velocity.y) / g, 1e-12) &&
        nclose(measured.apex, velocity.y ** 2 / (2 * g), 1e-12) &&
        measured.momentum > 0, "level flight has the analytical duration and apex");
    const land = world({ x: 20, y: 0, z: 0 });
    const surface = AutoMovieMotionHumanFlight.measureRotate(context, {
      ...props,
      land,
      landing: "body",
      landingPlacement: "height",
    });
    assert.ok(surface.success && surface.value !== null && surface.value.duration > 0, "the surface height admits an exterior landing");
    const frame = AutoMovieMotionHumanFlight.measureRotate(context, { ...props, land, landing: "body" });
    assert.ok(!frame.success && frame.errors[0]?.axis === "land", "the exact frame rejects the same horizontal miss");
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "air"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "air", length: measured.duration, fixed: true, event: false },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.rotate(
      context,
      { ...props, phases, start: "start", end: "end" },
    ));
    assert.deepEqual([
        part.events.map((event) => event.name),
        part.contacts.length,
        part.ends?.kind,
      ], [["closed", "apex", "opened"], 0, "airborne"], "flight publishes shape instants and has no contact");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: part,
        parts: [],
      })),
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const centre = AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
      body.massModel,
    );
    const bones = (t: number): IAutoMovieResolvedBones =>
      body.poseResolution.resolveMap(
        display(read(t, [], undefined, context.entry.posture)),
      );
    const at = (t: number): IAutoMovieVector3 => centre(bones(t));
    const start: IAutoMovieVector3 = at(0);
    const automatic: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases, base: turn.part, parts: [],
      })));
    for (const share of [0.73, 0.09, 0.43, 0.91]) {
      const time: number = share * phases.end;
      const position: IAutoMovieVector3 = at(time);
      const played: IAutoMovieVector3 = centre(body.poseResolution.resolveMap(
        display(automatic(time, [], undefined, context.entry.posture)),
      ));
      assert.ok(nclose(played.x, start.x, 0.002) &&
          nclose(played.y, start.y + velocity.y * time - (g / 2) * time ** 2, 0.002) &&
          nclose(played.z, start.z + velocity.z * time, 0.002), "the automatically timed tuck preserves the ballistic centre");
      assert.ok(nclose(position.x, start.x, 0.002) &&
          nclose(position.y, start.y + velocity.y * time - (g / 2) * time ** 2, 0.002) &&
          nclose(position.z, start.z + velocity.z * time, 0.002), "the changing root offset follows the ballistic centre");
    }
    const poseMass = AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumPose(
      body.massModel,
    );
    const momentumBetween = AutoMovieEngineKinematics.prepareResolveAutoMovieMomentumBetween(
      body.massModel,
    );
    const angular = (time: number): IAutoMovieVector3 => {
      const half: number = 0.0001;
      return momentumBetween(
        poseMass(bones(time - half)),
        poseMass(bones(time + half)),
        2 * half,
      ).angular;
    };
    const first: IAutoMovieVector3 = angular(0.28 * phases.end);
    const last: IAutoMovieVector3 = angular(0.7 * phases.end);
    assert.ok(nclose(AutoMovieEngineVector3.length(first), measured.momentum, 0.03 * measured.momentum) &&
        AutoMovieEngineVector3.distance(first, last) <= 0.03 * measured.momentum, "the world angular momentum stays fixed through the tuck");
    const refusal = readMotionFinding(AutoMovieMotionHumanFlight.rotate(context, {
        ...props,
        phases,
        start: "air",
        end: "air",
      }));
    assert.deepEqual(refusal?.path, "end", "rotation requires the measured arrival second");

    const root: IAutoMovieVector3 = context.entry.posture.root;
    const turning: IAutoMovieMotionHumanFlight.IMeasureRotate = {
      shape: "tuck",
      somersaults: -1,
      velocity: { x: 0, y: Math.sqrt(2 * g * 0.7), z: 0 },
      land: world({ x: root.x, y: 0, z: root.z }),
    };
    function clock(flight: number): IAutoMovieMotionHumanPhases<"start" | "push" | "flight" | "end"> {
      return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult<"push" | "flight">(context, {
        phases: [
          { name: "push", length: 0.5, event: false },
          { name: "flight", length: flight, fixed: true, event: false },
        ],
      }));
    }
    function launch(phases: ReturnType<typeof clock>): IAutoMovieMotionHumanPreparedPart {
      return requireMotionValue(AutoMovieMotionHumanFlight.takeoff(context, {
        phases,
        start: "start",
        time: "flight",
        feet: "both",
        velocity: turning.velocity,
        depth: 90,
      }));
    }
    const still: IAutoMovieMotionHumanFlightRotated = requireHumanValidation(
      AutoMovieMotionHumanFlight.measureRotate(context, turning),
    );
    const initial: ReturnType<typeof clock> = clock(still.duration);
    const pushed: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [launch(initial)]);
    const level: ReturnType<typeof AutoMovieMotionHumanFlight.rotate> =
      AutoMovieMotionHumanFlight.rotate(pushed, {
        ...turning, phases: initial, start: "flight", end: "end",
      });
    const released: IAutoMovieMotionHumanFlightRotated = requireHumanValidation(
      AutoMovieMotionHumanFlight.measureRotate(
        pushed,
        { ...turning, release: initial.time("flight") },
      ),
    );
    const releasePose: IAutoMovieMotionHumanPosture = requireMotionValue(
      prepareHumanBeneathObservation(pushed)(initial.time("flight")),
    );
    const releaseBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(display(releasePose));
    function height(name: AutoMovieHumanoidSocket): number {
      const socket: typeof body.surfaces.sockets[typeof name] = body.surfaces.sockets[name];
      const bone: NonNullable<IAutoMovieResolvedBones[number]> = releaseBones[AutoMovieEngineBoneIndex[socket.bone]]!;
      return bone.worldPosition.y + AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, socket.point).y;
    }
    const lowest: number = Math.min(height("ballLeft"), height("ballRight"), height("heelLeft"), height("heelRight"));
    const touchdown: number = lowest + turning.velocity.y * released.duration - g * released.duration ** 2 / 2;
    assert.ok(nclose(touchdown, 0, 1e-12), `the lowest foot contact lands at ${touchdown} m from ${lowest} m`);
    assert.ok(nclose(released.duration, still.duration, 1e-12), "the heel lift keeps the lowest bearing point in place");
    assert.ok(level.success, "a full turn lands back on the planted balls at the level-flight time");
    const lower: IAutoMovieMotionFrameTargetWorld = world({ x: root.x, y: -0.1, z: root.z });
    const lowered: IAutoMovieMotionHumanFlightRotated = requireMotionValue(
      AutoMovieMotionHumanFlight.measureRotate(
        pushed, { ...turning, land: lower, release: initial.time("flight") },
      ),
    );
    assert.ok(lowered.duration > released.duration, "the extra drop lengthens the flight");
    const early: ReturnType<typeof AutoMovieMotionHumanFlight.rotate> =
      AutoMovieMotionHumanFlight.rotate(pushed, {
        ...turning, land: lower, phases: initial, start: "flight", end: "end",
      });
    assert.deepEqual(
      readMotionFinding(early).path,
      "end",
      "a level-flight window stops short of the lower floor",
    );
    const measuredClock: ReturnType<typeof clock> = clock(released.duration);
    const flown: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanFlight.rotate(
      AutoMovieMotionHumanAuthoring.over(context, [launch(measuredClock)]),
      { ...turning, phases: measuredClock, start: "flight", end: "end" },
    ));
    assert.deepEqual(
      flown.events.map((event) => event.name),
      ["closed", "apex", "opened"],
      "the window measured at the release flies",
    );
  }

  function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: { position, rotation: AutoMovieEngineQuaternion.identity() },
    };
  }

  test("Check the clocks and displayed root motion of prepared flight transitions", async () => {
    await checkBounce();
    await checkArrest();
    await checkSwing();
    await checkRotation();
  });
});

/**
 * Pins the first descending wrist crossing from a declared launch support.
 *
 * Scenarios:
 * 1. Read a named bearing plane once at the action's film origin.
 * 2. Use an asymmetric entry key to pick the leading wrist and place its pose.
 * 3. Keep one timed event, the velocity and both foot releases on one clock.
 * 4. Display the terminal airborne path and carry the same pose and velocity into immersion.
 * 5. Refuse an early line-up, a shallow stop, an unknown support and an unreachable crossing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify support binding, crossing, clock and refusal behavior.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the exported Flight command on a stored body and an in-memory launch prop and composes and displays the returned part.
 * @evidence contracts/development/testing.md#independent-expectations The key offsets and constant-acceleration equations predict positions within one nanometre. One-sided position differences bound the displayed entry rates within 0.1 mm/s.
 */
describe("water entry", () => {
  test("Pins the first descending wrist crossing from a declared launch support", async () => {
    const body = await humanFixtureBody("m-average");
    const height: number = 1.8;
    const offset: number = 6;
    const reads: number[] = [];
    const frame: IAutoMovieRigidTransform = {
      position: { x: 0, y: height - 0.125, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "board",
      frame,
      points: {
        deck: { point: { x: 0, y: 0.125, z: 0 }, normal: { x: 0, y: 1, z: 0 } },
      },
      motion: (film: number): IAutoMovieRigidTransform => {
        reads.push(film);
        return frame;
      },
    };
    const support: IAutoMovieMotionHumanFlight.IWaterEntry["support"] = {
      kind: "prop",
      subject: "board",
      point: "deck",
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        at: { x: 0, y: height, z: 0 },
        offset,
        props: [prop],
        supports: [
          { part: "leftFoot", kind: "plant", support },
          { part: "rightFoot", kind: "plant", support },
        ],
      },
    );
    const takeoff: IAutoMovieMotionHumanPosture = {
      ...context.entry.posture,
      joints: {},
      limbs: {},
    };
    const shape: IAutoMovieMotionHumanPosture = {
      ...takeoff,
      pitch: 176,
      joints: {
        leftUpperArm: [173, 7, 0],
        rightUpperArm: [173, 7, 0],
        leftLowerArm: [70, 0, 0],
        rightLowerArm: [5, 0, 0],
      },
    };
    const props: IAutoMovieMotionHumanFlight.IWaterEntry = {
      support,
      water: 0.25,
      release: 0.4,
      takeoff,
      shape,
      velocity: { x: 0.75, y: 2.4, z: 1.25 },
      gravity: 8,
    };
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const takeoffBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(takeoff),
    );
    const shapeBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(shape),
    );
    const origin: IAutoMovieVector3 =
      takeoffBones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const wrist: IAutoMovieVector3 =
      shapeBones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const shapeHips: IAutoMovieVector3 =
      shapeBones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const wristOffset: number = wrist.y - shapeHips.y;
    const drop: number = origin.y + wristOffset - props.water;
    const gravity: number = props.gravity!;
    const duration: number =
      (props.velocity.y + Math.sqrt(props.velocity.y ** 2 + 2 * gravity * drop)) /
      gravity;
    function hipsAfter(seconds: number): IAutoMovieVector3 {
      return {
        x: origin.x + props.velocity.x * seconds,
        y: origin.y + props.velocity.y * seconds - (gravity * seconds ** 2) / 2,
        z: origin.z + props.velocity.z * seconds,
      };
    }
    const prepared: IAutoMovieMotionHumanFlight.IWaterEntryPrepared =
      requireMotionValue(AutoMovieMotionHumanFlight.prepareWaterEntry(context, props));
    const bracket = "bracket" in prepared ? prepared.bracket : undefined;
    assert.ok(typeof bracket === "object" &&
        bracket !== null &&
        "start" in bracket &&
        typeof bracket.start === "number" &&
        "end" in bracket &&
        typeof bracket.end === "number" &&
        bracket.start <= props.release + duration + 1e-12 &&
        bracket.end >= props.release + duration - 1e-12 &&
        bracket.start <= prepared.time &&
        prepared.time <= bracket.end &&
        bracket.end - bracket.start <= 1e-9, "the flight hit bracket encloses the descending wrist crossing on the action clock");
    const placed: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(prepared.posture),
    );
    const tolerance: number = 1e-9;
    assert.deepEqual(prepared.hand, "rightHand", "the right wrist leads the bent left arm");
    assert.ok(nclose(prepared.point.y, props.water, tolerance) &&
        vclose(
          placed[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
          prepared.point,
          tolerance,
        ) &&
        placed[AutoMovieEngineBoneIndex.leftHand]!.worldPosition.y > props.water, "the entry posture places the leading wrist on the water plane");
    assert.ok(prepared.event.name === "waterEntry" &&
        prepared.event.time === prepared.time &&
        nclose(
          prepared.event.time,
          props.release + duration,
          tolerance,
        ) &&
        prepared.contacts.length === 2 &&
        prepared.contacts.every(
          (contact) =>
            contact.start === 0 &&
            contact.support.kind === "prop" &&
            contact.support.point === "deck" &&
            nclose(contact.end * prepared.time, props.release, tolerance),
        ), "one entry event and two foot plants share the action clock");
    assert.ok(vclose(prepared.hips, hipsAfter(duration), tolerance) &&
        vclose(
          prepared.velocity,
          {
            x: props.velocity.x,
            y: props.velocity.y - gravity * duration,
            z: props.velocity.z,
          },
          tolerance,
        ) &&
        prepared.velocity.y < 0, "entry has the ballistic hips position and downward velocity");
    assert.ok(vclose(
        prepared.hipsAt(props.release + duration / 2),
        hipsAfter(duration / 2),
        tolerance,
      ) &&
        vclose(prepared.hipsAt(props.release), origin, tolerance), "parabola samples replay on action seconds");

    const markers = [
      "hips",
      "head",
      "leftHand",
      "rightHand",
      "leftFoot",
      "rightFoot",
    ] as const;
    const lineUp: number = props.release + duration / 2;
    const impact: number = props.release + duration;
    const entryVelocity: IAutoMovieVector3 = {
      ...props.velocity,
      y: props.velocity.y - gravity * duration,
    };
    const highest: number = Math.max(
      ...markers.map((marker): number =>
        shapeBones[AutoMovieEngineBoneIndex[marker]]!.worldPosition.y,
      ),
    );
    const braking: number = (2 * (highest - wrist.y + 0.2)) / -entryVelocity.y;
    const shallow: number = (highest - wrist.y) / -entryVelocity.y;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "linedUp" | "shallowStop" | "stopped"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: lineUp, fixed: true, event: false },
        {
          name: "linedUp",
          length: impact - lineUp + shallow,
          fixed: true,
          event: false,
        },
        {
          name: "shallowStop",
          length: braking - shallow,
          fixed: true,
          event: false,
        },
        { name: "stopped", length: 0.25, fixed: true, event: false },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepared.prepareImmersion({
      phases,
      start: "linedUp",
      stop: "stopped",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: part,
      parts: [],
      decisive: "waterEntry",
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    function bonesAt(t: number): IAutoMovieResolvedBones {
      return body.poseResolution.resolveMap(
        display(read(t, [], undefined, context.entry.posture)),
      );
    }
    const entryBones: IAutoMovieResolvedBones = bonesAt(prepared.time);
    assert.ok([phases.time("linedUp"), (lineUp + impact) / 2].every((t): boolean => {
        const flightBones: IAutoMovieResolvedBones = bonesAt(t);
        return vclose(
          flightBones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
          hipsAfter(t - props.release),
          tolerance,
        ) && flightBones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y > props.water;
      }), "the displayed line-up follows the ballistic hips and remains dry");
    assert.ok(markers.every((marker): boolean => {
        const index: number = AutoMovieEngineBoneIndex[marker];
        return vclose(
          entryBones[index]!.worldPosition,
          placed[index]!.worldPosition,
          tolerance,
        );
      }), "all measured markers carry through the exact crossing pose");
    const eps: number = 1e-5;
    const ahead: IAutoMovieResolvedBones = bonesAt(prepared.time + eps);
    const behind: IAutoMovieResolvedBones = bonesAt(prepared.time - eps);
    assert.ok((["hips", "rightHand"] as const).every((marker): boolean => {
        const index: number = AutoMovieEngineBoneIndex[marker];
        const point: IAutoMovieVector3 = entryBones[index]!.worldPosition;
        return (
          vclose(rate(behind[index]!.worldPosition, point), entryVelocity, 1e-4) &&
          vclose(rate(point, ahead[index]!.worldPosition), entryVelocity, 1e-4)
        );
      }) && ahead[AutoMovieEngineBoneIndex.rightHand]!.worldPosition.y < props.water, "the hips and wrist carry the incoming velocity into immersion");
    const stop: number = phases.time("stopped");
    const mid: IAutoMovieResolvedBones = bonesAt(impact + braking / 2);
    const stopped: IAutoMovieResolvedBones = bonesAt(stop);
    const held: IAutoMovieResolvedBones = bonesAt(stop + 0.1);
    const hipIndex: number = AutoMovieEngineBoneIndex.hips;
    assert.ok(vclose(
        mid[hipIndex]!.worldPosition,
        AutoMovieEngineVector3.addScaled(hipsAfter(duration), entryVelocity, (3 * braking) / 8),
        tolerance,
      ) &&
        vclose(
          stopped[hipIndex]!.worldPosition,
          AutoMovieEngineVector3.addScaled(hipsAfter(duration), entryVelocity, braking / 2),
          tolerance,
        ) &&
        vclose(
          rate(bonesAt(stop - eps)[hipIndex]!.worldPosition, stopped[hipIndex]!.worldPosition),
          { x: 0, y: 0, z: 0 },
          1e-4,
        ) &&
        markers.every((marker): boolean => {
          const index: number = AutoMovieEngineBoneIndex[marker];
          return (
            stopped[index]!.worldPosition.y < props.water &&
            vclose(stopped[index]!.worldPosition, held[index]!.worldPosition, tolerance)
          );
        }), "uniform braking carries the entry tangent and stops below the surface");
    assert.ok(part.ends?.kind === "immersed" &&
        part.contacts.length === 0 &&
        motion.events.some((event): boolean =>
          event.name === "waterEntry" && event.time === prepared.time,
        ) &&
        motion.events.some((event): boolean =>
          event.name === "immersionStopped" && event.time === stop,
        ), "the composed events use the measured crossing and the named stop");
    const early = readMotionFinding(prepared.prepareImmersion({ phases, start: "start", stop: "stopped" }));
    const short = readMotionFinding(prepared.prepareImmersion({ phases, start: "linedUp", stop: "shallowStop" }));
    assert.deepEqual([early?.path, short?.path], ["start", "immersion duration"], "line-up and minimum-depth refusals identify their axes");

    assert.deepEqual(reads, [
      offset,
    ], "the support is read once at film origin");

    const missing = readMotionFinding(AutoMovieMotionHumanFlight.prepareWaterEntry(context, {
          ...props,
          support: { kind: "prop", subject: "missing", point: "deck" },
        }));
    assert.deepEqual(missing?.path, "support", "unknown support refusal");
    const unreachable = readMotionFinding(AutoMovieMotionHumanFlight.prepareWaterEntry(context, {
          ...props,
          takeoff: {
            ...takeoff,
            root: { ...takeoff.root, y: takeoff.root.y - drop - 0.2 },
          },
          velocity: { ...props.velocity, y: 0 },
        }));
    assert.deepEqual(unreachable?.path, "launch apex above entry plane", "a crossing above the apex is refused");

    function rate(from: IAutoMovieVector3, to: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(to, from),
        1 / eps,
      );
    }
  });
});

/**
 * A prepared somersault places the actual displayed mass centre on a ballistic
 * path and passes its displayed motion through a declared cut.
 *
 * Scenarios:
 *
 * 1. A delayed one-second flight shows a quarter turn and an inverted apex.
 *    The centre follows all three projectile coordinates at off-grid seconds.
 * 2. The display holds the stock stance until launch, keeps its joint angles
 *    through the turn, and holds the upright touchdown pose afterwards.
 * 3. Cutting to a stationary successor at the quarter turn preserves position,
 *    attitude and incoming translational and angular rates.
 * 4. An ordinary two-foot landing refuses a half somersault on `turns`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the delayed rotating flight, world mass centre, held endpoints, incoming rates and planted-landing refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Plays an entered hold and Flight.rotate through the public performance chain, resolves mass from displayed bones, and compares displayed joint angles across the flight and holds and the displayed poses on both sides of a declared cut. Calls the ground jump's own landing gate.
 * @evidence contracts/development/testing.md#independent-expectations The displayed stock stance supplies the origin and straight-flight joints. Standard gravity and the supplied velocity give a one-second arc and its derivative. One rigid revolution gives the quarter and apex attitudes and a world angular rate of 2 pi about +X on both sides of the cut. A half revolution leaves the up axis inverted at touchdown.
 */
describe("perform flight rotation", () => {
  const START: number = 1;

  const END: number = 2;

  const QUARTER: number = 1.25;

  const GRAVITY: number = AutoMovieEngineGravity.STANDARD;

  const LAUNCH: IAutoMovieVector3 = { x: 0.8, y: GRAVITY / 2, z: -0.4 };

  const STEP: number = 1e-4;

  const ROUNDING: number = 1e-8;

  const ANGLE: number =
    (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180;

  function stage(
    actor: IAutoMovieMotionHumanPerformer,
    cut: boolean,
  ): AutoMovieMotionHumanPerformance {
    const flying = AutoMovieMotionHumanChain.subject(actor.subject).play({
      name: "lead",
      template: flight,
      params: {},
    });
    const chain = cut
      ? flying
          .play({ name: "stop", template: hold, params: {} })
          .sync({ of: "tape", event: "cut" })
      : flying;
    return new AutoMovieMotionHumanPerformance({
      seed: "flight-rotation",
      performers: [actor],
      composition: chain.node,
      cues: { tape: [{ name: "cut", time: QUARTER }] },
    });
  }

  function flight(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const wait = {
      name: "wait",
      length: START,
      fixed: true,
      event: false,
    } as const;
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        wait,
        { name: "air", length: END - START, fixed: true, event: false },
      ],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, {
        phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [wait] })),
      }),
      parts: [
        requireMotionValue(AutoMovieMotionHumanFlight.rotate(context, {
          phases,
          start: "air",
          end: "end",
          shape: "straight",
          somersaults: 1,
          velocity: LAUNCH,
        })),
      ],
      interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
        rows: [{ target: "stop", window: "anytime", blend: 0.25 }],
      })),
    }));
  }

  function hold(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: 1, fixed: true, event: false }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [],
    }));
  }

  function checkJoints(
    label: string,
    actual: IAutoMoviePose,
    expected: IAutoMoviePose,
  ): void {
    const joints = new Map(actual.joints.map((joint) => [joint.bone, joint]));
    assert.deepEqual(joints.size, expected.joints.length, `${label} joint count`);
    for (const target of expected.joints) {
      const joint = joints.get(target.bone);
      assert.ok(joint !== undefined &&
          nclose(joint.flexion ?? 0, target.flexion ?? 0, ROUNDING) &&
          nclose(joint.abduction ?? 0, target.abduction ?? 0, ROUNDING) &&
          nclose(joint.twist ?? 0, target.twist ?? 0, ROUNDING), `${label} ${target.bone} is ${JSON.stringify(joint)}, ` +
          `expected ${JSON.stringify(target)}`);
    }
  }

  function spin(left: IAutoMoviePose, right: IAutoMoviePose): IAutoMovieVector3 {
    const delta: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      right.root!.rotation,
      AutoMovieEngineQuaternion.inverse(left.root!.rotation),
    );
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineMotionSampling.samplePoseVelocityRotationVector(delta),
      1 / STEP,
    );
  }

  function rate(
    left: IAutoMovieVector3,
    right: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.subtract(right, left),
      1 / STEP,
    );
  }

  test("A prepared somersault places the actual displayed mass centre on a ballistic path and passes its displayed motion through a declared cut", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 1, y: 0, z: -2 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const normal: AutoMovieMotionHumanPerformance = stage(actor, false);
    const pose: (t: number) => IAutoMoviePose = normal.pose(actor.subject);
    const centre = AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
      actor.body.massModel,
    );
    function centreOf(frame: IAutoMoviePose): IAutoMovieVector3 {
      return centre(actor.body.poseResolution.resolveMap(frame));
    }
    const standing: IAutoMoviePose = pose(-0.5);
    const held: IAutoMoviePose = pose(0.5);
    const launch: IAutoMoviePose = pose(START);
    const apex: IAutoMoviePose = pose(1.5);
    const touchdown: IAutoMoviePose = pose(END);
    const late: IAutoMoviePose = pose(3);
    const origin: IAutoMovieVector3 = centreOf(held);
    const upright: IAutoMovieQuaternion = held.root!.rotation;
    for (const [t, frame] of [
      [START, launch],
      [1.5, apex],
      [1.125, pose(1.125)],
      [QUARTER, pose(QUARTER)],
      [1.875, pose(1.875)],
      [END, touchdown],
    ] as const) {
      const u: number = t - START;
      const expected: IAutoMovieVector3 = {
        x: origin.x + LAUNCH.x * u,
        y: origin.y + LAUNCH.y * u - (GRAVITY / 2) * u ** 2,
        z: origin.z + LAUNCH.z * u,
      };
      const actual: IAutoMovieVector3 = centreOf(frame);
      assert.ok(vclose(actual, expected, ROUNDING), `the displayed mass centre at ${t} s is ${JSON.stringify(actual)}, ` +
          `expected ${JSON.stringify(expected)} from ${JSON.stringify(origin)}`);
    }
    checkJoints("held stance", held, standing);
    checkJoints("launch", launch, held);
    checkJoints("apex", apex, held);
    checkJoints("touchdown", touchdown, held);
    checkJoints("held touchdown", late, touchdown);
    const turnAboutX = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    });
    for (const [t, degrees] of [
      [QUARTER, 90],
      [1.5, 180],
    ] as const) {
      assert.ok(AutoMovieEngineQuaternion.angle(
          pose(t).root!.rotation,
          turnAboutX(degrees),
        ) <= ANGLE, `the displayed somersault reaches ${degrees} degrees`);
    }
    assert.ok(AutoMovieEngineQuaternion.angle(standing.root!.rotation, upright) <= ANGLE &&
        AutoMovieEngineQuaternion.angle(launch.root!.rotation, upright) <= ANGLE &&
        AutoMovieEngineQuaternion.angle(touchdown.root!.rotation, upright) <=
          ANGLE &&
        AutoMovieEngineQuaternion.angle(late.root!.rotation, upright) <= ANGLE &&
        vclose(held.root!.translation, standing.root!.translation, ROUNDING) &&
        vclose(held.root!.translation, launch.root!.translation, ROUNDING) &&
        vclose(late.root!.translation, touchdown.root!.translation, ROUNDING), "the early and late reads hold the nearest upright endpoint");
    assert.ok(vclose(rate(origin, centreOf(pose(START + STEP))), LAUNCH, 0.001) &&
        vclose(
          rate(centreOf(pose(END - STEP)), centreOf(touchdown)),
          { ...LAUNCH, y: -LAUNCH.y },
          0.001,
        ), "the displayed flight leaves and arrives at the ballistic rates");

    const cut: AutoMovieMotionHumanPerformance = stage(actor, true);
    const read: (t: number) => IAutoMoviePose = cut.pose(actor.subject);
    const before: IAutoMoviePose = read(QUARTER - STEP);
    const at: IAutoMoviePose = read(QUARTER);
    const after: IAutoMoviePose = read(QUARTER + STEP);
    const flight: IAutoMoviePose = pose(QUARTER);
    const [source, successor] = cut.segments(actor.subject);
    assert.deepEqual([source?.end, successor?.entryTime, successor?.transition?.kind], [QUARTER, QUARTER, "inertialize"], "the source really ends at the in-flight cut");
    assert.ok(vclose(at.root!.translation, flight.root!.translation, ROUNDING) &&
        AutoMovieEngineQuaternion.angle(at.root!.rotation, flight.root!.rotation) <=
          ANGLE, "the entered display matches the flying pose at the cut");
    const expectedRate: IAutoMovieVector3 = {
      ...LAUNCH,
      y: LAUNCH.y - GRAVITY * (QUARTER - START),
    };
    assert.ok(vclose(rate(centreOf(before), centreOf(at)), expectedRate, 0.02) &&
        vclose(rate(centreOf(at), centreOf(after)), expectedRate, 0.02), "the displayed cut retains the ballistic centre velocity");
    assert.ok(vclose(spin(before, at), { x: 2 * Math.PI, y: 0, z: 0 }, 0.02) &&
        vclose(spin(at, after), { x: 2 * Math.PI, y: 0, z: 0 }, 0.02), "the cut retains the incoming angular rate and its direction");

    const to: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    assert.equal(requireMotionValue(jumpLandingHeading({ to, rotation: { somersault: 1 } }, 0)), 0, "a two-foot landing accepts a full turn");
    const refused: IAutoMovieMotionError = readMotionFinding(
      jumpLandingHeading({ to, rotation: { somersault: 0.5 } }, 0),
    );
    assert.deepEqual([refused.kind, refused.axis], ["parameter", "turns"], "a half turn cannot plant upright");
  });
});

/**
 * A complete arc hands its displayed pose and velocity to a separate landing.
 *
 * Scenarios:
 * 1. An authored launch impulse releases the preceding floor support. The
 *    take-off leg shape follows the resulting parabola without foot plants.
 * 2. The next action absorbs the incoming rate on two planted feet and
 *    hands their fixed positions to the following standing action.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both support transitions and the rate passed to the landing.
 * @evidence contracts/development/testing.md#behavioral-verification Places ordinary Flight and Base actions through Performance and reads the displayed poses and supports at both seams.
 * @evidence contracts/development/testing.md#independent-expectations A vertical launch at half gravity times the flight duration returns to its original height with the opposite velocity; planted feet keep their world locations through landing and stance.
 */
describe("perform flight successor landing", () => {
  test("A complete arc hands its displayed pose and velocity to a separate landing", async () => {
    const body = await humanFixtureBody("m-average");
    const actor = "jumper";
    const takeoff = 0.25;
    const flight = 0.25;
    const absorption = 0.75;
    const touchdown = takeoff + flight;
    const standing = touchdown + absorption;
    const gravity = AutoMovieEngineGravity.STANDARD;
    const speed = (gravity * flight) / 2;
    const show = new AutoMovieMotionHumanPerformance({
      seed: "flight-successor-landing",
      performers: [{
        subject: actor,
        body,
        at: { x: 0.25, y: 0, z: -0.5 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject(actor)
        .play({
          name: "ready",
          params: {},
          template: (context) => {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ready"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "ready", length: takeoff, fixed: true }],
            }));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: AutoMovieMotionHumanBase.enteredStanding(context, { phases }),
              parts: [],
              interrupts: {
                air: [{ kind: "inertialize", window: { start: 1, end: 1 }, entry: 0, blend: 0 }],
              },
            }));
          },
        })
        .until({ type: "share", ratio: 1 })
        .play({
          name: "air",
          params: {},
          template: (context) => {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "air"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "air", length: flight, fixed: true }],
            }));
            const posture = {
              ...context.entry.posture,
              joints: Object.fromEntries(context.entry.pose.joints.map((joint) => [
                joint.bone,
                [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0] as const,
              ] as const)),
              limbs: {},
            };
            const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(context, {
              phases,
              channels: ["trunk", "leftLeg", "rightLeg"],
              keys: [{ time: "start", posture }, { time: "end", posture }],
            }));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base,
              parts: [requireMotionValue(AutoMovieMotionHumanFlight.arc(
                AutoMovieMotionHumanAuthoring.over(context, [base]),
                { phases, start: "start", end: "end", velocity: { x: 0, y: speed, z: 0 } },
              ))],
            }));
          },
        })
        .play({
          name: "receive",
          params: {},
          template: (context) => {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "receive"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "receive", length: absorption, fixed: true }],
            }));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: requireMotionValue(AutoMovieMotionHumanFlight.land(context, {
                phases,
                time: "start",
                end: "end",
                feet: "both",
              })),
              parts: [],
            }));
          },
        })
        .play({
          name: "settled",
          params: {},
          template: (context) => {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "settled"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "settled", length: 0.25, fixed: true }],
            }));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: AutoMovieMotionHumanBase.enteredStanding(context, { phases }),
              parts: [],
            }));
          },
        }).node,
    });
    const display = show.frame({
      people: [
        {
          subject: actor,
          pose: true,
          bones: ["leftFoot", "rightFoot"],
          contacts: true,
        },
      ],
    });
    assert.ok(display.success && display.value !== null);
    const read = display.value;
    const at = (time: number) => read(time).people[0]!;
    const height = (time: number): number => at(time).pose!.root!.translation.y;
    type Support = [
      IAutoMovieMotionHumanPreparedContact["part"],
      IAutoMovieMotionHumanPreparedContact["kind"],
      IAutoMovieMotionHumanPreparedContact["support"]["kind"],
    ];
    const supports = (time: number): Support[] => at(time).contacts!.active.map(
      ({ window: { contact } }): Support => [
        contact.part,
        contact.kind,
        contact.support.kind,
      ],
    );
    const delta = 0.0001;
    const origin = height(takeoff - delta);
    const tolerance = AutoMovieEngineFilmTolerance.REFINEMENT;
    const inferred = (time: number): number => origin + (speed - gravity * time / 2) * time;
    const flightTimes = [0.18, 0.02, flight / 2];
    const flightErrors = flightTimes.map(
      (t) => height(takeoff + t) - inferred(t),
    );
    const landed = height(touchdown);
    const rate = (height(touchdown + delta) - landed) / delta;
    const plants: Support[] = [
      ["leftFoot", "plant", "ground"],
      ["rightFoot", "plant", "ground"],
    ];
    const windows = [takeoff - delta, takeoff, touchdown - delta, touchdown, standing].map(
      supports,
    );
    const feet = at(takeoff - delta).bones!;
    const slips = [takeoff, touchdown - delta, touchdown, touchdown + 0.1, standing, standing + 0.1].map((t) => {
      const posed = at(t).bones!;
      return Math.max(...([AutoMovieEngineBoneIndex.leftFoot, AutoMovieEngineBoneIndex.rightFoot] as const).map((foot) =>
        AutoMovieEngineVector3.distance(posed[foot]!.worldPosition, feet[foot]!.worldPosition),
      ));
    });
    assert.deepEqual({
        parabola: flightErrors.every((error) => Math.abs(error) <= tolerance),
        seamless: nclose(height(takeoff), origin, tolerance) && nclose(landed, origin, tolerance),
        absorption: nclose(rate, -speed, 0.005) && height(touchdown + 0.1) < origin - 0.02,
        fixedFeet: slips.every((slip) => slip <= tolerance),
        windows,
      }, {
        parabola: true,
        seamless: true,
        absorption: true,
        fixedFeet: true,
        windows: [plants, [], [], plants, plants],
      }, `flight errors ${flightErrors.join(", ")} m, touchdown rate ${rate} m/s, foot slips ${slips.join(", ")} m`);
  });
});
