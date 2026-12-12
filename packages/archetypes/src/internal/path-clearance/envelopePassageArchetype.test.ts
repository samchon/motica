import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { envelopePassageArchetype } from "./envelopePassageArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A coordinate bound of 20 m times sixteen rounding operations.
const ROUNDING: number = 320 * Number.EPSILON;
const SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };
const FIRST: IAutoMovieVector3 = { x: 0, y: 0.5, z: 0 };
const LAST: IAutoMovieVector3 = { x: -1, y: 0.5, z: 1 };

test("encloses both posed boxes in the carrier frame", (): void => {
  // The 2 by 4 m box moves by -1 m in X and +1 m in Z between the poses.
  corners(requireArchetypeFixture(envelopePassageArchetype(ride(snapshot(FIRST, [box(FIRST)]), snapshot(LAST, [box(LAST)])), 1, 2, 1)), [
    { x: -2, y: 0, z: -2 },
    { x: 1, y: 0, z: -2 },
    { x: 1, y: 0, z: 3 },
    { x: -2, y: 0, z: 3 },
  ]);
});

test("extends the enclosure to carried world points while keeping the carrier's edge", (): void => {
  // At 1 s the carrier stands at (10, 2, 20) unturned; at 2 s at (12, 2, 20) after a quarter turn.
  const envelope = requireArchetypeFixture(envelopePassageArchetype(
    ride(snapshot(FIRST, [box(FIRST)]), snapshot(LAST, [box(LAST)])),
    1,
    2,
    1,
    (seconds: number): IAutoMovieVector3[] => [
      seconds === 1 ? { x: 12, y: 5, z: 17 } : { x: 16, y: 5, z: 20 },
    ],
  ));
  corners(envelope, [
    { x: -2, y: 0, z: -3 },
    { x: 2, y: 0, z: -3 },
    { x: 2, y: 0, z: 4 },
    { x: -2, y: 0, z: 4 },
  ]);
});

test("refuses a ride window with no portable extent on the ride", (): void => {
  const empty: AutoMovieArchetype<string, string> = snapshot(FIRST, []);
  const result = envelopePassageArchetype(ride(empty, empty), 1, 2, 1);
  assert.equal(result.success, false);
  assert.equal(result.errors[0]?.domain, "archetype");
  assert.equal(result.errors[0]?.axis, "ride");
});

/**
 * A 2 by 1 by 4 metre box posed at a model-local centre.
 */
function box(at: IAutoMovieVector3): IAutoMovieModelPart {
  return {
    id: "body",
    name: null,
    geometry: { type: "primitive", shape: { type: "box", width: 2, height: 1, depth: 4 } },
    material: null,
    attachedBone: null,
    transform: { translation: at, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: SCALE },
  };
}

/**
 * A carrier snapshot holding the given parts.
 */
function snapshot(centre: IAutoMovieVector3, parts: IAutoMovieModelPart[]): AutoMovieArchetype<string, string> {
  return new AutoMovieArchetype({
    archetype: "carrier",
    id: "carrier",
    name: "carrier",
    parts,
    affordances: [],
    materials: [],
    properties: {
      mass: 12,
      centerOfMass: centre,
      inertia: { xx: 17, yy: 20, zz: 5, xy: 0, xz: 0, yz: 0 },
    },
    friction: null,
    kineticFriction: null,
    material: null,
    restitution: null,
    surfaces: {},
    drag: null,
    contact: null,
    fractures: [],
    masses: { body: 12 },
    dimensions: {},
    provenance: { bands: {}, models: {}, figures: {}, units: {} },
    spans: [],
  });
}

/**
 * The carrier runs along +X at 2 m/s and turns a quarter turn in its last second.
 */
function state(seconds: number): AutoMovieArchetypeTrajectory.IState {
  const t: number = Math.min(2, Math.max(0, seconds));
  return {
    distance: 2 * t,
    progress: 2 * t,
    speed: 2,
    curvature: 0,
    reverse: false,
    placement: {
      translation: { x: 8 + 2 * t, y: 2, z: 20 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90 * Math.max(0, t - 1)),
      scale: SCALE,
    },
  };
}

/**
 * A ride that shows the first snapshot through 1 s and the last after it.
 */
function ride(
  first: AutoMovieArchetype<string, string>,
  last: AutoMovieArchetype<string, string>,
): AutoMovieArchetypeRide.IRide<string, string> {
  return {
    plan: {
      kind: "plan",
      trajectory: {
        kind: "timed",
        samples: [
          { time: 0, x: 8, y: 2, z: 20 },
          { time: 2, x: 12, y: 2, z: 20 },
        ],
      },
      end: 2,
      length: 4,
      peak: 2,
      bends: [],
      instants: [],
      legSpans: [],
      at: state,
      when: (metres: number): number => Math.min(2, Math.max(0, metres / 2)),
    },
    duration: 2,
    instants: [],
    at: (seconds: number): AutoMovieArchetypeRide.ISample<string, string> => {
      const trajectory: AutoMovieArchetypeTrajectory.IState = state(seconds);
      return { archetype: seconds <= 1 ? first : last, trajectory, placement: trajectory.placement };
    },
    frame: () => {
      throw new Error("this carrier snapshot has no affordance");
    },
  };
}

function corners(footprint: AutoMovieArchetypePassage.IFootprint, expected: readonly IAutoMovieVector3[]): void {
  assert.equal(footprint.radius, 0);
  assert.equal(footprint.outline.length, expected.length);
  for (const corner of expected)
    assert.ok(
      footprint.outline.some(
        (point: IAutoMovieVector3): boolean =>
          Math.hypot(point.x - corner.x, point.y - corner.y, point.z - corner.z) <= ROUNDING,
      ),
      `missing corner ${JSON.stringify(corner)} in ${JSON.stringify(footprint.outline)}`,
    );
}
