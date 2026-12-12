import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMovieContactReceipt } from "@automovie/interface";

import { prepareSampleContactSurfaceResponse } from "./prepareSampleContactSurfaceResponse";

describe("prepareSampleContactSurfaceResponse", () => {
  it("weights a solver receipt by its measured impulse, ignoring a formula estimate", () => {
    // Weight 0.1 per impulse, centred and undecayed: impulse 2 gives 0.2.
    close(weight(receipt("hit", "solver", 2), { hit: 7 }), 0.2);
  });

  it("weights a geometric receipt only by an explicit formula estimate", () => {
    const geometric = receipt("touch", "geometric", null);
    assert.throws(() => weight(geometric, {}), {
      name: "Error",
      message: "Surface response requires an impulse for touch",
    });
    close(weight(geometric, { touch: 3 }), 0.3);
  });

  it("refuses a geometric receipt that asserts a solved impulse or solver samples", () => {
    const geometric = receipt("touch", "geometric", null);
    for (const forged of [{ ...geometric, impulse: 2 }, { ...geometric, samples: [sample(geometric)] }])
      assert.throws(() => weight(forged, { touch: 3 }), {
        name: "Error",
        message: "Geometric contact cannot assert solved impulses",
      });
  });
});

function weight(contact: IAutoMovieContactReceipt, geometricImpulses: Record<string, number>): number {
  return prepareSampleContactSurfaceResponse({
    contacts: [contact],
    radius: 0.5,
    weightPerImpulse: 0.1,
    geometricImpulses,
    decayDuration: Infinity,
  })({ time: 2, point: contact.point, center: (event: IAutoMovieContactReceipt) => event.point });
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

function sample(contact: IAutoMovieContactReceipt) {
  return {
    start: 1,
    end: 1 + 1 / 120,
    impulse: 2,
    point: contact.point,
    normal: contact.normal,
    separation: 0,
    compression: 0,
  };
}

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${actual} vs ${expected}`);
}
