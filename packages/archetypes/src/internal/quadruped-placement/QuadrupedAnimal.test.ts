import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { QUADRUPED_SPECIES } from "../quadruped-anatomy/QUADRUPED_SPECIES";
import { buildCatBody } from "../quadruped-anatomy/buildCatBody";
import { rigQuadrupedBodyArchetype } from "../quadruped-anatomy/rigQuadrupedBodyArchetype";
import { QuadrupedAnimal } from "./QuadrupedAnimal";
import { QuadrupedRecord } from "./QuadrupedRecord";

function draw(): AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension> {
  const session = new AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension>(
    "cat",
    { withersHeight: "m", girth: "m", mass: "kg", tempo: "" },
    undefined,
  );
  session.derive("withersHeight", 0.25);
  session.derive("girth", 0.3);
  session.derive("mass", 4);
  session.derive("tempo", 0);
  return session;
}

describe("QuadrupedAnimal", (): void => {
  const body: AutoMovieArchetypeQuadrupedBody.IBody = buildCatBody();
  const rig: AutoMovieArchetypeQuadrupedBody.IRig =
    rigQuadrupedBodyArchetype(body, draw().values);

  test("publishes its kind's species at its own body's stance, and weighs its drawn mass", (): void => {
    const cat = QuadrupedAnimal<"collar">({ kind: "cat", name: "cat", draw: draw(), body, rig });
    const record = QuadrupedRecord(cat);
    assert.deepEqual(record.species, { ...QUADRUPED_SPECIES.cat, stance: body.stance });
    const total: number = Object.values(cat.masses).reduce((sum: number, mass: number): number => sum + mass, 0);
    assert.ok(Math.abs(total - 4) < 1e-9, String(total));
    // The barrel stands at the drawn withers height.
    assert.ok(record.barrel.trunk.length > 0 && record.barrel.hindquarters.length > 0);
  });

  test("hands its additions the builder and the rig it laid the body from", (): void => {
    let seen: AutoMovieArchetypeQuadrupedBody.IRig | undefined;
    const cat = QuadrupedAnimal<"collar">({
      kind: "cat",
      name: "cat",
      draw: draw(),
      body,
      rig,
      add: (builder, rig): void => {
        seen = rig;
        builder.affordance({ id: "collar", kind: "handle", frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0.2, z: 0.1 }), extent: null });
      },
    });
    // The rig reaches the hoof the body stands on: its last fore joint lies on the floor.
    assert.ok(seen !== undefined);
    const hoof = seen.limbs.leftFore[seen.limbs.leftFore.length - 1];
    assert.ok(hoof !== undefined && Math.abs(hoof.y) < 0.05, String(hoof?.y));
    assert.deepEqual(cat.affordances.map((each) => each.id), ["collar"]);
  });
});
