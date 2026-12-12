import assert from "node:assert/strict";
import type { IAutoMovieResolveHumanoidRingModules } from "@automovie/interface";
import { test } from "vitest";

import { resolveHumanoidRingModules } from "./resolveHumanoidRingModules";

type Bone = IAutoMovieResolveHumanoidRingModules.IBone;
type Ring = IAutoMovieResolveHumanoidRingModules.IRing;
type Module = IAutoMovieResolveHumanoidRingModules.IModule;

/**
 * Check the authored trunk, throat, cranial vault and limb section shape.
 *
 * @evidence contracts/development/testing.md#independent-expectations Thigh placement determines crotch breadth. A shallow hip ellipse retains its depth and a deeper hip stops at the thigh radius. Known elbow, wrist, knee and ankle positions locate the widest forearm and calf sections without moving the hinge centres.
 */
test("rounds the silhouette from neck to hips and keeps the limb pivots", (): void => {
  const bones: Bone[] = [
    bone("hips", null, [0, 0.96, 0], 0.13),
    bone("spine", "hips", [0, 1.08, 0], 0.1),
    bone("chest", "spine", [0, 1.21, 0], 0.12),
    bone("neck", "chest", [-0.06, 1.42, 0], 0.05),
    bone("head", "neck", [0, 1.52, 0], 0.087, [0.02, 1.72, 0]),
    bone("jaw", "head", [0, 1.5, 0], 0.01, [0.09, 1.47, 0]),
  ];
  for (const [side, sign] of [["left", 1], ["right", -1]] as const) {
    const arm: string = `${side}UpperArm`;
    const radius: string = `${side}LowerArm`;
    const hand: string = `${side}Hand`;
    const thigh: string = `${side}UpperLeg`;
    const shin: string = `${side}LowerLeg`;
    const ankle: string = `${side}Subtalar`;
    const midfoot: string = `${side}Midfoot`;
    bones.push(
      bone(arm, "chest", [0, 1.37, sign * 0.19], 0.05),
      bone(radius, arm, [0, 1.37, sign * 0.46], 0.04),
      bone(hand, radius, [0, 1.37, sign * 0.69], 0.03),
      bone(thigh, "hips", [0, 0.93, sign * 0.12], 0.085),
      bone(shin, thigh, [0, 0.5, sign * 0.12], 0.055),
      bone(ankle, shin, [0, 0.09, sign * 0.12], 0.035),
      bone(midfoot, ankle, [0.095, 0.05, sign * 0.12], 0.03),
      bone(`${side}HalluxProximal`, midfoot, [0.16, 0.05, sign * 0.11], 0.012, [0.19, 0.05, sign * 0.11]),
      ...["Index", "Middle", "Ring", "Little"].map(
        (digit: string, index: number): Bone =>
          bone(`${side}${digit}Proximal`, hand, [0.012 - 0.008 * index, 1.37, sign * 0.75], 0.01, [0.012 - 0.008 * index, 1.37, sign * 0.8]),
      ),
    );
  }
  const modules: readonly IAutoMovieResolveHumanoidRingModules.IModule[] =
    resolveHumanoidRingModules(bones);
  function rings(name: string): Ring[] {
    return modules.find((module: Module): boolean => module.bone === name)!.rings;
  }

  const neck: Ring[] = rings("neck");
  const chest: Ring[] = rings("chest");
  near(neck[0]!.centre.x + neck[0]!.depth, neck[1]!.centre.x + neck[1]!.depth);
  assert.ok(neck[0]!.centre.x > -0.02);
  assert.deepEqual(chest.at(-1), neck[0]);
  assert.equal(chest.length, 4);
  near(chest[2]!.centre.y, 1.395);
  assert.ok(chest[2]!.breadth > (chest[1]!.breadth + chest[3]!.breadth) / 2);
  near(chest[2]!.depth, 0.055);

  const skull: Ring[] = rings("head");
  assert.equal(skull.length, 3);
  near(skull[1]!.centre.x + skull[1]!.depth, 0.10156521739130435);
  assert.ok(skull[1]!.centre.x - skull[1]!.depth < -0.092);
  assert.ok(skull[2]!.depth < skull[1]!.depth);
  assert.deepEqual(modules.find((module: Module): boolean => module.bone === "head")!.pole, { x: 0.02, y: 1.72, z: 0 });
  near(rings("hips")[0]!.breadth, 0.035);
  // Thigh centres lie 0.12 m from the midline with a 0.085 m radius each.
  // The hip ellipse keeps the area of its 0.13 m girth circle.
  near(rings("hips")[0]!.depth, (0.13 * 0.13) / 0.205);
  const deeper: Module[] = resolveHumanoidRingModules([
    bone("hips", null, [0, 0.96, 0], 0.15),
    ...bones.slice(1),
  ]);
  const deeperCrotch: Ring = deeper.find(
    (module: Module): boolean => module.bone === "hips",
  )!.rings[0]!;
  near(deeperCrotch.breadth, 0.035);
  near(deeperCrotch.depth, 0.085);

  const upper: Ring[] = rings("leftUpperArm");
  const forearm: Ring[] = rings("leftLowerArm");
  const palm: Ring[] = rings("leftHand");
  assert.equal(upper.length, 4);
  assert.equal(forearm.length, 5);
  assert.equal(palm.length, 3);
  assert.ok(upper[0]!.breadth > upper[1]!.breadth && upper[1]!.breadth > upper[2]!.breadth);
  assert.deepEqual(upper[2]!.centre, forearm[1]!.centre);
  assert.deepEqual(forearm[3]!.centre, palm[1]!.centre);
  near(forearm[2]!.centre.z, 0.50945);
  near(forearm[2]!.breadth, 0.04);
  checksHinge(upper[3]!, forearm[0]!, upper[2]!, 0.04);
  checksHinge(forearm[4]!, palm[0]!, forearm[3]!, 0.03);

  const thigh: Ring[] = rings("leftUpperLeg");
  const shin: Ring[] = rings("leftLowerLeg");
  assert.deepEqual(thigh[2]!.centre, shin[1]!.centre);
  near(shin[2]!.centre.y, 0.355475);
  checksHinge(thigh[3]!, shin[0]!, thigh[2]!, 0.055);
  for (const module of modules)
    for (const ring of module.rings)
      assert.equal(ring.points.length, 8, module.bone);
});

/** Opposite bevels lie on the same joint sphere beyond its central planes. */
function checksHinge(distal: Ring, proximal: Ring, joint: Ring, radius: number): void {
  const origin = joint.centre;
  for (const ring of [distal, proximal]) {
    near(ring.breadth, ring.depth);
    near(ring.breadth, Math.hypot(ring.centre.x - origin.x, ring.centre.y - origin.y, ring.centre.z - origin.z));
    for (const point of ring.points)
      near(Math.hypot(point.x - origin.x, point.y - origin.y, point.z - origin.z), radius);
  }
  assert.ok(
    (distal.centre.x - origin.x) * (proximal.centre.x - origin.x) +
      (distal.centre.y - origin.y) * (proximal.centre.y - origin.y) +
      (distal.centre.z - origin.z) * (proximal.centre.z - origin.z) < 0,
  );
}

/** Compare exact analytic geometry within binary64 roundoff. */
function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${actual} versus ${expected}`);
}

/** A synthetic bind segment in metres. */
function bone(
  id: string,
  parent: string | null,
  position: readonly [number, number, number],
  radius: number,
  tip: readonly [number, number, number] | null = null,
): Bone {
  return { bone: id, parent, position, radius, tip };
}
