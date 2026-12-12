import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryOrderedLineage,
  IAutoMovieRecoverySectionsInput,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { observeRecoverySections } from "../mesh-observations/observeRecoverySections";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { observeRecoveryOrderedCuts } from "./observeRecoveryOrderedCuts";

describe("observeRecoveryOrderedCuts", (): void => {
  test("maps saved exact lineage through a native face injection in the registered frame", (): void => {
    const vertices: IAutoMovieRecoverySectionsInput["verticesMm"] = [
      [0, 0, 0],
      [3, 0, 0],
      [0, 0, 3],
      [0, 3, 0],
    ];
    const triangles: IAutoMovieRecoverySectionsInput["triangles"] = [
      [0, 3, 1],
      [0, 2, 3],
      [0, 1, 2],
      [1, 3, 2],
    ];
    const input: IAutoMovieRecoverySectionsInput = {
      name: "two-components",
      coordinatesMm: [2, 0.5, -1, 3],
      verticesMm: [
        ...vertices,
        ...vertices.map(
          (p: [number, number, number]): [number, number, number] => [
            p[0] + 10,
            p[1],
            p[2],
          ],
        ),
      ],
      triangles: [
        ...triangles,
        ...triangles.map(
          (t: [number, number, number]): [number, number, number] => [
            t[0] + 4,
            t[1] + 4,
            t[2] + 4,
          ],
        ),
      ],
      axis: [0, 2, 0],
      reference: [2, 0, 0],
      toleranceMm: 0.01,
      maxSpans: 32,
      exactCoordinateAliases: false,
      sourceOrientationSign: 1,
      cornerDegrees: 45,
    };
    const exactLineage: IAutoMovieRecoverySourceLineage[] = [];
    const singlePlane: IAutoMovieRecoverySectionsInput = {
      ...input,
      coordinatesMm: [0.5],
    };
    const curveOnly: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(singlePlane, {
      curveFormat: "hermite",
    });
    const exact: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      { ...singlePlane, includeExactSourceLineage: true },
      {
        curveFormat: "hermite",
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          exactLineage.push(record);
        },
      },
    );
    if (
      !curveOnly.success ||
      curveOnly.value === null ||
      (curveOnly.type !== "complete" && curveOnly.type !== "partial") ||
      !exact.success ||
      exact.value === null ||
      (exact.type !== "complete" && exact.type !== "partial")
    )
      throw new Error(
        "Single-plane exact lineage must retain its coefficient publication",
      );
    assert.deepStrictEqual(
      exact.value,
      curveOnly.value,
      "exact retention adds no curve or plane",
    );
    assert.deepStrictEqual(
      [...(exactLineage[0].exactSourceTriangleIds ?? [])].sort(
        (a: number, b: number): number => a - b,
      ),
      [0, 1, 3],
      "single-plane exact first component",
    );
    assert.deepStrictEqual(
      [...(exactLineage[1].exactSourceTriangleIds ?? [])].sort(
        (a: number, b: number): number => a - b,
      ),
      [4, 5, 7],
      "single-plane exact second component",
    );
    const frame = exact.value.frame;
    const originalIds: number[] = input.triangles.map(
      (_face, i): number => 10 * (i + 1),
    );
    function selection(
      ids: readonly number[],
    ): IAutoMovieRecoveryOrderedLineage.IInput {
      return {
        name: input.name,
        sourceIdentity: "fixed-source",
        sourceSelectionIdentity: "fixed-selection",
        verticesMm: input.verticesMm,
        triangles: input.triangles,
        axis: input.axis,
        reference: input.reference,
        exactCoordinateAliases: input.exactCoordinateAliases,
        originalTriangleIds: ids,
        savedSections: [
          {
            coordinateMm: 0.5,
            sourceIdentity: "fixed-source",
            sourceSelectionIdentity: "fixed-selection",
            observationIdentity: "fixed-observation",
            frame,
            exactCoordinateAliases: input.exactCoordinateAliases,
            sourceLineage: exactLineage.map(
              (record): IAutoMovieRecoverySourceLineage => ({
                ...record,
                sourceTriangleIds: record.sourceTriangleIds.map(
                  (face): number => ids[face],
                ),
                exactSourceTriangleIds: (record.exactSourceTriangleIds ?? []).map(
                  (face): number => ids[face],
                ),
              }),
            ),
          },
        ],
      };
    }
    const observeCuts = observeRecoveryOrderedCuts;
    const ordered = requireRecoveryValue(observeCuts(selection(originalIds)));
    assert.deepStrictEqual(
      ordered.sections[0].contours[0].exactSourceTriangleIds,
      [10, 20, 40],
      "ordered recut maps only native face evidence",
    );
    assert.deepStrictEqual(
      ordered.frame,
      frame,
      "ordered recut retains the registered frame",
    );
    const greatest: number[] = [...originalIds];
    greatest[0] = Number.MAX_SAFE_INTEGER;
    assert.deepStrictEqual(
      requireRecoveryValue(observeCuts(selection(greatest))).sections[0].contours[0]
        .exactSourceTriangleIds,
      [Number.MAX_SAFE_INTEGER, 20, 40],
      "the positive safe maximum remains a usable caller face ordinal",
    );
    const selected: IAutoMovieRecoveryOrderedLineage.IInput = selection(originalIds);
    const first = selected.savedSections[0]!;
    const refused: ReturnType<typeof observeCuts> = observeCuts({
      ...selected,
      savedSections: [
        first,
        {
          ...first,
          coordinateMm: 1,
          sourceLineage: [],
        },
      ],
    });
    assert.ok(!refused.success);
    assert.deepEqual(refused.value, ordered, "a refused later section retains the bound prefix");
    assert.equal(refused.errors[0]?.domain, "recovery");
    assert.equal(refused.errors[0]?.kind, "saved-section-binding");
    assert.match(refused.errors[0]?.reason ?? "", /saved and raw contour counts differ/u);
    const invalid: [string, number[]][] = [
      ["duplicate", [originalIds[1], ...originalIds.slice(1)]],
      ["negative", [-1, ...originalIds.slice(1)]],
      ["short", originalIds.slice(1)],
    ];
    for (const [label, ids] of invalid)
      assert.throws(
        () => observeCuts(selection(ids)),
        /Original face mapping is not a complete injection/u,
        `Ordered face map refuses ${label}`,
      );
  });
});
