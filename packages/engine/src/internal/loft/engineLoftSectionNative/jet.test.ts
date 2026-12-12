import assert from "node:assert/strict";
import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionJet, IAutoMovieViewSectionField } from "@automovie/interface";

import { jet } from "./jet";

const E: number = Math.SQRT2 - 1;
const extent: IAutoMovieViewSectionField.IStationJet = [3, 0.5, -0.25];
const shoulder: IAutoMovieViewSectionField.IStationJet = [E, 0, 0];

describe("jet", () => {
  for (const [name, touch] of [
    ["four-quarter section", undefined],
    ["chain with zero touch offsets", [0, 0, 0, 0]],
  ] as const)
    test(`scales a circle uniformly along the station on a ${name}`, () => {
      // rho(s, phi) = r(s): s = r' e_r, ss = r'' e_r and st = r' e_turn.
      const read: ReturnType<typeof jet> = jet({
        extents: [extent, extent, extent, extent],
        shoulders: [shoulder, shoulder, shoulder, shoulder],
        ...(touch === undefined
          ? {}
          : {
              touch: touch.map(
                (v: number): IAutoMovieViewSectionField.IStationJet => [v, 0, 0],
              ),
            }),
      });
      for (const phi of [0.3, 2.1, 3.9, 5.5]) {
        const c: number = Math.cos(phi);
        const s: number = Math.sin(phi);
        const out: IAutoMovieLoftSectionJet = requireLoftSample(read, phi);
        const expected: [number, number][] = [
          [3 * c, 3 * s],
          [0.5 * c, 0.5 * s],
          [-0.25 * c, -0.25 * s],
          [-0.5 * s, 0.5 * c],
        ];
        [out.p, out.s, out.ss, out.st].forEach((v: number[], k: number): void => {
          assert.ok(Math.abs(v[0]! - expected[k]![0]) < 1e-8, `${phi} ${k}`);
          assert.ok(Math.abs(v[1]! - expected[k]![1]) < 1e-8, `${phi} ${k}`);
        });
      }
    });

  test("refuses a chain source declaring both split forms", () => {
    const flat: IAutoMovieViewSectionField.IStationJet = [1, 0, 0];
    assert.match(
      readGeometryRefusal(jet({
          extents: [extent, extent, extent, extent],
          shoulders: [shoulder, shoulder, shoulder, shoulder],
          splits: [[flat, flat, flat, flat], [flat, flat, flat, flat], [flat, flat, flat, flat], [flat, flat, flat, flat]],
          pieces: [[], [], [], []],
        })),
      /Native split-quarter chain/,
    );
  });
});
