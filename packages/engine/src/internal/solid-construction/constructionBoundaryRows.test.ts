import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";


import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { constructionBoundaryRows } from "./constructionBoundaryRows";

describe("constructionBoundaryRows", () => {
  // An order-1 chain: every row holds two entries.
  const layer = (y: number, curvatures: number[] = [0, 0]): IAutoMovieLoftChain.ILayer => ({
    y,
    coefficients: [1, 0],
    slopes: [0, 0],
    curvatures,
  });
  const chain = (layers: IAutoMovieLoftChain.ILayer[], order: number = 1): IAutoMovieLoftChain => ({
    name: "column",
    order,
    rule: "polar",
    samples: 4,
    layers,
  });

  test("admits increasing layers with full density rows", () => {
    assert.equal(requireGeometryValue(constructionBoundaryRows(chain([layer(0), layer(10)]))), null);
  });

  test("refuses a chain without order or a second layer", () => {
    assert.equal(readGeometryRefusal(constructionBoundaryRows(chain([layer(0), layer(10)], 0))), "The native end of column has no valid section density/domain.");
    assert.equal(readGeometryRefusal(constructionBoundaryRows(chain([layer(0)]))), "The native end of column has no valid section density/domain.");
  });

  test("refuses layers whose stations do not increase", () => {
    assert.equal(readGeometryRefusal(constructionBoundaryRows(chain([layer(10), layer(10)]))), "The native chain column has no increasing regular domain.");
  });

  test("refuses a row of the wrong width", () => {
    assert.equal(
      readGeometryRefusal(constructionBoundaryRows(chain([layer(0), { ...layer(10), slopes: [0] }]))),
      "The native chain column has incompatible density rows.",
    );
    assert.equal(
      readGeometryRefusal(constructionBoundaryRows(chain([layer(0), layer(10, [0, 0, 0])]))),
      "The native chain column has incompatible density rows.",
    );
  });

  test("refuses a sourceless chain without curvature rows", () => {
    assert.equal(
      readGeometryRefusal(constructionBoundaryRows(chain([layer(0), { y: 10, coefficients: [1, 0], slopes: [0, 0] }]))),
      "The native chain column has unavailable physical2 or an incomplete adjoining law.",
    );
  });
});
