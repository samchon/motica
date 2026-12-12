import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieContactReceipt,
  IAutoMovieEffectRecipe,
} from "@automovie/interface";

import { compileImpactEffects } from "./compileImpactEffects";

describe("compileImpactEffects", () => {
  it("bursts a solver receipt by its measured impulse, ignoring a formula estimate", () => {
    // Ten particles per impulse: impulse 2 bursts 20.
    assert.equal(burst(receipt("hit", "solver", 2), { hit: 7 }), 20);
  });

  it("bursts a geometric receipt only by an explicit formula estimate", () => {
    const geometric = receipt("touch", "geometric", null);
    assert.throws(() => burst(geometric, {}), {
      name: "Error",
      message: "Impact effect requires a measured or formula impulse for touch",
    });
    assert.equal(burst(geometric, { touch: 3 }), 30);
  });

  it("refuses a geometric receipt that asserts a solved impulse or solver samples", () => {
    const geometric = receipt("touch", "geometric", null);
    const samples = [
      {
        start: 1,
        end: 1 + 1 / 120,
        impulse: 2,
        point: geometric.point,
        normal: geometric.normal,
        separation: 0,
        compression: 0,
      },
    ];
    for (const forged of [{ ...geometric, impulse: 2 }, { ...geometric, samples }])
      assert.throws(() => burst(forged, { touch: 3 }), {
        name: "Error",
        message: "Geometric contact cannot assert solved impulses",
      });
  });
});

function burst(contact: IAutoMovieContactReceipt, geometricImpulses: Record<string, number>): number {
  const streams = compileImpactEffects({
    contacts: [contact],
    geometricImpulses,
    recipe: recipe(),
    end: 3,
    fixedStepDuration: 1 / 120,
    particlesPerImpulse: 10,
    speedPerImpulse: 1,
    upwardFraction: 0,
    maximumEffects: 1,
  });
  assert.equal(streams.length, 1);
  return streams[0]!.recipe.emission.burst;
}

function receipt(
  id: string,
  source: IAutoMovieContactReceipt["source"],
  impulse: number | null,
): IAutoMovieContactReceipt {
  return {
    id,
    source,
    start: 1,
    end: 1,
    a: { body: "a", bone: "root", shape: "surface", material: "solid" },
    b: { body: "b", bone: "root", shape: "surface", material: "solid" },
    point: { x: 0, y: 1, z: 0 },
    normal: { x: 1, y: 0, z: 0 },
    impulse,
    separation: 0,
    compression: 0,
  };
}

function recipe(): IAutoMovieEffectRecipe {
  return {
    id: "spray",
    kind: "spray",
    seed: 1,
    emission: { rate: 0, burst: 1, duration: 1 / 120 },
    particle: {
      lifetime: { min: 1, max: 1 },
      size: { min: 0.02, max: 0.03 },
      color: "#335577",
      opacity: { min: 0.8, max: 0.8, envelope: "constant" },
    },
    motion: { wind: { x: 0, y: 0, z: 0 }, rise: 0, turbulence: 0 },
    budget: { maxParticles: 128, lodDistance: 100 },
    blend: "alpha",
  };
}
