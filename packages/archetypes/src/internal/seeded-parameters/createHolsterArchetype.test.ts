import assert from "node:assert/strict";
import { AutoMovieEngineModelValidation, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeHolster } from "../../weapons/AutoMovieArchetypeHolster";
import { AutoMovieArchetypeSword } from "../../weapons/AutoMovieArchetypeSword";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

const { INCH, POUND } = AutoMovieArchetypeUnits;

/** Wulflund's rule of fit for a scabbard. */
const FIT: string = "Wulflund, 1.5 cm longer and 2 cm wider than the blade";

function near(actual: number, expected: number, label: string, tolerance: number = 1e-9): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not ${expected}`);
}

function slotsOf(carrier: Extract<ReturnType<typeof AutoMovieArchetypeHolster.create>, IAutoMovieResult.ISuccess<unknown>>["value"]): IAutoMovieAffordance[] {
  return carrier.affordances.filter(({ id }) => id.startsWith("slot"));
}

describe("createHolsterArchetype", (): void => {
  test("keeps every carrier kind inside its cited dimensions over 200 seeds", (): void => {
    const row = (name: string, minimum: number, maximum: number, source: string, measure: (seed: number) => number): archetypeBandSweep.IRow => ({
      name,
      minimum,
      maximum,
      source,
      measure,
    });
    assert.deepEqual(
      archetypeBandSweep([
        row("holster ride", -1.5 * INCH, 1.5 * INCH, "Safariland ride heights", (s) => requireArchetypeFixture(AutoMovieArchetypeHolster.create({}, s)).affordance("socket").frame.translation.y),
        row("scabbard length", 0.606 + 0.015, 1.04 + 0.015, FIT, (s) => archetypeExtent(requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "scabbard" }, s)), "y").size),
        row("sheath length", 0.178 + 0.015, 0.36 + 0.015, FIT, (s) => archetypeExtent(requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "sheath" }, s)), "y").size),
        row("quiver depth", 18 * INCH, 22.5 * INCH, "back quivers, 18 to 22.5 in", (s) => requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "quiver" }, s)).affordance("socket").frame.translation.y),
        row("quiver mass", 0.62, 1.5 * POUND, "20 in back quivers", (s) => requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "quiver" }, s)).body.mass),
      ]),
      [],
    );
  });

  test("fits a scabbard or sheath made to a drawn blade around it, its mouth on the throat's top", (): void => {
    const fits: readonly (readonly [AutoMovieArchetypeSword.IParams, AutoMovieArchetypeHolster.IScabbardParams | AutoMovieArchetypeHolster.ISheathParams])[] = [
      [{ kind: "longsword", model: "crecy" }, { kind: "scabbard", blade: "crecy" }],
      [{ kind: "longsword", model: "regent" }, { kind: "scabbard", blade: "regent" }],
      [{ kind: "armingSword", model: "knight" }, { kind: "scabbard", blade: "knight" }],
      [{ kind: "armingSword", model: "poitiers" }, { kind: "scabbard", blade: "poitiers" }],
      [{ kind: "sabre" }, { kind: "scabbard", blade: "sabre" }],
      [{ kind: "katana" }, { kind: "scabbard", blade: "katana" }],
      [{ kind: "rapier" }, { kind: "scabbard", blade: "rapier" }],
      [{ kind: "dagger" }, { kind: "sheath", blade: "dagger" }],
      [{ kind: "knife" }, { kind: "sheath", blade: "knife" }],
    ];
    for (const [drawn, made] of fits)
      for (let seed: number = 0; seed < 10; seed++) {
        const blade = requireArchetypeFixture(AutoMovieArchetypeSword.create(drawn, seed));
        const length: number = blade.dimensions.bladeLength!;
        const width: number = blade.dimensions.bladeWidth!;
        const fitted = requireArchetypeFixture(AutoMovieArchetypeHolster.create(drawn.model === undefined ? { ...made, length: length + 0.015, width: width + 0.02 } : made, seed));
        const label: string = `${drawn.kind}@${seed}`;
        assert.ok(archetypeExtent(fitted, "y").size > length, `${label} longer than the blade`);
        assert.ok(archetypeExtent(fitted, "z", ["throat"]).size > width, `${label} throat wider than the blade`);
      }
    for (const kind of ["scabbard", "sheath"] as const)
      for (const seed of [0, 1, 2]) {
        const carrier = requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind }, seed));
        near(carrier.affordance("mouth").frame.translation.y, archetypeExtent(carrier, "y", ["throat"]).high, `${kind}@${seed} mouth`);
      }
  });

  test("stands one upright quiver slot per arrow on the mouth, inside the tube and evenly apart", (): void => {
    for (const count of [undefined, 1, 24, 50] as const) {
      const quiver = requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "quiver", slots: count }, 3));
      const n: number = count ?? 12;
      const slots: IAutoMovieAffordance[] = slotsOf(quiver);
      const r: number = quiver.dimensions.diameter! / 2;
      const mouth: number = quiver.affordance("socket").frame.translation.y;
      assert.equal(slots.length, n);
      for (const slot of slots) {
        const at: IAutoMovieVector3 = slot.frame.translation;
        near(at.y, mouth, `${n}: ${slot.id} on the mouth`, 1e-12);
        assert.ok(Math.hypot(at.x, at.z) < r, `${n}: ${slot.id} inside the tube`);
        near(Math.abs(slot.frame.rotation.w), 1, `${n}: ${slot.id} upright`, 1e-12);
      }
      for (let i: number = 0; i < slots.length; i++)
        for (let j: number = i + 1; j < slots.length; j++)
          assert.ok(
            AutoMovieEngineVector3.distance(slots[i]!.frame.translation, slots[j]!.frame.translation) >= r / Math.sqrt(n),
            `${n}: ${slots[i]!.id} crowds ${slots[j]!.id}`,
          );
    }
    for (const slots of [0, 51, 2.5])
      assertArchetypeRefused(AutoMovieArchetypeHolster.create({ kind: "quiver", slots }), { axis: "slots", value: slots });
    const holsterSlots: { kind: "holster"; slots: number } extends AutoMovieArchetypeHolster.IParams ? true : false = false;
    assert.equal(holsterSlots, false);
  });

  test("builds the 1841 Ordnance Manual's cartridge box: its size, its 20 cartridge places and its flap", (): void => {
    const box = requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "pouch" }, 1));
    for (const [name, inches] of [
      ["length", 7.7],
      ["thickness", 1.6],
      ["depth", 5.8],
      ["width", 8.5],
    ] as const)
      near(box.dimensions[name]!, inches * INCH, name);
    assert.equal(box.provenance.bands.mass?.provisional, true);
    near(archetypeExtent(box, "z", ["box"]).size, 7.7 * INCH, "box collider length");
    near(archetypeExtent(box, "y", ["box"]).size, 5.8 * INCH, "box collider depth");

    const slots: IAutoMovieAffordance[] = slotsOf(box);
    assert.equal(slots.length, 20);
    for (const slot of slots) {
      const at: IAutoMovieVector3 = slot.frame.translation;
      assert.equal(slot.kind, "socket");
      near(at.y, 5.8 * INCH, `${slot.id} on the top`);
      assert.ok(at.x > 0 && at.x < 1.6 * INCH && Math.abs(at.z) < (7.7 * INCH) / 2, `${slot.id} inside the outline`);
    }
    // Six in a 2 by 1.35 in tin pack three along by two across, 2 in over 3; four in a 1.35 in square, 1.35 in over 2.
    const cell: number = Math.min((2 * INCH) / 3, (1.35 * INCH) / 2);
    for (let a: number = 0; a < slots.length; a++)
      for (let b: number = a + 1; b < slots.length; b++) {
        const p: IAutoMovieVector3 = slots[a]!.frame.translation;
        const q: IAutoMovieVector3 = slots[b]!.frame.translation;
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= cell - 1e-9, `${slots[a]!.id} overlaps ${slots[b]!.id}`);
      }
    assert.equal(slotsOf(requireArchetypeFixture(AutoMovieArchetypeHolster.create({ kind: "pouch", slots: 6 }, 1))).length, 6);
    for (const count of [0, 21, 2.5])
      assertArchetypeRefused(AutoMovieArchetypeHolster.create({ kind: "pouch", slots: count }, 1), { axis: "slots", value: count });

    const lid: IAutoMovieAffordance = box.affordance("lid");
    assert.equal(lid.kind, "hinge");
    assert.ok(lid.travel! > 0);
    const open = requireArchetypeFixture(box.articulate({ lid: lid.travel! }));
    for (const posed of [box, open]) assert.ok(AutoMovieEngineModelValidation.validateModel({ model: posed }).success);
    assert.ok(archetypeExtent(open, "y", ["lid"]).high > archetypeExtent(box, "y", ["lid"]).high);
    for (const id of ["strap", "belt"] as const) assert.equal(box.affordance(id).kind, "hook");
  });
});
