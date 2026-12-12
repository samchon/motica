import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBowlingLaneArchetype } from "./createBowlingLaneArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const FOOT: number = 12 * INCH;
/** USBC Equipment Specifications: the lane 41.5 ± 0.5 in wide, the headpin 60 ft past the foul line, the pit 62 ft 10 3/16 in past it, pins 12 in apart centre to centre, the approach at least 15 ft long. */
const WIDTH: readonly [number, number] = [41 * INCH, 42 * INCH];
const HEADPIN: number = 60 * FOOT;
const PIT: number = 62 * FOOT + 10.1875 * INCH;
const SPACING: number = FOOT;
const APPROACH: number = 15 * FOOT;
const PINS = ["pin1", "pin2", "pin3", "pin4", "pin5", "pin6", "pin7", "pin8", "pin9", "pin10"] satisfies `pin${number}`[];

function near(actual: number | undefined, expected: number, label: string): void {
  assert(actual !== undefined, `${label}: undefined`);
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createBowlingLaneArchetype", (): void => {
  test("draws the lane's width across the USBC band", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "bowling lane width",
          minimum: WIDTH[0],
          maximum: WIDTH[1],
          source: "USBC Equipment Specifications",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createBowlingLaneArchetype({}, s)), "x", ["lane"]).size,
        },
      ]),
      [],
    );
  });

  test("runs the lane from the foul line to the pit and the approach 15 ft behind it, all level at the floor", (): void => {
    const lane = requireArchetypeFixture(createBowlingLaneArchetype({}, 1));
    near(archetypeExtent(lane, "z", ["lane"]).low, 0, "lane starts at the foul line");
    near(archetypeExtent(lane, "z", ["lane"]).high, PIT, "lane ends at the pit");
    near(archetypeExtent(lane, "z", ["approach", "foulLine"]).low, -APPROACH, "approach length");
    near(archetypeExtent(lane, "z", ["foulLine"]).high, 0, "foul line's far edge");
    for (const part of ["lane", "approach", "foulLine"]) near(archetypeExtent(lane, "y", [part]).high, 0, `${part} top`);
  });

  test("flanks the lane with a sunken gutter on each side, the approach spanning both", (): void => {
    const lane = requireArchetypeFixture(createBowlingLaneArchetype({}, 2));
    const bed = archetypeExtent(lane, "x", ["lane"]);
    const left = archetypeExtent(lane, "x", ["leftGutter"]);
    const right = archetypeExtent(lane, "x", ["rightGutter"]);
    near(left.low, bed.high, "left gutter against the lane");
    near(right.high, bed.low, "right gutter against the lane");
    near(archetypeExtent(lane, "x", ["approach"]).size, right.size + bed.size + left.size, "approach width");
    for (const gutter of ["leftGutter", "rightGutter"] satisfies ("leftGutter" | "rightGutter")[]) {
      const top: number = archetypeExtent(lane, "y", [gutter]).high;
      assert(top < 0, `${gutter} below the lane`);
      near(lane.affordance(gutter).frame.translation.y, top, `${gutter} surface`);
    }
  });

  test("spots the ten pins in a 12 in triangle, the headpin 60 ft out, numbered left to right as the bowler sees them", (): void => {
    const lane = requireArchetypeFixture(createBowlingLaneArchetype({}, 3));
    const rows: number[][] = [[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]];
    rows.forEach((row: number[], r: number): void =>
      row.forEach((pin: number, c: number): void => {
        const id = PINS[pin - 1];
        assert(id !== undefined, `pin${pin}`);
        const at = lane.affordance(id).frame.translation;
        near(at.z, HEADPIN + (r * SPACING * Math.sqrt(3)) / 2, `pin${pin} depth`);
        // Facing +Z with +Y up, the bowler's left is +X.
        near(at.x, (r / 2 - c) * SPACING, `pin${pin} across`);
        near(at.y, 0, `pin${pin} on the deck`);
      }),
    );
  });

  test("marks the foul line facing down the lane and lays each surface over its run", (): void => {
    const lane = requireArchetypeFixture(createBowlingLaneArchetype({}, 4));
    const foul = lane.affordance("foulLine").frame;
    assert.deepEqual(foul.translation, { x: 0, y: 0, z: 0 });
    const out = AutoMovieEngineQuaternion.rotateVector(foul.rotation, AutoMovieEngineVector3.create(0, 1, 0));
    near(out.z, 1, "foul line faces +Z");
    near(lane.affordance("lane").depth,PIT, "lane surface depth");
    near(lane.affordance("approach").depth,APPROACH, "approach surface depth");
    near(lane.affordance("lane").frame.translation.z, PIT / 2, "lane surface centre");
    near(lane.body.mass, 1000, "nominal assembly mass");
  });
});
