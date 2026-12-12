import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionLegacy, IAutoMovieLoftSectionNative, IAutoMovieLoftSectionPhase, IAutoMovieViewSectionField } from "@automovie/interface";

import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { phase as legacyPhase } from "../engineLoftSectionLegacy/phase";
import type { Family } from "./Family";
import { familyPhase } from "./familyPhase";

const E: number = Math.SQRT2 - 1;
const row = (v: number): IAutoMovieViewSectionField.IStationJet => [v, 0.3, -0.2];

describe("familyPhase", () => {
  for (const [name, touch] of [
    ["four-quarter family", undefined],
    ["chain family with zero touch offsets", [row(0), row(0), row(0), row(0)]],
  ] as const)
    test(`reads a ${name} as its station values, dropping the station derivatives`, () => {
      // Equal extents of 3 with ellipse shoulders are the circle of radius 3.
      const field: Family = {
        kind: "native",
        inputs: {
          extents: [row(3), row(3), row(3), row(3)],
          shoulders: [row(E), row(E), row(E), row(E)],
          ...(touch === undefined ? {} : { touch: [...touch] }),
        },
      };
      const read: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase> =
        requireGeometryValue(familyPhase(field));
      for (const phi of [0.1, 1.7, 3.3, 4.9]) {
        const c: number = Math.cos(phi);
        const s: number = Math.sin(phi);
        const out: IAutoMovieLoftSectionPhase = requireGeometryValue(read(phi));
        assert.ok(Math.abs(out.t[0]! + 3 * s) < 1e-8, `${phi}`);
        assert.ok(Math.abs(out.t[1]! - 3 * c) < 1e-8, `${phi}`);
        assert.ok(Math.abs(out.tt[0]! + 3 * c) < 1e-7, `${phi}`);
        assert.ok(Math.abs(out.tt[1]! + 3 * s) < 1e-7, `${phi}`);
      }
    });

  test("reads a basis family as a prepared legacy value of its coefficient row", () => {
    const rows: readonly [number[], number[], number[]] = [
      [2, 0.5],
      [0.1, 0.2],
      [0.3, 0.4],
    ];
    const field: Family = { kind: "basis", order: 1, rows };
    const prepared: IAutoMovieLoftSectionLegacy.IPrepared = { kind: "value", order: 1, rows: [rows[0]] };
    const read: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase> =
      requireGeometryValue(familyPhase(field));
    for (const phi of [0.2, 2.9])
      assert.deepEqual(requireGeometryValue(read(phi)), legacyPhase(prepared, phi));
  });
});
