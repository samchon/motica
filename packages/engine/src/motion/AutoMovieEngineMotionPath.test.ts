import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionChain,
  AutoMovieEngineMotionPath,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";

describe("AutoMovieEngineMotionPath.prepare", (): void => {
  /**
   * Pin link offsets and frames on prepared paths.
   *
   * Scenarios:
   *
   * 1. A right angle gives a sqrt(2) m chord over a 2 m arc.
   * 2. Spatial twist rolls the link at 0.75 m without changing its forward axis.
   * 3. A closed square wraps across the seam and across laps.
   * 4. Empty links, invalid lengths or gaps and insufficient arc length refuse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the bend, spatial roll, wrap, and invalid geometry cases.
   * @evidence contracts/development/testing.md#behavioral-verification Prepare paths and lay the chain through the public engine entry point.
   * @evidence contracts/development/testing.md#independent-expectations Derive stations from straight segment lengths, chord direction from the right triangle, and roll from a quarter turn.
   */
  test("pin link offsets and frames on prepared paths", (): void => {
    const points: readonly IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 2 },
      { x: 2, y: 0, z: 2 },
      { x: 2, y: 0, z: 0 },
    ];
    const open = AutoMovieEngineMotionPath.prepare({
      points: points.slice(0, 3),
      join: "straight",
    });
    const closed = AutoMovieEngineMotionPath.prepare({
      points,
      join: "straight",
      closed: true,
    });
    if (!open.success || !closed.success) throw new Error("The two paths admit.");
    assert.ok(open.value !== null && closed.value !== null);
    const links = [
      { link: "first", length: 2, gap: 0.25 },
      { link: "second", length: 0.25 },
    ];
    const along = AutoMovieEngineMotionChain.alongCurve;
    const args = {
      links,
      path: open.value,
      head: (t: number): number => 3 + t,
      twist: (distance: number): number => 120 * distance,
    };
    const route = along(args);
    if (!route.success) throw new Error(route.errors[0]!.fix);
    assert.ok(route.value !== null);
    const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const read = (): boolean => {
      const [first, second] = route.value.at(0);
      return (
        nclose(route.value.length, 2.5, 1e-12) &&
        vclose(first!.position, { x: 1, y: 0, z: 2 }, 1e-12) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(first!.rotation, forward),
          { x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2 },
          1e-12,
        ) &&
        vclose(second!.position, { x: 0, y: 0, z: 0.75 }, 1e-12) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(second!.rotation, {
            x: 0,
            y: 1,
            z: 0,
          }),
          { x: -1, y: 0, z: 0 },
          1e-12,
        )
      );
    };
    assert.ok(read, "arc positions, chord heading and spatial roll");
    route.value.at(0.75);
    assert.ok(read, "same route after reading another second");
    assert.throws(
      () =>
        route.value.at(-0.75),
      "head outside the open path's occupied range",
    );

    const circuit = along({
      ...args,
      path: closed.value,
      head: (t: number): number => t,
    });
    if (!circuit.success) throw new Error(circuit.errors[0]!.fix);
    assert.ok(circuit.value !== null);
    for (const t of [-7.5, 0.5, 8.5]) {
      const [first, second] = circuit.value.at(t);
      assert.ok(
        vclose(first!.position, { x: 0, y: 0, z: 0.5 }, 1e-12) &&
          vclose(second!.position, { x: 1.75, y: 0, z: 0 }, 1e-12),
        "square wraps trailing links across the seam",
      );
    }

    const empty = along({ ...args, links: [] });
    const zero = along({ ...args, links: [{ link: "a", length: 0 }] });
    const gap = along({ ...args, links: [{ ...links[0]!, gap: -1 }, links[1]!] });
    const tooLong = [{ link: "a", length: 9 }];
    const openShort = along({ ...args, links: tooLong });
    const closedShort = along({ ...args, path: closed.value, links: tooLong });
    assert.ok(
      !empty.success &&
        empty.errors[0]!.cause === "links" &&
        empty.errors[0]!.feasible?.minimum === 1 &&
        !zero.success &&
        zero.errors[0]!.cause === "length" &&
        zero.errors[0]!.axis === "links[0].length" &&
        zero.errors[0]!.value === 0 &&
        !gap.success &&
        gap.errors[0]!.cause === "length" &&
        gap.errors[0]!.axis === "links[0].gap" &&
        gap.errors[0]!.value === -1 &&
        !openShort.success &&
        openShort.errors[0]!.cause === "length" &&
        openShort.errors[0]!.axis === "path" &&
        !closedShort.success &&
        closedShort.errors[0]!.cause === "closed" &&
        closedShort.errors[0]!.axis === "path" &&
        nclose(closedShort.errors[0]!.value, 8, 1e-12) &&
        closedShort.errors[0]!.feasible?.minimum === 9,
      "typed preparation failures identify the required input",
    );
  });
});

describe("AutoMovieEngineMotionPath.prepare", (): void => {
  function point(x: number, y: number, z: number): IAutoMovieVector3 {
    return { x, y, z };
  }

  function axis(rotation: IAutoMovieQuaternion, index: number): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      rotation,
      point(index === 0 ? 1 : 0, index === 1 ? 1 : 0, index === 2 ? 1 : 0),
    );
  }

  function path(
    props: AutoMovieEngineMotionPath.IProps,
  ): AutoMovieEngineMotionPath.IPrepared {
    const result: ReturnType<typeof AutoMovieEngineMotionPath.prepare> =
      AutoMovieEngineMotionPath.prepare(props);
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    return result.value;
  }

  function refuses(
    type: AutoMovieEngineMotionPath.IError["cause"],
    at: string,
    props: AutoMovieEngineMotionPath.IProps,
  ): void {
    const result: ReturnType<typeof AutoMovieEngineMotionPath.prepare> =
      AutoMovieEngineMotionPath.prepare(props);
    assert.ok(
      !result.success && result.errors.some((error) => error.cause === type && error.path === `$input.${at}`),
      `a path is refused as ${type}`,
    );
  }

  /**
   * `AutoMovieEngineMotionPath` lays a curve through points and reads it by arc
   * length, and reads a planned trajectory's route the same way.
   *
   * Scenarios:
   *
   * 1. A straight path (0, 0, 0), (0, 0, 4), (3, 0, 4) is 7 m long; 5 m along it
   *    stands at (1, 0, 4) heading +X, and its frame's +Z is its tangent and +Y
   *    up.
   * 2. Past its ends it runs straight on.
   * 3. The place nearest (1, 2, 2) is (0, 0, 2) at 2 m, 3 - 1 = sqrt(5) away; a
   *    point beside the corner reads the corner.
   * 4. A smooth path through unevenly spaced collinear points reads distance
   *    itself.
   * 5. Equal Catmull-Rom knot widths give a closed-form midpoint and tangent.
   *    An asymmetric curve also checks continuity, curvature and projection.
   * 6. A closed path wraps, and its frame returns to its start although the loop
   *    is not planar.
   * 7. A tilt of 0, 90 and 90 degrees turns the frame 45 degrees half way along
   *    the first segment and 90 at the end.
   * 8. Too few points, equal consecutive points, missing tilts and an up along
   *    the first tangent are refused.
   * 9. A plan of 5 m straight and a quarter turn left of radius 4 reads its own
   *    distances: half way round the turn it stands 5 + 4 sin 45 ahead and 4 - 4
   *    cos 45 to the left, bending 1/4 toward the centre. A point directly above
   *    the 15-degree place projects to that distance within film refinement.
   */
  test("lays a curve through points and reads it by arc length", (): void => {
    // 1.
    const corner: AutoMovieEngineMotionPath.IPrepared = path({
      points: [point(0, 0, 0), point(0, 0, 4), point(3, 0, 4)],
      join: "straight",
    });
    const along: AutoMovieEngineMotionPath.ISample = corner.at(5);
    assert.ok(
      nclose(corner.length, 7, 1e-12) &&
        !corner.closed &&
        vclose(along.point, point(1, 0, 4), 1e-12) &&
        vclose(along.tangent, point(1, 0, 0), 1e-12) &&
        vclose(axis(along.rotation, 2), point(1, 0, 0), 1e-12) &&
        vclose(axis(along.rotation, 1), point(0, 1, 0), 1e-12) &&
        vclose(along.curvature, point(0, 0, 0), 1e-12),
      "a straight path is measured along its segments",
    );

    // 2.
    assert.ok(
      vclose(corner.at(-2).point, point(0, 0, -2), 1e-12) &&
        vclose(corner.at(9).point, point(5, 0, 4), 1e-12),
      "it runs straight on past its ends",
    );

    // 3.
    const beside: AutoMovieEngineMotionPath.INearest = corner.nearest(
      point(1, 2, 2),
    );
    assert.ok(
      nclose(beside.distance, 2, 1e-12) &&
        nclose(beside.gap, Math.sqrt(5), 1e-12) &&
        nclose(corner.nearest(point(-1, 0, 5)).distance, 4, 1e-12) &&
        nclose(corner.nearest(point(1, 0, 3)).distance, 3, 1e-12),
      "the nearest place is found",
    );

    // 4.
    const line: AutoMovieEngineMotionPath.IPrepared = path({
      points: [point(0, 0, 0), point(0, 0, 1), point(0, 0, 5), point(0, 0, 6)],
    });
    assert.ok(
      nclose(line.length, 6, 1e-6),
      "a smooth line is as long as its points' span",
    );
    for (let distance: number = 0; distance <= 6; distance += 0.25)
      assert.ok(
        vclose(
          line.at(distance).point,
          point(0, 0, distance),
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ),
        "a smooth line reads distance itself",
      );

    // 5.
    const symmetric: AutoMovieEngineMotionPath.IPrepared = path({
      points: [point(-1, 0, 1), point(0, 0, 0), point(1, 0, 1), point(2, 0, 0)],
    });
    // Equal chord lengths give central endpoint tangents (1, 0, 0).
    // The central polynomial is (u, 0, 3u² - 2u³) with half-turn symmetry.
    const midpoint: AutoMovieEngineMotionPath.ISample = symmetric.at(
      symmetric.length / 2,
    );
    assert.ok(
      vclose(midpoint.point, point(0.5, 0, 0.5), 1e-10) &&
        vclose(midpoint.tangent, point(2 / Math.sqrt(13), 0, 3 / Math.sqrt(13)), 1e-10) &&
        vclose(midpoint.curvature, point(0, 0, 0), 1e-10),
      "half the arc lies at the central cubic's symmetry point",
    );
    const points: IAutoMovieVector3[] = [
      point(0, 0, 0),
      point(1, 0.5, 2),
      point(3, 0, 2.5),
      point(3.5, 1, 5),
      point(0, 2, 6),
    ];
    const curve: AutoMovieEngineMotionPath.IPrepared = path({ points });
    for (const through of points) {
      const at: AutoMovieEngineMotionPath.INearest = curve.nearest(through);
      assert.ok(nclose(at.gap, 0, 1e-9), "it passes through its points");
      assert.ok(
        vclose(
          curve.at(at.distance - 1e-6).tangent,
          curve.at(at.distance + 1e-6).tangent,
          1e-4,
        ),
        "its tangent is continuous there",
      );
    }
    const steps: number = 2000;
    let measured: number = 0;
    let last: IAutoMovieVector3 = curve.at(0).point;
    for (let k: number = 1; k <= steps; ++k) {
      const distance: number = (curve.length * k) / steps;
      const sample: AutoMovieEngineMotionPath.ISample = curve.at(distance);
      measured += AutoMovieEngineVector3.distance(last, sample.point);
      last = sample.point;
      assert.ok(
        nclose(measured, distance, AutoMovieEngineFilmTolerance.REFINEMENT),
        "its chords measure its distances",
      );
    }
    for (let k: number = 1; k < 40; ++k) {
      const distance: number = (curve.length * (k + 0.3)) / 41;
      const sample: AutoMovieEngineMotionPath.ISample = curve.at(distance);
      const step: number = 1e-5;
      const turned: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(
          curve.at(distance + step).tangent,
          curve.at(distance - step).tangent,
        ),
        1 / (2 * step),
      );
      assert.ok(
        AutoMovieEngineVector3.distance(turned, sample.curvature) <=
          0.01 * (1 + AutoMovieEngineVector3.length(sample.curvature)),
        "its curvature is its tangent's rate",
      );
      const found: AutoMovieEngineMotionPath.INearest = curve.nearest(
        sample.point,
      );
      assert.ok(
        nclose(found.gap, 0, 1e-9) &&
          nclose(
            found.distance,
            distance,
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ),
        "the nearest place to its own point is that place",
      );
    }

    // 6.
    const loop: AutoMovieEngineMotionPath.IPrepared = path({
      points: [
        point(2, 0, 0),
        point(0, 1, 2),
        point(-2, 0, 0),
        point(0, -1, -2),
        point(1.5, 2, -1.5),
      ],
      closed: true,
    });
    assert.ok(
      loop.closed &&
        vclose(loop.at(loop.length + 1).point, loop.at(1).point, 1e-9) &&
        vclose(loop.at(-1).point, loop.at(loop.length - 1).point, 1e-9),
      "a closed path wraps",
    );
    assert.ok(
      qclose(loop.at(0).rotation, loop.at(loop.length - 1e-7).rotation, 1e-9),
      "its frame returns to its start",
    );

    // 7.
    const canted: AutoMovieEngineMotionPath.IPrepared = path({
      points: [point(0, 0, 0), point(0, 0, 2), point(0, 0, 4)],
      tilt: [0, 90, 90],
    });
    assert.ok(
      vclose(
        axis(canted.at(1).rotation, 1),
        point(-Math.SQRT1_2, Math.SQRT1_2, 0),
        1e-3,
      ) && vclose(axis(canted.at(4).rotation, 1), point(-1, 0, 0), 1e-9),
      "the tilt turns the frame about the tangent",
    );

    // 8.
    refuses("points", "points", { points: [point(0, 0, 0)] });
    refuses("points", "points", {
      points: [point(0, 0, 0), point(0, 0, 1)],
      closed: true,
    });
    refuses("coincident", "points[1]", {
      points: [point(0, 0, 0), point(0, 0, 0), point(0, 0, 1)],
    });
    refuses("tilt", "tilt", {
      points: [point(0, 0, 0), point(0, 0, 1)],
      tilt: [0],
    });
    refuses("up", "up", { points: [point(0, 0, 0), point(0, 1, 0)] });

    // 9.
    const plan: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [
          { kind: "straight", length: 5 },
          { kind: "turn", radius: 4, angle: 90 },
        ],
        cruise: 2,
        acceleration: 1,
        deceleration: 1,
      });
    if (!plan.success) throw new Error("the route must plan");
    assert.ok(plan.value !== null);
    const route: AutoMovieEngineMotionPath.IPrepared =
      AutoMovieEngineMotionPath.fromPlan(plan.value);
    const bend: AutoMovieEngineMotionPath.ISample = route.at(5 + Math.PI);
    assert.ok(
      nclose(route.length, 5 + 2 * Math.PI, 1e-9) &&
        vclose(
          bend.point,
          point(4 - 4 * Math.SQRT1_2, 0, 5 + 4 * Math.SQRT1_2),
          1e-6,
        ) &&
        vclose(bend.tangent, point(Math.SQRT1_2, 0, Math.SQRT1_2), 1e-6) &&
        vclose(
          bend.curvature,
          point(Math.SQRT1_2 / 4, 0, -Math.SQRT1_2 / 4),
          1e-6,
        ) &&
        vclose(axis(bend.rotation, 2), bend.tangent, 1e-9),
      "a plan is read by its own distances",
    );
    const centre: AutoMovieEngineMotionPath.INearest = route.nearest(
      point(3, 1, 2),
    );
    assert.ok(
      nclose(centre.distance, 2, AutoMovieEngineFilmTolerance.REFINEMENT) &&
        nclose(
          centre.gap,
          Math.sqrt(10),
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ),
      "its nearest place is found",
    );
    const angle: number = Math.PI / 12;
    const circlePoint: IAutoMovieVector3 = point(
      4 - 4 * Math.cos(angle),
      0,
      5 + 4 * Math.sin(angle),
    );
    const nearestBend: AutoMovieEngineMotionPath.INearest = route.nearest({
      ...circlePoint,
      y: 1,
    });
    assert.ok(
      nclose(
          nearestBend.distance,
          5 + 4 * angle,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ) &&
          vclose(
            nearestBend.point,
            circlePoint,
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ) &&
          nclose(nearestBend.gap, 1, AutoMovieEngineFilmTolerance.REFINEMENT),
      "the refined turn projects to the expected point and arc distance",
    );
    assert.ok(
      vclose(route.at(-3).point, point(0, 0, -3), 1e-6),
      "it runs straight on past its ends",
    );
  });
});
