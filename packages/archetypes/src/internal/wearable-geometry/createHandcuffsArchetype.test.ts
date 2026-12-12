import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { HANDCUFFS_BANDS } from "./HANDCUFFS_BANDS";
import { createHandcuffsArchetype } from "./createHandcuffsArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** The producer's estimated strand radius, metres. */
const STRAND: number = 0.0035;

describe("createHandcuffsArchetype", (): void => {
  test("spans each model's listed overall length with both cuffs at their widest", (): void => {
    for (const [model, inches] of [
      ["700C", 9.3],
      ["700C-6X", 12.5],
    ] as const) {
      const cuffs: Extract<ReturnType<typeof createHandcuffsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(createHandcuffsArchetype({
          model,
          perimeter: HANDCUFFS_BANDS.perimeter.maximum,
        }));
      const extent: ReturnType<typeof archetypeExtent> = archetypeExtent(cuffs, "x");
      assert.ok(nclose(extent.size, inches * AutoMovieArchetypeUnits.INCH), model);
      assert.ok(nclose(cuffs.dimensions.length!, extent.size), model);
      assert.ok(nclose(extent.low, -extent.high), `${model} centred on the chain`);
    }
  });

  test("lies flat on its lock boxes with each bore the drawn perimeter", (): void => {
    const cuffs: Extract<ReturnType<typeof createHandcuffsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createHandcuffsArchetype());
    const { perimeter, chain, mass }: typeof cuffs.dimensions = cuffs.dimensions;
    assert.ok(perimeter !== undefined && chain !== undefined && mass !== undefined);
    assert.ok(
      nclose(
        perimeter,
        (HANDCUFFS_BANDS.perimeter.minimum + HANDCUFFS_BANDS.perimeter.maximum) / 2,
      ),
      "the seedless ratchet at its middle",
    );
    assert.ok(nclose(mass, 10 * AutoMovieArchetypeUnits.OUNCE), "the 700C by default");
    assert.ok(nclose(cuffs.properties.mass, mass));
    assert.ok(nclose(archetypeExtent(cuffs, "y").low, 0), "on the floor");

    const bore: number = perimeter / (2 * Math.PI);
    for (const id of ["wear", "linkedWear"] as const) {
      const wear: IAutoMovieAffordance = cuffs.affordance(id);
      assert.equal(wear.kind, "socket");
      const inward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        wear.frame.rotation,
        UP,
      );
      assert.ok(vclose(inward, { x: 0, y: 0, z: 1 }), `${id} faces into the bore`);
      // Across the bore from the socket is the single strand's inner face.
      const across: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        wear.frame.translation,
        AutoMovieEngineVector3.scale(inward, 2 * bore),
      );
      const ring: readonly string[] = Array.from(
        { length: 6 },
        (_: unknown, k: number): string =>
          `${id === "wear" ? "worn" : "linked"}Single${k}`,
      );
      assert.ok(nclose(archetypeExtent(cuffs, "z", ring).high - across.z, 2 * STRAND));
    }
    // The chain runs between the boxes' outer faces.
    const worn: ReturnType<typeof archetypeExtent> = archetypeExtent(cuffs, "x", ["wornBox"]);
    const linked: ReturnType<typeof archetypeExtent> = archetypeExtent(cuffs, "x", [
      "linkedBox",
    ]);
    assert.ok(nclose(linked.low - worn.high, chain));
  });

  test("swings each single strand out of its box away from the double strand", (): void => {
    const cuffs: Extract<ReturnType<typeof createHandcuffsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createHandcuffsArchetype(
      {},
      7,
    ));
    const centreline: number = cuffs.dimensions.perimeter! / (2 * Math.PI) + STRAND;
    for (const [id, cuff, outward] of [
      ["swing", "worn", -1],
      ["linkedSwing", "linked", 1],
    ] as const) {
      const swing: IAutoMovieAffordance = cuffs.affordance(id);
      assert.equal(swing.kind, "hinge");
      assert.equal(swing.travel, 180);
      const single: string[] = Array.from(
        { length: 6 },
        (_: unknown, k: number): string => `${cuff}Single${k}`,
      );
      assert.deepEqual(swing.parts, single);
      // A quarter turn stands the strand on its pivot, its toothed end a
      // diameter out toward +Z and every piece beyond the pivot, off the ring.
      const opened: Extract<ReturnType<typeof createHandcuffsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(cuffs.articulate({
        [id]: 90,
      }));
      const z: ReturnType<typeof archetypeExtent> = archetypeExtent(opened, "z", single);
      assert.ok(nclose(z.high, 2 * centreline + STRAND), `${id} opens toward +Z`);
      const x: ReturnType<typeof archetypeExtent> = archetypeExtent(opened, "x", single);
      const pivot: number = swing.frame.translation.x;
      assert.ok(
        outward < 0 ? x.high <= pivot + STRAND + 1e-12 : x.low >= pivot - STRAND - 1e-12,
        `${id} swings clear of its double strand`,
      );
    }
  });

  test("holds the chain at its middle along X", (): void => {
    const cuffs: Extract<ReturnType<typeof createHandcuffsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(createHandcuffsArchetype({
      model: "700C-6X",
    }));
    const hold: IAutoMovieAffordance = cuffs.affordance("hold");
    assert.equal(hold.kind, "handle");
    assert.ok(nclose(hold.frame.translation.x, 0) && nclose(hold.frame.translation.z, 0));
    assert.ok(
      vclose(AutoMovieEngineQuaternion.rotateVector(hold.frame.rotation, { x: 1, y: 0, z: 0 }), {
        x: 1,
        y: 0,
        z: 0,
      }),
    );
    assert.ok(nclose(hold.length!, cuffs.dimensions.chain!));
  });

  test("refuses a perimeter outside the ratchet's range", (): void => {
    assertArchetypeRefused(
      createHandcuffsArchetype({ perimeter: 0.12 }),
      { archetype: "handcuffs", axis: "perimeter", value: 0.12 },
    );
  });
});
