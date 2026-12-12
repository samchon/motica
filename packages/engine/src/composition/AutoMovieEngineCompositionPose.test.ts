import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import type { IAutoMovieFramingGoal, IAutoMoviePhysicalSegment, IAutoMovieResolveRelationalGoal, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { PhysicalModelFixtures } from "../internal/test/engine/PhysicalModelFixtures";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { AutoMovieEngineCompositionPose } from "./AutoMovieEngineCompositionPose";

describe("AutoMovieEngineCompositionPose.prepareResolveFraming", (): void => {
  /**
   * `AutoMovieEngineCompositionPose.resolveFraming` places a camera so the
   * subjects' enclosing sphere fills the declared share of the vertical field of
   * view, at distance `d = r / (fill tan(fov / 2))`.
   *
   * Goal: fill 0.5, field of view pi / 2 (so tan(fov / 2) = 1).
   *
   * Scenarios:
   *
   * 1. One unit sphere at the origin, bearing 0: radius 1, distance 2, camera (0, 0,
   *    2).
   * 2. Two unit spheres at x = -2 and x = 2, bearing pi / 2: target (0, 0, 0),
   *    radius 3, distance 6, camera (6, 0, 0).
   * 3. An unknown subject, a fill of 0 and no subjects are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes one and two enclosing spheres and the unknown subject, zero fill and empty subject refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls CompositionPose.resolveFraming with resident subject spheres and authored bearing, fill and field of view, then checks the returned target, radius and camera coordinates.
   * @evidence contracts/development/testing.md#independent-expectations The symmetric spheres centred at x = -2 and x = 2 with radius 1 extend to x = -3 and +3. At half fill and a right-angle field, camera distances are twice the measured radii along the declared bearings.
   */
  test("AutoMovieEngineCompositionPose.resolveFraming places a camera so the subjects' enclosing sphere fills the declared share of the vertical field of view, at distance d = r / (fill tan(fov / 2))", (): void => {
    function goal(
      subjects: string[],
      bearing: number,
      fill: number = 0.5,
    ): IAutoMovieFramingGoal {
      return {
        subjects,
        fill,
        bearing,
        elevation: 0,
        fieldOfView: Math.PI / 2,
      };
    }
    const state = {
      a: { center: { x: 0, y: 0, z: 0 }, radius: 1 },
      left: { center: { x: -2, y: 0, z: 0 }, radius: 1 },
      right: { center: { x: 2, y: 0, z: 0 }, radius: 1 },
    };
    const prepareOne = AutoMovieEngineCompositionPose.prepareResolveFraming(
      goal(["a"], 0),
    );
    assert.ok(prepareOne.success);
    const oneResult = prepareOne.value(state);
    assert.ok(oneResult.success);
    const one = oneResult.value;
    assert.ok(nclose(one.radius, 1, 1e-12), "one radius");
    assert.ok(nclose(one.position.x, 0, 1e-12) &&
        nclose(one.position.y, 0, 1e-12) &&
        nclose(one.position.z, 2, 1e-12), "one camera");
    const prepareTwo = AutoMovieEngineCompositionPose.prepareResolveFraming(
      goal(["left", "right"], Math.PI / 2),
    );
    assert.ok(prepareTwo.success);
    const twoResult = prepareTwo.value(state);
    assert.ok(twoResult.success);
    const two = twoResult.value;
    assert.deepEqual(two.target, { x: 0, y: 0, z: 0 }, "two target");
    assert.ok(nclose(two.radius, 3, 1e-12), "two radius");
    assert.ok(nclose(two.position.x, 6, 1e-12) &&
        nclose(two.position.y, 0, 1e-12) &&
        nclose(two.position.z, 0, 1e-12), "two camera");
    const prepareMissing = AutoMovieEngineCompositionPose.prepareResolveFraming(goal(["ghost"], 0));
    assert.ok(prepareMissing.success);
    const missing = prepareMissing.value(state);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.deepEqual(
      missing.errors.map(({ path, value, reason }) => [path, value, reason]),
      [["$framing.goal.subjects[0]", "ghost", "Unknown framed subject ghost"]],
    );
    const preparePartial = AutoMovieEngineCompositionPose.prepareResolveFraming(goal(["a", "ghost"], 0));
    assert.ok(preparePartial.success);
    const partial = preparePartial.value(state);
    assert.ok(!partial.success);
    assert.deepEqual(partial.value, one, "the bound that resolved still yields a camera");
    assert.deepEqual(partial.errors.map(({ path, value }) => [path, value]), [
      ["$framing.goal.subjects[1]", "ghost"],
    ]);
    const zero = AutoMovieEngineCompositionPose.prepareResolveFraming(goal(["a"], 0, 0));
    assert.ok(!zero.success);
    assert.equal(zero.value, null);
    assert.deepEqual(zero.errors.map(({ path, value }) => [path, value]), [["$framing.goal.fill", 0]]);
    const empty = AutoMovieEngineCompositionPose.prepareResolveFraming(goal([], 0));
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.deepEqual(empty.errors.map(({ path, value }) => [path, value]), [["$framing.goal.subjects", []]]);
  });
});

describe("AutoMovieEngineCompositionPose.prepareMutualGoal", (): void => {
  /** Shoulder height of both people, metres. */
  const SHOULDER: number = 1.5;

  /**
   * `resolveMutualGoal` finds where two hands meet. Without a preferred height it
   * is the lowest point of the circle where both comfortable-reach spheres meet,
   * both reaches scaled alike when they do not; with one it is the point along
   * the shoulder line where both arms are the same share of their reaches, at
   * that height clamped into the band both straight arms reach.
   *
   * Both people have a 0.6 m comfortable reach and a 0.8 m limit, shoulders at
   * 1.5 m, the second on +X at the given gap.
   *
   * Scenarios:
   *
   * 1. 1 m apart, the spheres meet on the circle at x = 0.5, radius sqrt(0.36 -
   *    0.25) = sqrt(0.11); its lowest point is (0.5, 1.5 - sqrt(0.11), 0), 0.6 m
   *    from each shoulder.
   * 2. 1.5 m apart, both reaches scale by 1.5 / 1.2 = 1.25 to 0.75 m, within the
   *    limit's 4/3, and the spheres touch at the midpoint (0.75, 1.5, 0).
   * 3. 2 m apart needs 5/3 > 4/3: refused, naming the 1.6 m the limits close.
   * 4. 1 m apart preferring 1.2 m: by symmetry the arms share at the midpoint, and
   *    1.2 m lies inside the band 1.5 ± sqrt(0.64 - 0.25), so the point is (0.5,
   *    1.2, 0); preferring 0.5 m clamps to the band's floor.
   * 5. 2 m apart preferring 1.5 m: no point lies within both limits, refused at the
   *    1.6 m the straight arms span.
   * 6. A zero reach, a reach past the limit and coincident shoulders are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names intersecting and disjoint reach spheres, preferred-height retention and clamping, straight-arm limits and malformed sides.
   * @evidence contracts/development/testing.md#behavioral-verification Supplies equal-height shoulder coordinates and reach limits directly to CompositionPose.mutualGoal, then reads the point, reach distances and refusal messages.
   * @evidence contracts/development/testing.md#independent-expectations Equal sphere radii put the goal midway between shoulders. Pythagoras gives the comfortable drop sqrt(0.11) and the straight-arm drop sqrt(0.39). A gap of 1.5 m gives two 0.75 m reaches, and gaps beyond 1.6 m exceed both limits.
   */
  test("resolveMutualGoal finds where two hands meet", (): void => {
    const reach = { reach: 0.6, limit: 0.8 };
    const shoulder = (x: number): IAutoMovieVector3 => ({ x, y: SHOULDER, z: 0 });
    const natural = AutoMovieEngineCompositionPose.prepareMutualGoal({
      a: reach,
      b: reach,
    });
    assert.ok(natural.success);
    function goal(gap: number, height?: number) {
      const prepared =
        height === undefined
          ? natural
          : AutoMovieEngineCompositionPose.prepareMutualGoal({
              a: reach,
              b: reach,
              height,
            });
      assert.ok(prepared.success);
      return prepared.value(shoulder(0), shoulder(gap));
    }
    function at(
      result: ReturnType<typeof goal>,
      point: IAutoMovieVector3,
      distance: number,
    ): boolean {
      return (
        result.success && vclose(result.value.point, point, 1e-12) &&
        nclose(result.value.distance[0], distance, 1e-12) &&
        nclose(result.value.distance[1], distance, 1e-12)
      );
    }

    assert.ok(at(goal(1), { x: 0.5, y: SHOULDER - Math.sqrt(0.11), z: 0 }, 0.6), "intersecting spheres meet at their circle's lowest point");
    assert.ok(at(goal(1.5), { x: 0.75, y: SHOULDER, z: 0 }, 0.75), "apart spheres scale alike until they touch");
    const far = goal(2);
    assert.ok(!far.success && far.value === null, "beyond both limits is refused with the closable gap");
    assert.match(far.errors[0]!.reason, /gap of 2\.000 m/);
    assert.match(far.errors[0]!.fix, /about 1\.600 m/);

    const band: number = Math.sqrt(0.64 - 0.25);
    const preferred = goal(1, 1.2);
    assert.ok(preferred.success && vclose(preferred.value.point, { x: 0.5, y: 1.2, z: 0 }, 1e-12), "a preferred height inside the band is kept at the shared share");
    const below = goal(1, 0.5);
    assert.ok(below.success && vclose(below.value.point, { x: 0.5, y: SHOULDER - band, z: 0 }, 1e-12), "a preferred height below the band clamps to its floor");
    const noBand = goal(2, SHOULDER);
    assert.ok(!noBand.success && noBand.value === null, "no shared band is refused at the straight arms' span");
    assert.match(noBand.errors[0]!.fix, /about 1\.600 m/);

    for (const length of [0, 0.9]) {
      const invalid = AutoMovieEngineCompositionPose.prepareMutualGoal({ a: { ...reach, reach: length }, b: reach });
      assert.ok(!invalid.success && invalid.value === null);
      assert.match(invalid.errors[0]!.reason, /0 < reach <= limit/);
    }
    const overlapping = natural.value(shoulder(0), shoulder(0));
    assert.ok(!overlapping.success && overlapping.value === null);
    assert.match(overlapping.errors[0]!.reason, /different places/);
  });
});

describe("AutoMovieEngineCompositionPose relational goals", (): void => {
  /** How near the reached surface lands on its target, metres: a centimetre. */
  const REACH: number = 0.01;

  /**
   * `resolveRelationalGoal` resolves a goal on another subject's named region,
   * never on a scene coordinate: within its window the performer's surface is
   * reached onto the target, read at the window's start under `freeze` and at the
   * instant under `track`; outside the window the prior pose returns unchanged.
   *
   * Scenarios, two stick men, `a` still and `b` drifting 0.1 m/s along -Z, `a`'s
   * right hand reaching `b`'s head between 1 and 2 s:
   *
   * 1. At 1.5 s under `freeze` the target is where the head was at 1 s, z = -0.5;
   *    under `track` where it is at 1.5 s, z = -0.55; both are reached within a
   *    centimetre, the hand's surface on the frozen point.
   * 2. At 2.5 s, past the window, the goal is inactive, has no point, and the
   *    targets are `a`'s prior pose.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes frozen and tracked reads of a named body region, the centimetre reach limit and inactive restoration of the prior pose.
   * @evidence contracts/development/testing.md#behavioral-verification Calls CompositionPose.relationalGoal on posed stick figures, checks the named region returned by both lock modes and measures the frozen hand's transformed contact point.
   * @evidence contracts/development/testing.md#independent-expectations The target translates as -0.4 - 0.1t metres in Z, giving -0.5 m at the window start and -0.55 m at observation. The transformed hand position must be within the authored 0.01 m tolerance, and after 2 s the fixture's prior pose is returned.
   */
  test("resolveRelationalGoal resolves a goal on another subject's named region, never on a scene coordinate: within its window the performer's surface is reached onto the target, read at the window's start under freeze and at the instant under track; outside the window the prior pose returns unchanged", (): void => {
    const { profile } = PhysicalModelFixtures.stickman();
    function neutral(
      offset: IAutoMovieVector3,
    ): Record<string, IAutoMovieRigidTransform> {
      return Object.fromEntries(
        profile.segments.map(
          (s: IAutoMoviePhysicalSegment): [string, IAutoMovieRigidTransform] => [
            s.bone,
            {
              position: AutoMovieEngineVector3.add(s.neutral.position, offset),
              rotation: { ...s.neutral.rotation },
            },
          ],
        ),
      );
    }
    function body(
      offset: (seconds: number) => IAutoMovieVector3,
    ): IAutoMovieResolveRelationalGoal.IBody {
      return {
        profile,
        pose: (seconds: number) => neutral(offset(seconds)),
        regions: { head: { bone: "head", localPoint: { x: 0, y: 0.1, z: 0 } } },
        support: () => ({
          bone: "leftLowerLeg",
          localPoint: { x: 0, y: -0.396, z: 0 },
          normal: { x: 0, y: 1, z: 0 },
          minimum: -0.3,
          maximum: 0.3,
        }),
        bones: [
          "leftLowerLeg",
          "leftUpperLeg",
          "spine",
          "rightUpperArm",
          "rightLowerArm",
          "rightHand",
        ],
      };
    }
    const targetReads: number[] = [];
    const bodies: Record<string, IAutoMovieResolveRelationalGoal.IBody> = {
      a: body(() => ({ x: 0, y: 0, z: 0 })),
      b: body((seconds: number) => {
        targetReads.push(seconds);
        return { x: -0.9, y: -0.15, z: -0.4 - 0.1 * seconds };
      }),
    };
    function prepareReach(
      lock: "freeze" | "track",
      subject: string = "b",
      region: string = "head",
      performer: string = "a",
    ): ReturnType<typeof AutoMovieEngineCompositionPose.prepareRelationalGoal> {
      return AutoMovieEngineCompositionPose.prepareRelationalGoal({
        performer,
        goal: {
          surface: { bone: "rightHand", localPoint: { x: -0.05, y: 0, z: 0 } },
          target: { subject, region },
          window: { start: 1, end: 2 },
          lock,
        },
        bodies,
      });
    }
    function hand(
      result: IAutoMovieResolveRelationalGoal.IResult,
    ): IAutoMovieVector3 {
      const pose: IAutoMovieRigidTransform = result.targets.rightHand!;
      return AutoMovieEngineVector3.add(
        pose.position,
        AutoMovieEngineQuaternion.rotateVector(pose.rotation, {
          x: -0.05,
          y: 0,
          z: 0,
        }),
      );
    }
    const freeze = prepareReach("freeze");
    const track = prepareReach("track");
    assert.ok(freeze.success && track.success);
    const frozenResult = freeze.value(1.5);
    const trackedResult = track.value(1.5);
    assert.ok(frozenResult.success && trackedResult.success);
    const frozen = frozenResult.value;
    const tracked = trackedResult.value;
    assert.ok(frozen.active &&
        Math.abs(frozen.point!.z - (-0.4 - 0.1 * 1)) < 1e-12 &&
        Math.abs(tracked.point!.z - (-0.4 - 0.1 * 1.5)) < 1e-12 &&
        frozen.position < REACH &&
        tracked.position < REACH &&
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(hand(frozen), frozen.point!),
        ) < REACH, "frozen and tracked targets");
    const outsideResult = track.value(2.5);
    assert.ok(outsideResult.success);
    const outside = outsideResult.value;
    assert.ok(!outside.active &&
        outside.point === null &&
        JSON.stringify(outside.targets) === JSON.stringify(bodies.a!.pose(2.5)), "outside the window the prior stands");
    const originalPoint: IAutoMovieVector3 = { ...frozen.point! };
    frozen.point!.x += 5;
    const frozenAgain = freeze.value(1.75);
    assert.ok(frozenAgain.success);
    assert.deepEqual(frozenAgain.value.point, originalPoint);
    assert.deepEqual(targetReads, [1, 1.5], "freeze reads the entry target once");

    const missingActor = prepareReach("track", "b", "head", "absent");
    assert.ok(!missingActor.success);
    assert.equal(missingActor.value, null);
    assert.deepEqual(
      missingActor.errors.map(({ path, value }) => [path, value]),
      [["$relationalGoal.performer", "absent"]],
    );
    const missingRegion = prepareReach("track", "b", "absent");
    const missingTarget = prepareReach("track", "absent");
    assert.ok(missingRegion.success && missingTarget.success);
    const region = missingRegion.value(1.5);
    const subject = missingTarget.value(1.5);
    assert.ok(!region.success && !subject.success);
    const held = { targets: bodies.a!.pose(1.5), point: null, active: true };
    assert.deepEqual(region.value, held);
    assert.deepEqual(subject.value, held);
    assert.deepEqual(
      region.errors.map(({ path, value, location }) => [path, value, location]),
      [["$relationalGoal.goal.target.region", "absent", { subject: "b", filmTime: 1.5 }]],
    );
    assert.deepEqual(subject.errors.map(({ path, value }) => [path, value]), [
      ["$relationalGoal.goal.target.subject", "absent"],
    ]);
    const inactive = missingTarget.value(2.5);
    assert.ok(inactive.success);
    assert.deepEqual(inactive.value, outside);
  });
});
