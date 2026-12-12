import assert from "node:assert/strict";
import { AutoMovieEngineGeometry, AutoMovieEnginePhysics, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMoviePhysicalShape, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import { test } from "vitest";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { POUR_VESSEL_BANDS } from "./POUR_VESSEL_BANDS";
import { createPourVesselArchetype } from "./createPourVesselArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const IDENTITY: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity() };

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string, tolerance: number = 1e-12): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not ${expected}`);
}

/** Each collider's signed segment distance in model coordinates. */
function probes(shapes: readonly IAutoMoviePhysicalShape[]): AutoMovieEnginePhysics.SegmentDistance[] {
  return shapes.map((shape) => AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(IDENTITY));
}

/** The travel of a downward ray to the vessel's first placed triangle. */
function downwardMeshTravel(parts: readonly IAutoMovieModelPart[], from: IAutoMovieVector3): number {
  let travel: number = Infinity;
  for (const part of parts) {
    if (part.geometry.type !== "mesh" || part.transform === null) continue;
    const { mesh } = part.geometry;
    const { translation, rotation, scale } = part.transform;
    const positions: number[] = [];
    for (let i: number = 0; i < mesh.positions.length; i += 3) {
      const turned = AutoMovieEngineQuaternion.rotateVector(rotation, {
        x: mesh.positions[i]! * (scale?.x ?? 1),
        y: mesh.positions[i + 1]! * (scale?.y ?? 1),
        z: mesh.positions[i + 2]! * (scale?.z ?? 1),
      });
      positions.push(turned.x + translation.x, turned.y + translation.y, turned.z + translation.z);
    }
    const hit: number | null = AutoMovieEngineGeometry.createMeshRayCaster({ ...mesh, positions }).nearest([from.x, from.y, from.z], [0, -1, 0], from.y + 0.001);
    if (hit !== null) travel = Math.min(travel, hit);
  }
  return travel;
}

const WALLS: readonly string[] = Array.from({ length: 16 }, (_, i: number): string => `wall-${i}`);

interface IMeasuredVessel {
  shapes: IAutoMoviePhysicalShape[];
  mass: number;
}

test("draws each vessel's height, diameter and weight inside its read band", (): void => {
  const findings: string[] = [];
  for (const kind of ["cup", "pitcher"] satisfies ("cup" | "pitcher")[]) {
    const bands = POUR_VESSEL_BANDS[kind];
    findings.push(
      ...archetypeBandSweep.measure<IMeasuredVessel>(
        [
          { name: `${kind} height`, ...bands.height, measure: ({ shapes }) => archetypeExtent(shapes, "y", WALLS).high },
          { name: `${kind} diameter`, ...bands.diameter, measure: ({ shapes }) => archetypeExtent(shapes, "x", WALLS).size },
          { name: `${kind} mass`, ...bands.mass, measure: ({ mass }) => mass },
        ],
        (seed) => {
          const vessel = requireArchetypeFixture(createPourVesselArchetype({ kind }, seed));
          return { shapes: vessel.shapes(), mass: vessel.body.mass };
        },
      ),
    );
  }
  assert.deepEqual(findings, []);
  assert.equal(JSON.stringify(requireArchetypeFixture(createPourVesselArchetype({ kind: "cup" }, 1004))), JSON.stringify(requireArchetypeFixture(createPourVesselArchetype({ kind: "cup" }, 1004))));
});

test("stands the floor on the ground and opens the mouth at the rim", (): void => {
  for (const kind of ["cup", "pitcher"] satisfies ("cup" | "pitcher")[]) {
    const vessel = requireArchetypeFixture(createPourVesselArchetype({ kind }, 1));
    close(archetypeExtent(vessel, "y", ["floor"]).low, 0, `${kind} floor`);
    const height: number = archetypeExtent(vessel, "y", WALLS).high;
    near(vessel.affordance("mouth").frame.translation, { x: 0, y: height, z: 0 });
  }
});

test("closes every wall on the floor and leaves the inside open from the mouth down to it", (): void => {
  for (const [kind, height] of [
    ["cup", 0.055],
    ["pitcher", 0.17],
  ] as const) {
    const vessel = requireArchetypeFixture(createPourVesselArchetype({ kind, height, diameter: kind === "cup" ? 0.082 : 0.11 }, 1));
    const shapes: IAutoMoviePhysicalShape[] = vessel.shapes();
    const floor = archetypeExtent(shapes, "y", ["floor"]);
    const walls: IAutoMoviePhysicalShape[] = shapes.filter(({ id }) => id.startsWith("wall-"));
    assert.ok(walls.length > 0 && floor.size > 0 && floor.high + 0.004 < height, kind);
    for (const wall of walls) close(archetypeExtent([wall], "y").low, floor.high, `${kind} ${wall.id} base`, 1e-10);
    const above: IAutoMovieVector3 = { x: 0, y: height + 0.01, z: 0 };
    const inside: IAutoMovieVector3 = { x: 0, y: floor.high + 0.004, z: 0 };
    const distances = probes(shapes);
    assert.ok(distances.every((distance) => distance(above, inside) > 0.003), `${kind} mouth clear to the floor`);
    assert.ok(distances.some((distance) => distance(inside, { x: 0, y: -0.01, z: 0 }) < -0.001), `${kind} floor solid`);
    close(downwardMeshTravel(vessel.parts, above), above.y - floor.high, `${kind} visible floor`, 1e-7);
  }
});

test("pours a pitcher over its spout's outer lip and a cup over its inner rim", (): void => {
  const pitcher = requireArchetypeFixture(createPourVesselArchetype({ kind: "pitcher", height: 0.19 }, 1));
  // The read jug is 11 cm across; its spout reaches 0.32 of the radius past the rim.
  near(pitcher.affordance("lip").frame.translation, { x: 0, y: 0.19, z: 0.055 * 1.32 });
  close(archetypeExtent(pitcher, "z").high, pitcher.affordance("lip").frame.translation.z, "spout tip", 1e-10);
  const published = requireArchetypeFixture(createPourVesselArchetype({ kind: "pitcher", height: 0.17, diameter: 0.11 }, 1));
  const spout: IAutoMovieVector3 = { x: 0, y: 0.167, z: 0.06 };
  assert.ok(probes(published.shapes()).every((distance) => distance(spout, spout) > 0.002), "open space behind the spout's tip");
  const cup = requireArchetypeFixture(createPourVesselArchetype({ kind: "cup", diameter: 0.086 }, 1));
  near(cup.affordance("lip").frame.translation, { x: 0, y: 0.055, z: 0.043 - 0.0045 });
  assert.equal(pitcher.name, "pouring pitcher");
  assert.equal(cup.name, "serving cup");
});

test("hooks the handle's loop behind the vessel at mid-height, its stubs reaching into the wall", (): void => {
  for (const [kind, bar, loop, opening] of [
    ["cup", 0.004, 0.034, 0.026],
    ["pitcher", 0.006, 0.066, 0.03],
  ] satisfies ["cup" | "pitcher", number, number, number][]) {
    const vessel = requireArchetypeFixture(createPourVesselArchetype({ kind }, 1));
    const radius: number = archetypeExtent(vessel, "x", WALLS).size / 2;
    const height: number = archetypeExtent(vessel, "y", WALLS).high;
    const reach: number = radius + opening + bar;
    const handle: IAutoMovieAffordance = vessel.affordance("handle");
    near(handle.frame.translation, { x: 0, y: height / 2, z: -reach });
    assert.equal(handle.grip, "hook");
    assert.equal(handle.length, loop);
    assert.equal(handle.aperture, 2 * bar);
    near(AutoMovieEngineQuaternion.rotateVector(handle.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 1, z: 0 });
    for (const stub of ["handle-low", "handle-high"]) {
      const z = archetypeExtent(vessel, "z", [stub]);
      close(z.low, -reach, `${kind} ${stub} end`);
      assert.ok(z.high > -radius, `${kind} ${stub} reaches the wall: ${z.high}`);
    }
  }
});

test("admits a finger through the published cup's and pitcher's handle loop, the grip on its bar", (): void => {
  for (const [kind, height, diameter, gap] of [
    ["cup", 0.055, 0.082, 0.052],
    ["pitcher", 0.17, 0.11, 0.07],
  ] as const) {
    const vessel = requireArchetypeFixture(createPourVesselArchetype({ kind, height, diameter }, 1));
    const shapes: IAutoMoviePhysicalShape[] = vessel.shapes();
    const handle: IAutoMovieAffordance = vessel.affordance("handle");
    const finger: IAutoMovieVector3 = { x: 0, y: height / 2, z: -gap };
    assert.ok(probes(shapes).every((distance) => distance(finger, finger) > 0.005), `${kind} loop admits a finger`);
    assert.ok(handle.frame.translation.z < -gap, `${kind} grip behind the loop`);
    const bar = AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shapes.find(({ id }) => id === "handle")!)(IDENTITY);
    assert.ok(bar(handle.frame.translation, handle.frame.translation) < -0.003, `${kind} grip on the bar`);
  }
});
