import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { refuseHumanFrameSide } from "./refuseHumanFrameSide";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

describe("refuseHumanFrameSide", () => {
  test("refuses a place without a side, since one limb takes it", () => {
    const refusal: IHumanMotionAbortProps | undefined = refuseHumanFrameSide({ type: "place", name: "shoulder" });
    assert.ok(refusal);
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "target.side");
    assert.equal(refusal.value, "shoulder");
  });

  test("admits a leg only on a hang, and an arm anywhere", () => {
    assert.equal(refuseHumanFrameSide({ type: "place", name: "hang", side: "left", limb: "leg" }), undefined);
    assert.equal(refuseHumanFrameSide({ type: "place", name: "shoulder", side: "left", limb: "arm" }), undefined);
    assert.equal(refuseHumanFrameSide({ type: "place", name: "shoulder", side: "left", limb: "leg" })?.axis, "target.limb");
  });
});
