import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import type { AutoMovieArchetypeSignPost } from "../../architecture/AutoMovieArchetypeSignPost";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createSignPostArchetype } from "./createSignPostArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;
const FOOT: number = AutoMovieArchetypeUnits.FOOT;

describe("createSignPostArchetype", (): void => {
  test("lays each model's upright face on the plate's outer face", (): void => {
    for (const model of ["STOP 30 in", "STOP 36 in"] satisfies AutoMovieArchetypeSignPost.Model[])
      for (const seed of [1, 2, 3])
        assertArchetypeSurface(
          requireArchetypeFixture(createSignPostArchetype({ model }, seed)),
          "face",
          "upright",
        );
  });

  test("draws both of the MUTCD's 30 and 36 in STOP signs", (): void => {
    assert.deepEqual(
      archetypeModelSweep([
        {
          name: "STOP sign side",
          measure: (seed: number): readonly number[] => [archetypeExtent(requireArchetypeFixture(createSignPostArchetype({}, seed)), "x", ["sign"]).size],
          models: [[30 * INCH], [36 * INCH]],
          source: "MUTCD Table 2B-1",
        },
      ]),
      [],
    );
  });

  test("cuts each blank as FHWA R1-1's regular octagon, flats across its size, and faces it with that octagon", (): void => {
    for (const [model, inches] of [
      ["STOP 30 in", 30],
      ["STOP 36 in", 36],
    ] satisfies [AutoMovieArchetypeSignPost.Model, number][]) {
      const size: number = inches * INCH;
      const sign = requireArchetypeFixture(createSignPostArchetype({ model }, 1));
      const blank = sign.parts.find((part): boolean => part.id === "sign")!;
      assert.ok(blank.geometry.type === "mesh" && blank.transform !== null);
      const offset = blank.transform.translation;
      const positions: readonly number[] = blank.geometry.mesh.positions;
      const points = Array.from({ length: positions.length / 3 }, (_: unknown, i: number) => ({
        x: positions[3 * i]! + offset.x,
        y: positions[3 * i + 1]! + offset.y,
        z: positions[3 * i + 2]! + offset.z,
      }));
      // The front face's distinct corners, at the blank's largest Z.
      const front: number = Math.max(...points.map((point): number => point.z));
      const corners: { x: number; y: number }[] = [];
      for (const point of points)
        if (close(point.z, front) && !corners.some((corner): boolean => close(corner.x, point.x) && close(corner.y, point.y)))
          corners.push({ x: point.x, y: point.y });
      assert.equal(corners.length, 8, model);
      const cx: number = corners.reduce((sum, corner): number => sum + corner.x, 0) / 8;
      const cy: number = corners.reduce((sum, corner): number => sum + corner.y, 0) / 8;
      const angles: number[] = corners.map((corner): number => Math.atan2(corner.y - cy, corner.x - cx)).sort((a, b) => a - b);
      const radius: number = Math.hypot(corners[0]!.x - cx, corners[0]!.y - cy);
      for (const [k, angle] of angles.entries())
        assert.ok(close((k === 7 ? angles[0]! + 2 * Math.PI : angles[k + 1]!) - angle, Math.PI / 4), model);
      for (const corner of corners) assert.ok(close(Math.hypot(corner.x - cx, corner.y - cy), radius), model);
      for (const axis of ["x", "y"] satisfies ("x" | "y")[])
        assert.ok(close(Math.max(...corners.map((corner) => corner[axis])) - Math.min(...corners.map((corner) => corner[axis])), size));

      const face = sign.affordance("face");
      assert.equal(face.kind, "surface");
      assert.ok(close(face.width!, size) && close(face.depth!, size));
      assert.ok(close(face.frame.translation.x, cx) && close(face.frame.translation.y, cy) && close(face.frame.translation.z, front));
      // Local +Y rotated by the frame's unit quaternion: the second column of its matrix.
      const q = face.frame.rotation;
      assert.ok(close(2 * (q.y * q.z + q.w * q.x), 1), model);
      assert.equal(face.outline?.length, 8);
      for (const [k, point] of face.outline!.entries()) {
        const wanted: number = Math.PI / 8 + (k * Math.PI) / 4;
        assert.ok(close(Math.hypot(point.x, point.z), radius));
        assert.ok(close(Math.atan2(point.z, point.x), Math.atan2(Math.sin(wanted), Math.cos(wanted))));
      }
    }
  });

  test("hangs the sign's bottom edge at 7 ft on Atkore's 2 in post, the post below it a bar", (): void => {
    const sign = requireArchetypeFixture(createSignPostArchetype({}, 3));
    near(archetypeExtent(sign, "y", ["sign"]).low, 7 * FOOT);
    near(archetypeExtent(sign, "x", ["post"]).size, 2 * INCH);
    near(sign.affordance("post").length!, 7 * FOOT);
  });
});

function close(got: number, wanted: number): boolean {
  return nclose(got, wanted);
}

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
