import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEnginePlanarSupport as Support } from "../index";

const RADIUS: number = 0.125;
const CAPSULE: Support.ILink = { type: "capsule", length: 1, radius: RADIUS };
const LINKS: Support.IProps["links"] = {
  first: CAPSULE, second: CAPSULE, third: CAPSULE, fourth: CAPSULE,
};

function angles(minimum: number, maximum: number = minimum): Support.IBounds {
  return { minimum: minimum * Math.PI / 180, maximum: maximum * Math.PI / 180 };
}

function near(actual: number, want: number): void {
  assert.ok(Math.abs(actual - want) < 1e-12, `${actual} differs from ${want}`);
}

describe("AutoMovieEnginePlanarSupport", (): void => {
  /**
   * @evidence contracts/development/testing.md#behavioral-verification Checks the exported search and one-trial closure on the same authored plant.
   * @evidence contracts/development/testing.md#independent-expectations A unit chain facing −60, 0, 60 and 0 degrees drops 3 m; the opposed horizontal components cancel. The capsule centre must finish one radial distance above the floor.
   */
  test("finds both distal angles while the planted terminal stays on its authored Z", (): void => {
    const root = { x: 2, y: 3 + RADIUS, z: 5 };
    const input: Support.IProps = {
      root,
      links: LINKS,
      joints: {
        first: angles(-70, -50), second: angles(50, 70), third: angles(50, 70), fourth: angles(-70, -50),
      },
      floor: 0,
      terminal: { minimum: 5, maximum: 5, preferred: 5 },
      preferred: { third: Math.PI / 9, fourth: -7 * Math.PI / 36 },
      bend: -1,
    };
    const nominal = Support.close(input);
    assert.ok(!nominal.success && nominal.errors[0]?.cause === "infeasible");
    const result = Support.project(input);
    assert.ok(result.success && result.value !== null);
    const { points, directions } = result.value;
    assert.deepEqual(points.terminal, { x: 2, y: RADIUS, z: 5 });
    assert.equal(result.value.bend, -1);
    assert.notDeepEqual({ third: directions.third, fourth: directions.fourth }, input.preferred);
    for (const { first, second, previous, limits } of [
      { first: points.root, second: points.firstEnd, previous: 0, limits: input.joints.first },
      { first: points.firstEnd, second: points.secondEnd, previous: directions.first, limits: input.joints.second },
      { first: points.secondEnd, second: points.thirdEnd, previous: directions.second, limits: input.joints.third },
      { first: points.thirdEnd, second: points.terminal, previous: directions.third, limits: input.joints.fourth },
    ]) {
      near(Math.hypot(second.y - first.y, second.z - first.z), 1);
      assert.ok(Math.min(first.y, second.y) >= RADIUS);
      const turn: number = Math.atan2(second.z - first.z, first.y - second.y) - previous;
      assert.ok(turn >= limits.minimum - 1e-12 && turn <= limits.maximum + 1e-12);
    }
    assert.deepEqual(Support.project(input), result);
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations Three down-pointing links and one at 60 degrees drop 3.5 m and advance √3 / 2 m.
   */
  test("derives free terminal Z exactly from locked native angles across a full turn", (): void => {
    const result = Support.project({
      root: { x: 0, y: 3.5 + RADIUS, z: 0 },
      links: LINKS,
      joints: { first: angles(360), second: angles(0), third: angles(60), fourth: angles(-60) },
      floor: 0,
      terminal: { minimum: 0, maximum: 1, preferred: 0 },
      preferred: { third: 0, fourth: 0 },
    });
    assert.ok(result.success && result.value !== null);
    near(result.value.points.terminal.z, Math.sqrt(3) / 2);
    near(result.value.points.terminal.y, RADIUS);
    near(result.value.directions.first, 2 * Math.PI);
  });

  test("supports the lower axis endpoint of an upward terminal and keeps an explicit lift", (): void => {
    const result = Support.close({
      root: { x: 0, y: 3.25 + RADIUS, z: 0 },
      links: LINKS,
      joints: { first: angles(0), second: angles(0), third: angles(0), fourth: angles(180) },
      floor: 0,
      terminal: { minimum: 0, maximum: 0, preferred: 0, lift: 0.25 },
      preferred: { third: 0, fourth: Math.PI },
    });
    assert.ok(result.success && result.value !== null);
    near(result.value.points.thirdEnd.y, 0.25 + RADIUS);
    near(result.value.points.terminal.y, 1.25 + RADIUS);
  });

  test("seats a horizontal cylinder at its radius and rejects a penetrated locked pose", (): void => {
    const cylinder: Support.ILink = { ...CAPSULE, type: "cylinder" };
    const input: Support.IProps = {
      root: { x: 0, y: 3 + RADIUS, z: 0 },
      links: { first: cylinder, second: cylinder, third: cylinder, fourth: cylinder },
      joints: { first: angles(0), second: angles(0), third: angles(0), fourth: angles(90) },
      floor: 0,
      terminal: { minimum: 1, maximum: 1, preferred: 1 },
      preferred: { third: 0, fourth: Math.PI / 2 },
    };
    const posed = Support.close(input);
    assert.ok(posed.success && posed.value !== null);
    near(posed.value.points.thirdEnd.y, RADIUS);
    near(posed.value.points.terminal.y, RADIUS);
    const penetrated = Support.project({ ...input, root: { ...input.root, y: 3 } });
    assert.ok(!penetrated.success && penetrated.errors[0]?.cause === "infeasible");
  });

  test("admits a completely folded proximal pair when its native angles and surfaces permit it", (): void => {
    const result = Support.close({
      root: { x: 0, y: 2 + RADIUS, z: 0 },
      links: LINKS,
      joints: { first: angles(0), second: angles(180), third: angles(-180), fourth: angles(0) },
      floor: 0,
      terminal: { minimum: 0, maximum: 0, preferred: 0 },
      preferred: { third: 0, fourth: 0 },
      bend: -1,
    });
    assert.ok(result.success && result.value !== null);
    assert.deepEqual(result.value.points.root, result.value.points.secondEnd);
    near(result.value.points.firstEnd.y, 1 + RADIUS);
  });

  test("proves an impossible proximal capsule fold before reaching search resolution", (): void => {
    const root = { x: 0.1674309493462425, y: 0.23207720321769792, z: 0.6560589522070399 };
    const input: Support.IProps = {
      root,
      links: {
        first: { type: "capsule", radius: 0.08733532615799178, length: 0.3001159389792809 },
        second: { type: "capsule", radius: 0.055577025736903866, length: 0.3747479449688373 },
        third: { type: "capsule", radius: 0.03493413046319671, length: 0.2747092986424106 },
        fourth: { type: "cylinder", radius: 0.03493413046319671, length: 0.18102231240020117 },
      },
      joints: {
        first: { minimum: -1.1274607276202617, maximum: 0.617868524374068 },
        second: { minimum: 0.5480333851262187, maximum: 2.4137903555081572 },
        third: { minimum: -2.7785641691749725, maximum: Math.PI },
        fourth: { minimum: -1.308996938995747, maximum: 3.7105699897399447 },
      },
      floor: 0,
      terminal: { minimum: -0.4745365427836903, maximum: 1.7866544471977701, preferred: 0.525320578946368 },
      preferred: { third: -1.9198621771937625, fourth: 0.08726646259971647 },
      bend: -1,
    };
    // Clearing the larger upper capsule forces a negative first heading.
    // Even at their separate height maxima neither link can lift the second
    // joint above the lower capsule's floor clearance.
    const { first, second } = input.links;
    const firstHeadingLimit: number = Math.acos((root.y - first.radius) / first.length);
    assert.ok(input.joints.first.maximum < firstHeadingLimit);
    const mostUpwardSecond: number = Math.max(
      Math.abs(input.joints.first.minimum + input.joints.second.minimum),
      Math.abs(input.joints.second.maximum - firstHeadingLimit),
    );
    assert.ok(mostUpwardSecond < Math.PI);
    const secondEndMaximum: number = root.y
      - first.length * Math.cos(input.joints.first.minimum)
      - second.length * Math.cos(mostUpwardSecond);
    assert.ok(secondEndMaximum < second.radius);
    const result = Support.project(input);
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path, cause }) => [path, cause]), [["$input.terminal", "infeasible"]]);
  });

  test("finds terminal contact near the limits of a tightly folded proximal pair", (): void => {
    const radius: number = 0.01577225486040683;
    const input: Support.IProps = {
      root: { x: 0.06969999999999998, y: 0.10430023153558737, z: 0.3596242 },
      links: {
        first: { type: "capsule", radius, length: 0.1510324612232229 },
        second: { type: "capsule", radius, length: 0.18711698637447646 },
        third: { type: "capsule", radius, length: 0.06227811789929702 },
        fourth: { type: "cylinder", radius, length: 0.03076312091539499 },
      },
      joints: {
        first: { minimum: -1.11713717747401, maximum: 0.6281920745203197 },
        second: { minimum: -0.2792526803190929, maximum: 2.7052603405912103 },
        third: { minimum: -2.8274333882308142, maximum: 0.6981317007977315 },
        fourth: { minimum: -1.372341530194268, maximum: 0.634787109599211 },
      },
      floor: 0,
      terminal: { minimum: -0.07156648641239144, maximum: 0.7908148864123914, preferred: 0.3527312754667402 },
      preferred: { third: -2.0943951023931953, fourth: -0.8726646259971648 },
      bend: -1,
    };
    const nominal = Support.close(input);
    assert.ok(!nominal.success);

    const result = Support.project(input);
    assert.ok(result.success, result.success ? undefined : result.errors[0]?.reason);
    const { points, directions } = result.value;
    assert.ok(Math.min(points.root.y, points.firstEnd.y, points.secondEnd.y, points.thirdEnd.y) >= radius - 1e-12);
    assert.ok(input.terminal.minimum <= points.terminal.z && points.terminal.z <= input.terminal.maximum);
    near(Math.min(points.thirdEnd.y, points.terminal.y), radius * Math.abs(Math.sin(directions.fourth)));
    assert.equal(result.value.bend, -1);
  });

  test("gathers bad input paths and distinguishes beyond-reach terminal placement", (): void => {
    const input: Support.IProps = {
      root: { x: 0, y: 3 + RADIUS, z: 0 },
      links: LINKS,
      joints: { first: angles(-90, 90), second: angles(-90, 90), third: angles(-90, 90), fourth: angles(-90, 90) },
      floor: 0,
      terminal: { minimum: 5, maximum: 6, preferred: 5 },
      preferred: { third: 0, fourth: 0 },
    };
    const unreachable = Support.project(input);
    assert.ok(!unreachable.success && unreachable.errors[0]?.cause === "infeasible");
    const invalid = Support.project({
      ...input,
      links: { ...LINKS, first: { ...CAPSULE, length: 0 }, third: { ...CAPSULE, radius: -1 } },
      terminal: { ...input.terminal, lift: -1 },
    });
    assert.ok(!invalid.success);
    assert.deepEqual(invalid.errors.map(({ path }) => path), [
      "$input.links.first.length",
      "$input.links.third.radius",
      "$input.terminal.lift",
    ]);
  });
});
