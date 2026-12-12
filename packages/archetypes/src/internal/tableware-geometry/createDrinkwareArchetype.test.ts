import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMoviePhysicalShape, IAutoMovieRigidTransform } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeDrinkware } from "../../props/AutoMovieArchetypeDrinkware";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createDrinkwareArchetype } from "./createDrinkwareArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** Metre rounding for the analytic cylinder and handle projections. */
const ROUNDING: number = 1e-9;

/** The vessel lies in its own frame for a direct radial probe. */
const ORIGIN: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

/** A 5 mm contact probe, posed independently of the vessel and its grip. */
const PROBE: IAutoMoviePhysicalShape = { id: "contact-probe", kind: "sphere", material: "test", radius: 0.005, transform: ORIGIN };

const SEEDS: number = 200;

describe("createDrinkwareArchetype", (): void => {
  test("fills a vessel from empty to full and refuses a fill outside that on its axis", (): void => {
    for (const fill of [0, 0.5, 1]) assert.doesNotThrow(() => requireArchetypeFixture(createDrinkwareArchetype({ kind: "cup", fill })));
    for (const fill of [-0.5, 1.5]) assertArchetypeRefused(createDrinkwareArchetype({ kind: "cup", fill }), { axis: "fill" });
  });

  test("draws a glass's and a mug's body and the mug's hook bar inside their catalogue bands", (): void => {
    const body = (kind: "glass" | "mug", axis: "y" | "z") => (seed: number): number => {
      const extent = archetypeExtent(requireArchetypeFixture(createDrinkwareArchetype({ kind }, seed)).shapes(), axis, ["body"]);
      return axis === "y" ? extent.high : 2 * extent.high;
    };
    assert.deepEqual(
      archetypeBandSweep([
        { name: "glass height", minimum: 0.14, maximum: 0.15, source: "catalogue glass", measure: body("glass", "y"), tolerance: ROUNDING },
        { name: "glass diameter", minimum: 0.083, maximum: 0.089, source: "catalogue glass", measure: body("glass", "z"), tolerance: ROUNDING },
        { name: "mug height", minimum: 3.88 * 0.0254, maximum: 3.88 * 0.0254, source: "catalogue mug", measure: body("mug", "y"), tolerance: ROUNDING },
        { name: "mug diameter", minimum: 3.5 * 0.0254, maximum: 3.5 * 0.0254, source: "catalogue mug", measure: body("mug", "z"), tolerance: ROUNDING },
        {
          name: "mug hook bar",
          minimum: 0.008,
          maximum: 0.016,
          source: "catalogue mug",
          measure: (seed: number): number => archetypeExtent(requireArchetypeFixture(createDrinkwareArchetype({ kind: "mug" }, seed)).shapes(), "z", ["handle"]).size,
          tolerance: ROUNDING,
        },
      ]),
      [],
    );
  });

  test("grips the body cylinder round its middle, sets the lip on the +Z rim and hooks only a mug's bar", (): void => {
    for (const kind of ["glass", "mug"] as const)
      for (let seed: number = 0; seed < SEEDS; ++seed) {
        const vessel = requireArchetypeFixture(createDrinkwareArchetype({ kind }, seed));
        const label: string = `${kind}@${seed}`;
        const shapes: IAutoMoviePhysicalShape[] = vessel.shapes();
        const height: number = archetypeExtent(shapes, "y", ["body"]).high;
        const radius: number = archetypeExtent(shapes, "z", ["body"]).high;
        const grip: IAutoMovieAffordance = vessel.affordance("body");
        assert.equal(grip.grip, "power", label);
        assert.equal(grip.symmetry, "round", label);
        assert.ok(nclose(grip.aperture!, 2 * radius, ROUNDING), `${label} aperture`);
        assert.ok(nclose(grip.length!, height, ROUNDING), `${label} length`);
        assert.ok(vclose(grip.frame.translation, { x: 0, y: height / 2, z: 0 }, ROUNDING), `${label} grip`);
        const lip: IAutoMovieAffordance = vessel.affordance("lip");
        assert.equal(lip.kind, "ledge", label);
        assert.ok(vclose(lip.frame.translation, { x: 0, y: height, z: radius }, ROUNDING), `${label} lip`);
        if (kind === "glass") assert.ok(!vessel.affordances.some(({ id }) => id === "handle"), label);
        else {
          const handle: IAutoMovieAffordance = vessel.affordance("handle");
          assert.equal(handle.grip, "hook", label);
          assert.ok(nclose(handle.aperture!, archetypeExtent(shapes, "z", ["handle"]).size, ROUNDING), `${label} hook`);
        }
      }
  });

  test("meets palm and thumb probes on opposite sides of the body at the same signed clearance", (): void => {
    for (const kind of ["glass", "mug"] as const)
      for (let seed: number = 0; seed < SEEDS; seed += 20) {
        const shapes: IAutoMoviePhysicalShape[] = requireArchetypeFixture(createDrinkwareArchetype({ kind }, seed)).shapes();
        const height: number = archetypeExtent(shapes, "y", ["body"]).high;
        const radius: number = archetypeExtent(shapes, "z", ["body"]).high;
        const distance = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shapes.find(({ id }) => id === "body")!, PROBE);
        for (const side of [-1, 1])
          for (const clearance of [-0.002, 0, 0.002]) {
            const probe: IAutoMovieRigidTransform = { position: { x: 0, y: height / 2, z: side * (radius + 0.005 + clearance) }, rotation: ORIGIN.rotation };
            assert.ok(nclose(distance(ORIGIN, probe), clearance, ROUNDING), `${kind}@${seed} ${side} ${clearance}`);
          }
      }
  });

  test("hooks a short cup's thick, tall handle at the centre of its bar", (): void => {
    const cup = requireArchetypeFixture(createDrinkwareArchetype({ kind: "cup", handleDiameter: 0.016, handleLoop: AutoMovieArchetypeDrinkware.LOOP.handleLoop.maximum }));
    const bar = archetypeExtent(cup.shapes(), "y", ["handle"]);
    assert.ok(nclose(cup.affordance("handle").frame.translation.y, (bar.low + bar.high) / 2, ROUNDING));
  });
});
