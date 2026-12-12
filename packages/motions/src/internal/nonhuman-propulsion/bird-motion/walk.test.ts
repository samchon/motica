import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity, AutoMovieEngineFilmTolerance, AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieArticulatedRig, IAutoMovieEntity, IAutoMovieJointSpherical, IAutoMovieMotionTrajectory, IAutoMovieQuaternion, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieMotionBird } from "../../../entity/AutoMovieMotionBird";
import { walk as birdWalk } from "./walk";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Verify the alternating contact clock and grounded soles of a bird walk.
 *
 * Scenarios:
 * 1. A one-second stride places the opposite foot half a second later and
 *    leaves one eighth of a second of overlap between both stance windows.
 * 2. The planted sole stays on the floor across shuffled samples.
 * 3. A course outside the supplied walking speed range keeps its refusal.
 */
describe("entity bird walk", () => {
  type Foot = AutoMovieMotionBird.WalkFoot;
  type Link = "body" | Foot | `${Foot}Hip` | `${Foot}Knee`;

  const ROTATION: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const JOINT: IAutoMovieJointSpherical = {
    type: "spherical",
    axes: {
      flexion: { x: 1, y: 0, z: 0 },
      abduction: { x: 0, y: 0, z: 1 },
      twist: { x: 0, y: 1, z: 0 },
    },
    limit: { type: "free" },
  };

  test("verify the alternating contact clock and grounded soles of a bird walk", () => {
    const entity: IAutoMovieEntity<Link> = birdRig();
    const props: AutoMovieMotionBird.IWalk<Link> = {
      entity,
      trajectory: walkingCourse(0.25),
      body: { withers: 0.46, hip: 0.46 },
      reference: 0.46,
      gait: {
        rows: [{ speed: 0.25, stride: 1, deviation: 0, stance: 0.625 }],
        bob: 0,
        nod: { range: 0, timing: "bob" },
        fold: { legs: 0 },
        lift: { legs: 0.1 },
      },
    };
    const walk: ReturnType<typeof birdWalk<Link>> =
      birdWalk(props);
    if (!walk.success) throw new Error(walk.errors.map(({ axis, reason }) => `${axis}: ${reason}`).join("\n"));
    const { plan, footfalls } = walk.value;
    const stanceAt = (t: number): Foot[] =>
      footfalls.stances
        .filter(({ start, end }): boolean => start <= t && t < end)
        .map(({ effector }): Foot => effector)
        .sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0));
    equals(
      "double support after the left touchdown",
      stanceAt(1.0625),
      ["leftFoot", "rightFoot"],
    );
    equals("left stance after the overlap", stanceAt(1.25), [
      "leftFoot",
    ]);
    equals("right stance one half-stride later", stanceAt(1.75), [
      "rightFoot",
    ]);
    const placed: IAutoMovieEntity.IPrepared<Link> =
      AutoMovieEngineEntity.prepare(entity);
    const foot = (t: number, sole: Foot): IAutoMovieVector3 =>
      placed.pose(plan.pose(t)).effectors[sole]!.position;
    const left: IAutoMovieVector3 = foot(1.25, "leftFoot");
    const right: IAutoMovieVector3 = foot(1.75, "rightFoot");
    predicate(
      "grounded soles remain at fixed world contacts across shuffled reads",
      nclose(left.y, 0, AutoMovieEngineFilmTolerance.RIGID) &&
        nclose(right.y, 0, AutoMovieEngineFilmTolerance.RIGID) &&
        vclose(foot(1.375, "leftFoot"), left, AutoMovieEngineFilmTolerance.SLIP) &&
        vclose(foot(1.875, "rightFoot"), right, AutoMovieEngineFilmTolerance.SLIP) &&
        vclose(foot(1.25, "leftFoot"), left),
    );

    const tooFast: ReturnType<typeof birdWalk<Link>> =
      birdWalk({ ...props, trajectory: walkingCourse(1) });
    predicate(
      "a speed outside the supplied walking table retains its refusal",
      !tooFast.success && tooFast.errors[0]?.axis === "trajectory.speed",
    );
  });


  function walkingCourse(speed: number): IAutoMovieMotionTrajectory.IPlan {
    const result: ReturnType<
      typeof AutoMovieEngineMotionTrajectoryPlanner.plan
    > = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 1 }],
      cruise: speed,
      startSpeed: speed,
      endSpeed: speed,
    });
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  function birdRig(): IAutoMovieEntity<Link> {
    const bones: IAutoMovieArticulatedRig.IBone<Link>[] = [
      {
        bone: "body",
        parent: null,
        rest: transform(0, 0, 0),
        joint: { type: "fixed" },
      },
    ];
    const effectors: IAutoMovieEntity<Link>["effectors"] = [];
    for (const [foot, side, x] of [
      ["leftFoot", "left", 0.09],
      ["rightFoot", "right", -0.09],
    ] as const) {
      const hip: Link = `${foot}Hip`;
      const knee: Link = `${foot}Knee`;
      bones.push(
        { bone: hip, parent: "body", rest: transform(x, 0.46, 0), joint: JOINT },
        { bone: knee, parent: hip, rest: transform(0, -0.24, 0.14), joint: JOINT },
        {
          bone: foot,
          parent: knee,
          rest: transform(0, -0.22, -0.14),
          joint: JOINT,
        },
      );
      effectors.push({
        id: foot,
        kind: "foot",
        side,
        link: foot,
        chain: [hip, knee, foot],
        contact: { position: { x: 0, y: 0, z: 0 }, rotation: ROTATION },
      });
    }
    return {
      id: "walking-bird",
      profile: null,
      rig: { id: "walking-bird", bones },
      bodies: [],
      sites: [],
      slots: [],
      effectors,
    };
  }

  function transform(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: ROTATION,
      scale: { x: 1, y: 1, z: 1 },
    };
  }
});
