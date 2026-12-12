import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartLeafControls } from "./createRecoveryChartLeafControls";

describe("createRecoveryChartLeafControls", (): void => {
  test("gives one unit leaf sixteen controls, four edges and a twelve-control boundary ring", (): void => {
    const layout = requireRecoveryValue(createRecoveryChartLeafControls({ leaves: [{ id: "root", bounds: [0, 1, 0, 1] }], maxControls: 64 }));
    assert.equal(layout.controls, 16);
    assert.equal(layout.patches.length, 1);
    assert.deepEqual([...layout.patches[0].controlIds].sort((a: number, b: number): number => a - b), Array.from({ length: 16 }, (_: unknown, k: number): number => k));
    assert.equal(layout.edges.length, 4);
    assert.equal(layout.bindings.length, 4);
    assert.equal(layout.boundary.length, 12);
    assert.deepEqual(layout.relations, []);
  });

  test("shares the four controls of a common edge between side-by-side leaves", (): void => {
    const layout = requireRecoveryValue(createRecoveryChartLeafControls({
      leaves: [
        { id: "west", bounds: [0, 0.5, 0, 1] },
        { id: "east", bounds: [0.5, 1, 0, 1] },
      ],
      maxControls: 64,
    }));
    // 2 x 16 controls less the 4 on the shared edge.
    assert.equal(layout.controls, 28);
    const [west, east] = layout.patches;
    assert.ok(west !== undefined && east !== undefined);
    const shared: number[] = west.controlIds.filter((id: number): boolean => east.controlIds.includes(id));
    assert.equal(shared.length, 4);
  });

  test("refuses an empty partition, an exhausted budget and a collapsed rectangle", (): void => {
    const empty = createRecoveryChartLeafControls({ leaves: [], maxControls: 64 });
    assert.ok(!empty.success);
    assert.match(empty.errors[0]!.reason, /nonempty leaf partition/u);

    const exhausted = createRecoveryChartLeafControls({ leaves: [{ id: "root", bounds: [0, 1, 0, 1] }], maxControls: 15 });
    assert.ok(!exhausted.success);
    assert.equal(exhausted.value, null);
    assert.equal(exhausted.errors[0]!.path, "$input.maxControls");
    assert.deepEqual(exhausted.errors[0]!.value, { required: 16, limit: 15 });

    const collapsed = createRecoveryChartLeafControls({ leaves: [{ id: "root", bounds: [0, 0, 0, 1] }], maxControls: 64 });
    assert.ok(!collapsed.success);
    assert.equal(collapsed.errors[0]!.path, "$input.leaves[0]");
    assert.match(collapsed.errors[0]!.reason, /positive widths/u);
  });
});
