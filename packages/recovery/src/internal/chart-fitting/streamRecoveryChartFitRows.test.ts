import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieRecoveryChartFitRows,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { streamRecoveryChartFitRows } from "./streamRecoveryChartFitRows";

test("emits position before physical derivatives and preserves the valid prefix before refusal", (): void => {
  type Row = IAutoMovieRecoveryChartFitRows.ISample;
  const corner: Row = { u: 0, v: 0, pointMm: [1, 2, 3] };
  const tangent: NonNullable<Row["physicalJet"]> = {
    directions: [
      { du: 1, dv: 0, targetMm: [1, 0, 0] },
      { du: 0, dv: 1, targetMm: [0, 1, 0] },
    ],
  };
  const produced: IAutoMovieResult<IAutoMovieRecoveryChartFitRows.IRow, IAutoMovieRecoveryError.IAdmission, null>[] = [
    ...streamRecoveryChartFitRows({ ...corner, physicalJet: tangent }),
  ];
  const rows: IAutoMovieRecoveryChartFitRows.IRow[] = produced.map(
    (result): IAutoMovieRecoveryChartFitRows.IRow => requireRecoveryValue(result),
  );
  assert.deepStrictEqual(
    rows.map((row) => [row.kind, row.coefficients.slice(0, 5), row.mass]),
    [
      ["position", [1, 0, 0, 0, 0], 1],
      ["physical-gradient", [-3, 3, 0, 0, 0], 0],
      ["physical-gradient", [-3, 0, 0, 0, 3], 0],
    ],
    "corner stencil emits one position then two signed derivatives",
  );
  const badDerivatives: [
    string,
    NonNullable<Row["physicalJet"]>["directions"][number],
    string,
  ][] = [["zero operator", { ...tangent.directions[1], dv: 0 }, "Nonzero"]];
  for (const [name, bad, reason] of badDerivatives) {
    const pending: ReturnType<typeof streamRecoveryChartFitRows> = streamRecoveryChartFitRows({
      ...corner,
      physicalJet: { directions: [tangent.directions[0], bad] },
    });
    assert.deepStrictEqual(
      [pending.next().value, pending.next().value],
      produced.slice(0, 2),
      name + " retains the validated prefix",
    );
    const refused: ReturnType<typeof pending.next> = pending.next();
    assert.ok(!refused.done && !refused.value.success, name + " refuses the invalid row");
    assert.equal(refused.value.value, null);
    assert.equal(refused.value.errors[0]?.path, "$input.physicalJet.directions[1]");
    assert.match(refused.value.errors[0]?.reason ?? "", new RegExp(reason), name);
    assert.ok(pending.next().done);
  }
});
