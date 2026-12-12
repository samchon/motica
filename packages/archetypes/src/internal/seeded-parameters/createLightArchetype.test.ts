import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

const { FOOT, INCH, POUND } = AutoMovieArchetypeUnits;

/** Dietz's lantern, with its handle extended as a museum measured it. */
const LANTERN: string = "Dietz #20 Junior, lanternnet.com and the Morehead State museum";

const SEEDS: readonly number[] = [0, 1, 2];

function light(kind: AutoMovieArchetypeLight.IParams["kind"], seed: number) {
  return requireArchetypeFixture(AutoMovieArchetypeLight.create({ kind }, seed));
}

function row(name: string, minimum: number, maximum: number, source: string, measure: (seed: number) => number): archetypeBandSweep.IRow {
  return { name, minimum, maximum, source, measure };
}

function near(actual: number, expected: number, label: string, tolerance: number = 1e-9): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not ${expected}`);
}

describe("createLightArchetype", (): void => {
  test("keeps every light inside its cited dimensions over 200 seeds", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        row("taper length", 0.25, 0.26, "IKEA VINTERFINT and KLOKHET tapers", (s) => archetypeExtent(light("candle", s), "y").size),
        row("torch length", 16 * INCH, 24 * INCH, "fire-performance torches, 16 to 24 in", (s) => archetypeExtent(light("fireTorch", s), "y").size),
        row("torch shaft", 0.03, 0.04, "Kong and Lowe 2005", (s) => light("fireTorch", s).affordance("grip").aperture!),
        row("torch mass", 0.205, 0.265, "fire-performance torches", (s) => light("fireTorch", s).body.mass),
        row("pendant drop", 4 * FOOT + 22 * INCH, 4 * FOOT + 22 * INCH, "IKEA SKURUP, cord and shade", (s) => -archetypeExtent(light("pendant", s), "y").low),
        row("pendant shade", 15 * INCH, 15 * INCH, "IKEA SKURUP", (s) => archetypeExtent(light("pendant", s), "x", ["shade"]).size),
        ...(
          [
            ["tableLamp", 0.41, 0.15, 0.19, 0.15, 0.62 + 0.19],
            ["floorLamp", 1.53, 0.29, 0.42, 0.31, 3.06 + 0.49],
          ] as const
        ).flatMap(([kind, overall, base, shade, height, mass]): archetypeBandSweep.IRow[] => {
          const source: string = `IKEA RINGSTA/SKAFTET ${kind}`;
          return [
            row(`${kind} overall`, overall, overall, source, (s) => archetypeExtent(light(kind, s), "y").size),
            row(`${kind} base`, base, base, source, (s) => archetypeExtent(light(kind, s), "x", ["base"]).size),
            row(`${kind} shade`, shade, shade, source, (s) => archetypeExtent(light(kind, s), "x", ["shade"]).size),
            row(`${kind} shade height`, height, height, source, (s) => archetypeExtent(light(kind, s), "y", ["shade"]).size),
            row(`${kind} grip`, shade, shade, source, (s) => light(kind, s).affordance("grip").aperture!),
            row(`${kind} mass`, mass, mass, source, (s) => light(kind, s).body.mass),
          ];
        }),
        ...(
          [
            ["lantern height", "y", ["cap"], "high", 12],
            ["lantern bail", "y", undefined, "high", 16],
            ["lantern base", "x", ["fount"], "size", 5 + 1 / 4],
            ["lantern globe height", "y", ["globe"], "size", 5 + 1 / 2],
            ["lantern globe", "x", ["globe"], "size", 2 + 13 / 16],
          ] as const
        ).map(([name, axis, parts, end, inches]) =>
          row(name, inches * INCH, inches * INCH, LANTERN, (s) => archetypeExtent(light("lantern", s), axis, parts === undefined ? undefined : [...parts])[end]),
        ),
        row("lantern mass", 2 * POUND, 2 * POUND, LANTERN, (s) => light("lantern", s).body.mass),
      ]),
      [],
    );
  });

  test("stands the candle's and the torch's flame on top, +Y up", (): void => {
    for (const seed of SEEDS)
      for (const kind of ["candle", "fireTorch"] as const) {
        const produced = light(kind, seed);
        const flame = produced.affordance("light");
        near(flame.frame.translation.y, archetypeExtent(produced, "y").high, `${kind}@${seed} flame`);
        near(AutoMovieArchetypeFrame.axis(flame.frame, "y").y, 1, `${kind}@${seed} up`, 1e-12);
      }
  });

  test("shines the pendant straight down from its shade's lowest point and hooks it atop its cord", (): void => {
    for (const seed of SEEDS) {
      const pendant = light("pendant", seed);
      const beam = pendant.affordance("light");
      near(beam.frame.translation.y, archetypeExtent(pendant, "y", ["shade"]).low, `beam@${seed}`);
      near(AutoMovieArchetypeFrame.axis(beam.frame, "y").y, -1, `beam@${seed} down`, 1e-12);
      near(pendant.affordance("hook").frame.translation.y, archetypeExtent(pendant, "y").high, `hook@${seed}`);
    }
  });

  test("seats a standing lamp's bulb on its lampholder inside the shade over a heavy base", (): void => {
    for (const seed of SEEDS)
      for (const [kind, stem] of [
        ["tableLamp", 0.3],
        ["floorLamp", 1.3],
      ] as const) {
        const lamp = light(kind, seed);
        const bulb = lamp.affordance("light");
        const shade = archetypeExtent(lamp, "y", ["shade"]);
        near(bulb.frame.translation.y, stem, `${kind}@${seed} lampholder`);
        assert.ok(bulb.frame.translation.y >= shade.low && bulb.frame.translation.y <= shade.high, `${kind}@${seed} inside the shade`);
        near(AutoMovieArchetypeFrame.axis(bulb.frame, "y").y, 1, `${kind}@${seed} up`, 1e-12);
        assert.ok(lamp.body.centerOfMass !== null && lamp.body.centerOfMass.y <= stem / 2, `${kind}@${seed} balance`);
      }
  });

  test("burns the lantern at its globe's foot and hangs and carries it by its bail's top wire", (): void => {
    for (const seed of SEEDS) {
      const lantern = light("lantern", seed);
      const flame = lantern.affordance("light");
      const grip = lantern.affordance("grip");
      const bail = archetypeExtent(lantern, "y", ["bail"]);
      const top: number = (bail.low + bail.high) / 2;
      near(flame.frame.translation.y, archetypeExtent(lantern, "y", ["globe"]).low, `flame@${seed}`);
      near(AutoMovieArchetypeFrame.axis(flame.frame, "y").y, 1, `flame@${seed} up`, 1e-12);
      near(lantern.affordance("hook").frame.translation.y, top, `hook@${seed}`);
      near(grip.frame.translation.y, top, `grip@${seed}`);
      assert.equal(grip.grip, "hook");
      near(Math.abs(AutoMovieArchetypeFrame.axis(grip.frame, "x").x), 1, `grip@${seed} along the bail`, 1e-12);
      near(grip.length!, archetypeExtent(lantern, "x", ["fount"]).size, `grip@${seed} length`);
    }
  });
});
