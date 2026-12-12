import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCrowd,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanGroup,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSteerCrowd,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanGroup,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

function createGroup(
  input: IAutoMovieMotionHumanEnsemble.IInput,
): IAutoMovieMotionHumanEnsemble.IEnsemble {
  return requireMotionValue(AutoMovieMotionHumanGroup.create(input));
}

/**
 * @evidence contracts/development/testing.md#behavioral-verification Plays four seeded reactions against one moving focus and inspects their cues, displayed bones and rhythm findings.
 * @evidence contracts/development/testing.md#independent-expectations The shared cue sets the lower time bound, its analytic trajectory gives the look direction, and the idle entry fixes grounded support and relaxed hand height.
 */
test("a moving focus carries four distinct reactions and returns their arms to rest", async () => {
  const body = await humanFixtureBody("m-average");
  const cue: number = 0.25;
  const reactionKinds = ["cheer", "deject", "startle", "brace"] as const;
  const point = (t: number): IAutoMovieVector3 => ({
    x: -1.7 + 3.4 * Math.min(1, Math.max(0, (t - cue) / 0.96)), y: 1.4, z: 3.75,
  });
  const focus: IAutoMovieMotionHumanProp = {
    subject: "focus",
    frame: { position: point(0), rotation: AutoMovieEngineQuaternion.identity() },
    motion: (t: number): IAutoMovieRigidTransform => ({ position: point(t), rotation: AutoMovieEngineQuaternion.identity() }),
    points: { centre: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: -1 } } },
  };
  const performers = reactionKinds.map((reaction, index) => ({
    subject: reaction,
    body,
    at: { x: (index - 1.5) * 0.9, y: 0, z: 0 },
    yaw: 0,
    proficiency: { type: "level" as const, level: "trained" as const },
  }));
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "staggered reactions",
    performers,
    props: [focus],
    cues: { ball: [{ name: "score", time: cue }] },
    composition: {
      type: "parallel",
      parts: performers.map(({ subject }) => AutoMovieMotionHumanChain.subject(subject)
        .play({
          name: "react",
          anchor: subject,
          params: { reaction: subject, target: { kind: "prop", subject: focus.subject, point: "centre" } },
          template: AutoMovieMotionHumanGroup.reactToCue,
        })
        .sync({ of: "ball", event: "score" }).node),
    },
  });
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  const take = result.value;
  const display = take.frame({ people: performers.map(({ subject }) => ({
    subject, bones: ["head", "chest", "leftHand", "rightHand"] as const, contacts: true,
  })) });
  if (!display.success) assert.fail(JSON.stringify(display.errors));
  assert.ok(display.value !== null);
  const onsets: number[] = [];
  const spans = performers.map(({ subject }, index) => {
    const start: number = requireHumanValidation(take.time({ of: subject, event: "reaction" }));
    const end: number = requireHumanValidation(take.time({ of: subject, event: "reactionSettled" }));
    const strokeStart: number = requireHumanValidation(take.time({ of: subject, event: "strokeStart" }));
    const strokeEnd: number = requireHumanValidation(take.time({ of: subject, event: "strokeEnd" }));
    const stroke: number = (strokeStart + strokeEnd) / 2;
    assert.ok(start >= cue + 0.06 && start <= cue + 0.28, `${subject} starts within the seeded window`);
    onsets.push(start);
    assert.ok(start <= strokeStart && strokeStart <= strokeEnd && strokeEnd <= end);
    for (const t of [start, stroke, end + 0.1]) {
      const actor: IAutoMovieMotionHumanPerformance.IDisplayedFrame =
        display.value(t).people[index]!;
      const head = actor.bones![AutoMovieEngineBoneIndex.head]!;
      const direction = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(point(t), head.worldPosition));
      const forward = AutoMovieEngineQuaternion.rotateVector(head.worldRotation, { x: 0, y: 0, z: 1 });
      assert.ok(AutoMovieEngineVector3.dot(direction, forward) > 0.5, `${subject} faces the moving focus at ${t} s`);
      const plants: readonly IAutoMovieMotionHumanPerformance.IDisplayedContact[] =
        actor.contacts!.active.filter(({ window }) => window.contact.kind === "plant");
      assert.deepEqual(plants.map(({ window }) => window.contact.part).sort(), ["leftFoot", "rightFoot"]);
    }
    const after = display.value(end + 0.1).people[index]!.bones!;
    const before = display.value(cue).people[index]!.bones!;
    const raised = display.value(stroke).people[index]!.bones!;
    if (subject === "deject") {
      const chest: number = AutoMovieEngineBoneIndex.chest;
      const change: number = AutoMovieEngineQuaternion.angle(before[chest]!.worldRotation, raised[chest]!.worldRotation);
      assert.ok(change > 2 * Math.PI / 180, `the slump moves the chest by ${change} radians`);
    } else {
      const moved: number = Math.max(...(["leftHand", "rightHand"] as const).map((hand): number =>
        AutoMovieEngineVector3.distance(
          before[AutoMovieEngineBoneIndex[hand]]!.worldPosition,
          raised[AutoMovieEngineBoneIndex[hand]]!.worldPosition,
        )));
      assert.ok(moved > 0.1, `${subject} moves a hand by ${moved} m during its stroke`);
    }
    const early = display.value(start).people[index]!.bones![AutoMovieEngineBoneIndex.head]!;
    const late = after[AutoMovieEngineBoneIndex.head]!;
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(point(end + 0.1), late.worldPosition));
    const headForward = (rotation: IAutoMovieRigidTransform["rotation"]): IAutoMovieVector3 =>
      AutoMovieEngineQuaternion.rotateVector(rotation, { x: 0, y: 0, z: 1 });
    const tracked: number = AutoMovieEngineVector3.dot(headForward(late.worldRotation), direction);
    const frozen: number = AutoMovieEngineVector3.dot(headForward(early.worldRotation), direction);
    assert.ok(tracked > frozen + 0.03, `${subject} tracks the moving focus better than its earlier head orientation (${tracked} versus ${frozen})`);
    for (const hand of ["leftHand", "rightHand"] as const)
      assert.ok(Math.abs(after[AutoMovieEngineBoneIndex[hand]]!.worldPosition.y - before[AutoMovieEngineBoneIndex[hand]]!.worldPosition.y) < 0.08, `${subject} lowers ${hand} after the reaction`);
    return { subject, start: cue, end: end + 0.1, point };
  });
  assert.equal(new Set(onsets).size, performers.length);
  const rhythm = AutoMovieMotionHumanVerdicts.readActingRhythm(take, { focus: spans });
  assert.equal(rhythm.success, true);
  assert.deepEqual(rhythm.warnings?.filter(({ kind }) => kind === "frozen-hold" || kind === "facing-drift") ?? [], []);
});

/**
 * Pins the tracks and shoulder envelope of a walking group.
 *
 * Scenarios:
 *
 * 1. Two side-by-side members keep their marks under the same displacement.
 * 2. The two motion stations place the displayed feet at distinct finish marks.
 * 3. An obstruction on the outer member's mark, intersecting group marks, and
 *    a duplicate member each give a refusal at the owning command.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the distinct station and refusal paths.
 * @evidence contracts/development/testing.md#behavioral-verification Steers through the public group command and resolves the prepared travel's displayed ankles.
 * @evidence contracts/development/testing.md#independent-expectations The authored lateral spacing fixes both tracks' difference and lets a short post obstruct only the outer mark.
 */
describe("group crowd contact", () => {
  /** Check one group frame through the same prepared travel the caller displays. */
  function displayMemberEnd(
    member: IAutoMovieMotionHumanEnsemble.IMember,
    trajectory: IAutoMovieMotionHumanCrowd.ITrajectory,
    start: number,
  ): void {
    const context = motionActionContext(
      member.body,
      {},
      {
        offset: start,
        at: member.place.at,
        yaw: member.place.yaw,
        subject: member.subject,
      },
    );
    const { frame } = trajectory;
    const finish = frame.samples.at(-1)!;
    const route: IAutoMovieMotionHumanBase.IRoute = {
      target: {
        type: "world",
        transform: { position: finish, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      },
      station: {
        slot: 0,
        formation: {
          frame,
          blocks: [
            {
              count: 1,
              layout: {
                kind: "line",
                files: 1,
                ranks: 1,
                spacing: { lateral: 1, depth: 1 },
              },
            },
          ],
        },
      },
    };
    const { duration }: Extract<ReturnType<typeof AutoMovieMotionHumanBase.route>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanBase.route(context, route));
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "walk" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "walk", length: duration, fixed: true },
        { name: "rest", length: 0.5, still: true },
      ],
    }));
    const base: Extract<ReturnType<typeof AutoMovieMotionHumanBase.travel>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanBase.travel(context, {
      ...route,
      phases,
      start: "walk",
      end: "rest",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(member.body, motion);
    const { bones } = motionActionContext.prepareDisplay(member.body)(
      read((duration + motion.end) / 2, [], undefined, context.entry.posture),
    );
    const left: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const right: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(nclose((left.x + right.x) / 2, finish.x, tolerance) &&
      nclose((left.z + right.z) / 2, finish.z, tolerance), `${member.subject} displays its own finish mark`);
  }

  test("Pins the tracks and shoulder envelope of a walking group", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const start: number = 2;
    const marks: readonly IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
    ];
    const input: IAutoMovieMotionHumanEnsemble.IInput = {
      id: "together",
      seed: "promenade",
      count: 2,
      bodies: [body],
      places: marks.map((at) => ({ at, yaw: 0 })),
    };
    const request: IAutoMovieMotionHumanGroup.ICrowd = {
      ensemble: createGroup(input),
      groups: [{ index: 0, members: [0, 1] }],
      goals: marks.map(({ x, y }) => [{ x, y, z: 2.5 }]),
      gait: "walk",
      start,
      end: 9,
    };
    const result: IAutoMovieMotionHumanGroup.ICrowdResult = AutoMovieMotionHumanGroup.crowd(
      request,
    );
    if (!result.success) throw new Error(result.errors[0]!.reason);
    assert.ok(result.value !== null);
    const [first, second] = result.value.trajectories;
    assert.ok(first!.frame.samples.length === second!.frame.samples.length &&
      first!.arrival !== null && second!.arrival === first!.arrival &&
      first!.frame.samples.every(({ time, x, y, z }, i): boolean => {
        const next = second!.frame.samples[i]!;
        return next.time === time && vclose(next, { x: x + 2, y, z }, 1e-9);
      }), "the grouped travel preserves distinct member marks");
    for (const member of request.ensemble.members)
      displayMemberEnd(member, result.value.trajectories[member.index]!, start);

    const obstruction: IAutoMovieMotionHumanGroup.ICrowdResult = AutoMovieMotionHumanGroup.crowd(
      {
        ...request,
        obstacles: [
          {
            subject: "post",
            bottom: 0,
            top: 2,
            footprint: [
              { x: 1.95, y: 0, z: -0.05 },
              { x: 2.05, y: 0, z: -0.05 },
              { x: 2.05, y: 0, z: 0.05 },
              { x: 1.95, y: 0, z: 0.05 },
            ],
          },
        ],
      },
    );
    assert.ok(!obstruction.success && obstruction.errors[0]!.kind === "participant" &&
      obstruction.errors[0]!.axis === "crowd" && obstruction.errors[0]!.value === "post", "the shoulder envelope includes the outer mark");
    const overlap: IAutoMovieMotionHumanGroup.ICrowdResult = AutoMovieMotionHumanGroup.crowd(
      {
        ...request,
        ensemble: createGroup({
          ...input,
          places: marks.map(() => ({ at: marks[0]!, yaw: 0 })),
        }),
      },
    );
    assert.ok(!overlap.success && overlap.errors[0]!.kind === "participant" && overlap.errors[0]!.axis === "crowd", "group travel refuses intersecting opening marks");
    const duplicate: IAutoMovieMotionHumanGroup.ICrowdResult = AutoMovieMotionHumanGroup.crowd(
      {
        ...request,
        groups: [{ index: 0, members: [0, 0] }],
      },
    );
    assert.ok(!duplicate.success && duplicate.errors[0]!.kind === "parameter" && duplicate.errors[0]!.axis === "groups[0].members", "each member is assigned to one group once");
  });
});

/**
 * Pins prepared human steering with an authored planar contact response.
 *
 * Scenarios
 *
 * 1. A receding wall overlaps the shoulder disc briefly. A normal force on
 *    that overlap leaves an outward displacement on the accepted travel frame.
 * 2. A persistent overlap between two shoulder discs refuses human travel
 *    even when a pressure law is present.
 * 3. An invalid pressure coefficient refuses on its input axis.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the transient overlap, persistent refusal, and coefficient boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Reads prepared travel frames and refusals from the public group command.
 * @evidence contracts/development/testing.md#independent-expectations The authored shoulder breadth and wall motion fix the overlap and its outward normal. Coincident starts force persistent overlap independently of the pace draw.
 */
describe("group crowd pressure", () => {
  test("Pins prepared human steering with an authored planar contact response", async () => {
    const body = await humanFixtureBody("m-average");
    const start: number = 2;
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const destination: IAutoMovieVector3 = { x: 0, y: 0, z: 3 };
    const panic: IAutoMovieSteerCrowd.IPanic = {
      body: 1000,
      friction: 0,
      speed: 1,
    };
    const request: IAutoMovieMotionHumanGroup.ICrowd = {
      ensemble: createGroup({
        id: "pressure",
        seed: "receding",
        count: 1,
        bodies: [body],
        places: [{ at: origin, yaw: 0 }],
      }),
      goals: [[destination]],
      gait: "walk",
      start,
      end: start + 0.5,
      mood: "panic",
      panic,
    };
    const radius: number =
      body.measure.shoulderHalfWidth + body.measure.upperArmRadius;
    const depth: number = AutoMovieEngineFilmTolerance.REFINEMENT * 0.8;
    const face: number = -radius + depth;
    const wall: IAutoMovieMotionHumanObstacle = {
      subject: "recedingWall",
      bottom: 0,
      top: 2,
      footprint: [
        { x: face - 1, y: 0, z: -2 },
        { x: face, y: 0, z: -2 },
        { x: face, y: 0, z: 2 },
        { x: face - 1, y: 0, z: 2 },
      ],
      // The 0.8 mm overlap clears before the second integration knot.
      motion: (t: number): IAutoMovieMotionHumanObstacle.IMotionResult => ({
        position: { x: -0.06 * (t - start), y: 0, z: 0 },
        yaw: 0,
      }),
    };
    const pressed: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd({ ...request, obstacles: [wall] });
    const unforced: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd({
        ...request,
        obstacles: [wall],
        panic: { ...panic, body: 0 },
      });
    if (!pressed.success) throw new Error(pressed.errors[0]!.reason);
    assert.ok(pressed.value !== null);
    if (!unforced.success) throw new Error(unforced.errors[0]!.reason);
    assert.ok(unforced.value !== null);
    const samples = pressed.value.trajectories[0]!.frame.samples;
    const reference = unforced.value.trajectories[0]!.frame.samples;
    assert.ok(samples[0]?.x === origin.x &&
        samples.at(-1)?.time === request.end &&
        samples.some(({ x }, i): boolean => x > reference[i]!.x + 1e-6), "the prepared normal response moves away from the receding wall");

    const overlap: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd({
        ...request,
        ensemble: createGroup({
          ...request.ensemble.input,
          count: 2,
          places: [
            { at: origin, yaw: 0 },
            { at: origin, yaw: 0 },
          ],
        }),
        goals: [[destination], [destination]],
      });
    assert.ok(!overlap.success &&
        overlap.errors[0]!.kind === "participant" &&
        overlap.errors[0]!.axis === "crowd", "persistent shoulder overlap still refuses a travel station");

    const invalid: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd({
        ...request,
        panic: { ...panic, friction: -1 },
      });
    assert.ok(!invalid.success &&
        invalid.errors[0]!.kind === "parameter" &&
        invalid.errors[0]!.axis === "panic.friction", "the negative coefficient identifies its authored axis");
  });
});

/**
 * Pins the prepared travel of two people releasing a shallow shoulder contact.
 *
 * Scenarios:
 * 1. Each walker starts at its own mark and moves outward sooner with
 *    compression enabled. All later output samples clear both shoulder discs.
 * 2. At exact touching distance the same setting adds no motion.
 * 3. A deeper overlap between distinct marks still refuses public travel.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Distinguishes shallow release, the zero-depth boundary, and persistent overlap.
 * @evidence contracts/development/testing.md#behavioral-verification Reads both prepared human travel frames through the public group command.
 * @evidence contracts/development/testing.md#independent-expectations Authored shoulder breadth and opposing marks determine the contact depth, outward directions and clearance. The control holds the desired speed and all other inputs fixed.
 */
describe("group crowd pressure pair", () => {
  test("Pins the prepared travel of two people releasing a shallow shoulder contact", async () => {
    const body = await humanFixtureBody("m-average");
    const breadth: number =
      2 * (body.measure.shoulderHalfWidth + body.measure.upperArmRadius);
    const depth: number = 0.8 * AutoMovieEngineFilmTolerance.REFINEMENT;
    const start: number = 2;
    const end: number = start + 0.5;
    const panic: IAutoMovieSteerCrowd.IPanic = {
      body: 1000,
      friction: 0,
      speed: 1,
    };
    const directions: readonly number[] = [-1, 1];

    function steer(
      overlap: number,
      pressure: number,
    ): IAutoMovieMotionHumanGroup.ICrowdResult {
      const places = directions.map((sign) => ({
        at: { x: (sign * (breadth - overlap)) / 2, y: 0, z: 0 },
        yaw: 90 * sign,
      }));
      return AutoMovieMotionHumanGroup.crowd({
        ensemble: createGroup({
          id: "shoulders",
          seed: "release",
          count: 2,
          bodies: [body],
          places,
        }),
        goals: places.map(({ at }, i) => [
          { x: at.x + 2 * directions[i]!, y: 0, z: 0 },
        ]),
        gait: "walk",
        mood: "panic",
        panic: { ...panic, body: pressure },
        start,
        end,
      });
    }

    const pressed = steer(depth, panic.body);
    const unforced = steer(depth, 0);
    const touches = steer(0, panic.body);
    const untouched = steer(0, 0);
    const persistent = steer(breadth / 4, panic.body);
    if (!pressed.success) throw new Error(pressed.errors[0]!.reason);
    if (!unforced.success) throw new Error(unforced.errors[0]!.reason);
    if (!touches.success) throw new Error(touches.errors[0]!.reason);
    if (!untouched.success) throw new Error(untouched.errors[0]!.reason);

    const left = pressed.value.trajectories[0]!.frame.samples;
    const right = pressed.value.trajectories[1]!.frame.samples;
    assert.ok(nclose(right[0]!.x - left[0]!.x, breadth - depth, 1e-9) &&
        left.slice(1).every(
          ({ x }, i): boolean => right[i + 1]!.x - x >= breadth,
        ), "the marks start in shallow contact and later prepared positions clear it");
    for (const [i, sign] of directions.entries()) {
      const samples = pressed.value.trajectories[i]!.frame.samples;
      const reference = unforced.value.trajectories[i]!.frame.samples;
      const touching = touches.value.trajectories[i]!.frame.samples;
      const zero = untouched.value.trajectories[i]!.frame.samples;
      assert.ok(samples[0]!.time === start &&
          samples.at(-1)!.time === end &&
          nclose(samples[0]!.x, (sign * (breadth - depth)) / 2, 1e-9) &&
          samples.every(
            ({ x, z }, k): boolean =>
              sign * x >= (breadth - depth) / 2 - 1e-9 &&
              sign * x <= (breadth - depth) / 2 + 2 &&
              nclose(z, 0, 1e-9) &&
              (k === 0 || sign * (x - samples[k - 1]!.x) > 0),
          ) &&
          sign * (samples.at(-1)!.x - reference.at(-1)!.x) > 1e-6, `member ${i} starts at its mark and steers farther along its outward route`);
      assert.ok(touching.every(
          ({ x, z }, k): boolean =>
            nclose(x, zero[k]!.x, 1e-9) && nclose(z, zero[k]!.z, 1e-9),
        ), `member ${i} receives no added pressure without penetration`);
    }
    assert.ok(!persistent.success &&
        persistent.errors[0]!.kind === "participant" &&
        persistent.errors[0]!.axis === "crowd" &&
        persistent.errors[0]!.value === "shoulders.1", "an unresolved overlap between different people still refuses travel");
  });
});

/**
 * Pins the handoff from calm crowd steering to displayed human travel.
 *
 * Scenarios:
 *
 * 1. Two walkers take parallel paths from a nonzero film second. Their crowd
 *    frames preserve member order and each walker arrives.
 * 2. A station on the first frame sets the displayed finishing mark. Both
 *    feet stay fixed through the rest phase.
 * 3. Calm steering refuses overlapping members. Panic requires an authored
 *    response even when the marks and goals are admissible.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the film-clock handoff, displayed landing, and two refusal axes.
 * @evidence contracts/development/testing.md#behavioral-verification Feeds the public group command's trajectory into the public station and travel commands and resolves displayed feet by forward kinematics.
 * @evidence contracts/development/testing.md#independent-expectations The parallel authored marks fix the frame order and lateral coordinates, the station's last sample fixes the finishing mark, and the authored rest requires both closing plants.
 */
describe("group crowd station", () => {
  test("Pins the handoff from calm crowd steering to displayed human travel", async () => {
    const body = await humanFixtureBody("m-average");
    const start: number = 2;
    const end: number = 9;
    const marks: readonly IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
    ];
    const input: IAutoMovieMotionHumanEnsemble.IInput = {
      id: "walkers",
      seed: "parallel",
      count: 2,
      bodies: [body],
    };
    const request: IAutoMovieMotionHumanGroup.ICrowd = {
      ensemble: createGroup({
        ...input,
        places: marks.map((at) => ({ at, yaw: 0 })),
      }),
      gait: "walk",
      start,
      end,
      goals: marks.map(({ x, y }) => [{ x, y, z: 2 }]),
    };
    const crowd: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd(request);
    if (!crowd.success) throw new Error(crowd.errors[0]!.reason);
    assert.ok(crowd.value !== null);
    assert.ok(crowd.value.trajectories.length === marks.length &&
        crowd.value.trajectories.every(
          ({ frame, arrival }, i): boolean =>
            arrival !== null &&
            arrival > start &&
            arrival <= end &&
            frame.samples[0]?.time === start &&
            frame.samples.at(-1)?.time === end &&
            frame.samples.every((sample) => nclose(sample.x, marks[i]!.x, 1e-9)),
        ), "both members arrive in their own lanes on the film clock");

    const { frame } = crowd.value.trajectories[0]!;
    const finish = frame.samples.at(-1)!;
    const member = request.ensemble.members[0]!;
    const context = motionActionContext(
      body,
      {},
      {
        offset: start,
        at: member.place.at,
        yaw: member.place.yaw,
        subject: member.subject,
      },
    );
    const route: IAutoMovieMotionHumanBase.IRoute = {
      target: {
        type: "world",
        transform: {
          position: { x: 0, y: 0, z: 4 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
      station: requireMotionValue(AutoMovieMotionHumanGroup.station({
        ensemble: request.ensemble,
        member,
        formation: {
          frame,
          blocks: [
            {
              count: 1,
              layout: {
                kind: "line",
                files: 1,
                ranks: 1,
                spacing: { lateral: 1, depth: 1 },
              },
            },
          ],
        },
      })),
    };
    const { duration }: Extract<ReturnType<typeof AutoMovieMotionHumanBase.route>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanBase.route(context, route));
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "walk" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "walk", length: duration, fixed: true },
        { name: "rest", length: 0.5, still: true },
      ],
    }));
    const base: Extract<ReturnType<typeof AutoMovieMotionHumanBase.travel>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanBase.travel(context, {
      ...route,
      phases,
      start: "walk",
      end: "rest",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = motionActionContext.prepareDisplay(body);
    const settled: number = (duration + motion.end) / 2;
    const { bones }: { bones: IAutoMovieResolvedBones } = display(
      read(settled, [], undefined, context.entry.posture),
    );
    const left: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const right: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(nclose((left.x + right.x) / 2, finish.x, tolerance) &&
        nclose((left.z + right.z) / 2, finish.z, tolerance), "the displayed ankles finish at the station mark");
    const later: number = (settled + motion.end) / 2;
    const { bones: laterBones } = display(
      read(later, [], undefined, context.entry.posture),
    );
    const share: number = settled / motion.end;
    for (const part of ["leftFoot", "rightFoot"] as const) {
      const index: number = AutoMovieEngineBoneIndex[part];
      assert.ok(motion.contacts.some(
          (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
            contact.part === part &&
            contact.kind === "plant" &&
            contact.support.kind === "ground" &&
            contact.start <= share &&
            contact.end === 1,
        ) &&
          vclose(
            bones[index]!.worldPosition,
            laterBones[index]!.worldPosition,
            AutoMovieEngineFilmTolerance.SLIP,
          ), `the ${part} ground plant continues through the rest`);
    }

    const overlap: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd({
        ...request,
        mood: "calm",
        ensemble: createGroup({
          ...input,
          places: [
            { at: marks[0]!, yaw: 0 },
            { at: { x: 0.05, y: 0, z: 0 }, yaw: 0 },
          ],
        }),
      });
    assert.ok(!overlap.success &&
        overlap.errors[0]!.kind === "participant" &&
        overlap.errors[0]!.axis === "crowd", "calm crowd travel refuses overlapping members");
    const unconfigured: IAutoMovieMotionHumanGroup.ICrowdResult =
      AutoMovieMotionHumanGroup.crowd({ ...request, mood: "panic" });
    assert.ok(!unconfigured.success &&
        unconfigured.errors[0]!.kind === "parameter" &&
        unconfigured.errors[0]!.axis === "mood", "panic without a pressure law is refused");
  });
});

/**
 * Pins the public commands for laying out and moving an ensemble.
 *
 * Scenarios:
 *
 * 1. Resolve one performer and formation station per member.
 * 2. Advance two straight queue ranks into their vacated marks.
 * 3. Steer one performer to an unobstructed goal and refuse an empty list.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the formation and queue decisions.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the Group entry with a fixed formation and typed goals.
 * @evidence contracts/development/testing.md#independent-expectations The vacated marks follow from the authored queue, and the unobstructed goal is fixed in world coordinates.
 */
describe("group travel", () => {
  test("Pins the public commands for laying out and moving an ensemble", async () => {
    const body = await humanFixtureBody("m-average");
    const head = { x: 0, y: 0, z: 0 };
    const follower = { x: 0, y: 0, z: -1 };
    const exit = { x: 0, y: 0, z: 1 };
    const ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble =
      createGroup({
        id: "ticket",
        seed: "queue",
        count: 2,
        bodies: [body],
        places: [
          { at: head, yaw: 0 },
          { at: follower, yaw: 0 },
        ],
      });
    const formation: IAutoMovieMotionHumanFormation = {
      frame: { kind: "fixed", at: head, heading: 0 },
      blocks: [
        {
          count: 2,
          layout: {
            kind: "line",
            files: 2,
            ranks: 1,
            spacing: { lateral: 1, depth: 1 },
          },
        },
      ],
    };
    const performers = AutoMovieMotionHumanGroup.performers(ensemble);
    const station = requireMotionValue(AutoMovieMotionHumanGroup.station({
      ensemble,
      formation,
      member: ensemble.members[1]!,
      end: 6,
    }));
    assert.ok(performers.length === 2 &&
        vclose(performers[1]!.at, follower, 1e-9) &&
        station.slot === 1 && station.end === 6, "performer marks and station carry member order");
    const moves = requireMotionValue(AutoMovieMotionHumanGroup.queue({
      ensemble,
      exit,
      time: 2,
      delay: 0.5,
    }));
    assert.ok(moves.length === 2 && nclose(moves[0]!.time, 2, 1e-9) &&
        moves[1]!.time > 2.5 && nclose(moves[1]!.facing, 0, 1e-9) &&
        vclose(moves[0]!.path[1]!, exit, 1e-9) &&
        vclose(moves[1]!.path[1]!, head, 1e-9), "the next rank waits and then takes the head's mark");
    const solo = createGroup({
      id: "solo",
      seed: "crowd",
      count: 1,
      bodies: [body],
      places: [{ at: head, yaw: 0 }],
    });
    const steered = AutoMovieMotionHumanGroup.crowd({
      ensemble: solo,
      gait: "walk",
      start: 0,
      end: 4,
      goals: [[exit]],
    });
    assert.ok(steered.success && steered.value !== null && steered.value.trajectories[0]!.arrival !== null, "one unobstructed member arrives");
    const omitted = AutoMovieMotionHumanGroup.crowd({
      ensemble: solo,
      gait: "walk",
      start: 0,
      end: 4,
      goals: [[]],
    });
    assert.ok(!omitted.success && omitted.errors[0]!.axis === "goals", "an empty goal list is refused");
    const invalid = AutoMovieMotionHumanGroup.crowd({
      ensemble: solo,
      gait: "walk",
      mood: "panic",
      start: 2,
      end: 1,
      goals: [[]],
      panic: { body: -1, friction: -2, speed: 0 },
    });
    assert.ok(!invalid.success);
    assert.deepEqual(invalid.errors.map(({ path, location }) => [path, location?.filmTime]), [
      ["end", 2],
      ["goals", 2],
      ["panic.body", 2],
      ["panic.friction", 2],
      ["panic.speed", 2],
    ]);
  });
});

/**
 * Check ensemble identities, placements and stable seeded attributes.
 *
 * Scenarios:
 *
 * 1. Generate `cast.0`, `cast.1` and `cast.2` at x = 10, 11 and 12 m. The first
 *    member keeps its place and seeded morale in a one-member cast.
 * 2. Generate `other.0` at x = 30 m. Refuse an empty cast on `cast.count`.
 * 3. Keep indexed places and role picks equivalent across shorthand and tagged
 *    inputs. Read each rule placement once. Refuse a formation and places together.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases specify ensemble names, placement spacing and empty input.
 * @evidence contracts/development/testing.md#behavioral-verification The public group constructor receives a canonical body, authored places and a morale distribution. The repeat changes the count to check the first member's keyed draw.
 * @evidence contracts/development/testing.md#independent-expectations The identity pattern and callback's one-metre indexing determine the expected names and locations.
 */
describe("ensemble human ensemble", () => {
  function refusal(
    input: IAutoMovieMotionHumanEnsemble.IInput,
  ): string {
    return readMotionFinding(AutoMovieMotionHumanGroup.create(input)).path;
  }

  test("Check ensemble identities, placements and stable seeded attributes", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    function build(
      id: string,
      count: number,
      origin: number,
    ): IAutoMovieMotionHumanEnsemble.IEnsemble {
      return createGroup({
        id,
        count,
        seed: "members",
        bodies: [body],
        attributes: { morale: { mean: 0.5, spread: 0.1, shape: "uniform" } },
        places: (index: number): IAutoMovieMotionHumanEnsemble.IPlace => ({
          at: { x: origin + index, y: 0, z: 0 },
          yaw: 0,
        }),
      });
    }
    const many: IAutoMovieMotionHumanEnsemble.IEnsemble = build("cast", 3, 10);
    const one: IAutoMovieMotionHumanEnsemble.IEnsemble = build("cast", 1, 10);
    const other: IAutoMovieMotionHumanEnsemble.IEnsemble = build("other", 1, 30);
    const applause = AutoMovieMotionHumanGroup.applause({ ensemble: many, start: 1, end: 2, sync: 1 });
    assert.ok(applause.success);
    assert.deepEqual(applause.value, many.members.map(({ index }) => ({ member: index, claps: [1, 1.5] })));
    const unavailable = AutoMovieMotionHumanGroup.applause({ ensemble: many, start: 1, end: 2 ** 32, sync: 1 });
    assert.ok(!unavailable.success);
    assert.equal(unavailable.value, null);
    assert.deepEqual(unavailable.errors.map(({ axis, reason }) => [axis, reason]), [
      ["count", "A beat track's cue count exceeds array capacity"],
    ]);
    assert.deepEqual([...many.members, ...other.members].map((member) => member.subject), ["cast.0", "cast.1", "cast.2", "other.0"], "member identities");
    assert.ok(many.members.every((member, index) =>
        nclose(member.place.at.x, 10 + index, 1e-12),
      ) &&
        nclose(other.members[0]!.place.at.x, 30, 1e-12), "member places follow the indexed rules");
    const first: IAutoMovieMotionHumanEnsemble.IMember = many.members[0]!;
    const solo: IAutoMovieMotionHumanEnsemble.IMember = one.members[0]!;
    assert.ok(vclose(first.place.at, solo.place.at, 1e-12) &&
        nclose(first.place.yaw, solo.place.yaw, 1e-12) &&
        first.attributes.morale !== undefined &&
        first.attributes.morale === solo.attributes.morale, "the first member keeps its place and seeded morale when the count changes");
    assert.deepEqual(refusal({ ...many.input, count: 0 }), "cast.count", "no members");

    const values: readonly IAutoMovieMotionHumanEnsemble.IPlace[] = [
      { at: { x: 4, y: 0, z: 1 }, yaw: 10 },
      { at: { x: 8, y: 0, z: 2 }, yaw: 20 },
      { at: { x: 12, y: 0, z: 3 }, yaw: 30 },
    ];
    const input: IAutoMovieMotionHumanEnsemble.IInput = {
      id: "cast",
      seed: "members",
      count: 3,
      bodies: [body],
      places: values,
      roles: {
        lead: { count: 1, pick: [1] },
        rear: { count: 1, pick: "rear" },
      },
    };
    const shorthand: IAutoMovieMotionHumanEnsemble.IEnsemble =
      createGroup(input);
    const tagged: IAutoMovieMotionHumanEnsemble.IEnsemble =
      createGroup({
        ...input,
        places: { type: "list", values },
        roles: {
          lead: { count: 1, pick: { type: "indices", indices: [1] } },
          rear: { count: 1, pick: { type: "rank", rank: "rear" } },
        },
      });
    assert.ok(tagged.members.every(
        (member: IAutoMovieMotionHumanEnsemble.IMember, index: number): boolean =>
          nclose(member.place.at.x, values[index]!.at.x, 1e-12) &&
          nclose(member.place.at.x, shorthand.members[index]!.place.at.x, 1e-12) &&
          member.role === shorthand.members[index]!.role,
      ), "tagged placement and role selection preserve the member order");
    assert.deepEqual(tagged.members.map(
        (member: IAutoMovieMotionHumanEnsemble.IMember): string | null =>
          member.role,
      ), [null, "lead", "rear"], "indices and rear select the intended members");
    const reads: number[] = [];
    const ruled: IAutoMovieMotionHumanEnsemble.IEnsemble =
      createGroup({
        ...input,
        places: {
          type: "rule",
          read: (index: number): IAutoMovieMotionHumanEnsemble.IPlace => {
            reads.push(index);
            return values[index]!;
          },
        },
      });
    assert.deepEqual(reads, [0, 1, 2], "one placement rule read per member");
    assert.ok(ruled.members.every(
        (member: IAutoMovieMotionHumanEnsemble.IMember, index: number): boolean =>
          nclose(member.place.at.x, values[index]!.at.x, 1e-12),
      ), "the tagged rule places the same members");
    const conflict: IAutoMovieMotionHumanEnsemble.IInput = {
      ...input,
      formation: {
        blocks: [
          {
            count: 3,
            layout: {
              kind: "line",
              ranks: 1,
              files: 3,
              spacing: { lateral: 0.6, depth: 0.4 },
            },
          },
        ],
        frame: { kind: "fixed", at: { x: 0, y: 0, z: 0 }, heading: 0 },
      },
    };
    assert.deepEqual(refusal(conflict), "cast.places", "two placement authorities");
  });
});
