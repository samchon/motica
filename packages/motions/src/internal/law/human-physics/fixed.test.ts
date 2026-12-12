import type { ILaw as IHumanPhysicsLaw } from "./ILaw";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBalance } from "@automovie/interface";

import { declared } from "./declared";
import { fixed } from "./fixed";
import { instant } from "./instant";

const law = {
  balance: { by: "trunk", from: { event: "start" }, to: { event: "end" } },
} satisfies IHumanPhysicsLaw;

describe("fixed", () => {
  test("refuses a weighted shift on a pose that cannot move, naming the part and reason", () => {
    const denied = fixed({ balance: {} }, "the pose is fixed", law);
    assert.ok(!denied.success && denied.value === null);
    assert.equal(denied.errors[0]?.axis, "balance.by");
    assert.equal(denied.errors[0]?.value, "trunk");
    assert.equal(denied.errors[0]?.reason, "the pose is fixed");
  });

  test("admits no shift and a zero-weight shift", () => {
    assert.ok(fixed({}, "the pose is fixed", law).success);
    assert.ok(fixed({ balance: { weight: 0 } }, "the pose is fixed", law).success);
  });
});

describe("declared", () => {
  test("declares the window only when the params give a balance", () => {
    const window: IAutoMovieMotionHumanBalance.Window = null;
    assert.deepEqual(declared({}, window), {});
    assert.deepEqual(declared({ balance: {} }, window), { balanceWindow: null });
  });
});

describe("instant", () => {
  test("anchors a bound on its own performer unless it names another, copying only given fields", () => {
    assert.deepEqual(instant({ event: "lift" }, "self"), { of: "self", event: "lift" });
    assert.deepEqual(instant({ of: "partner", event: "lift", index: 0, offset: -0.5 }, "self"), {
      of: "partner",
      event: "lift",
      index: 0,
      offset: -0.5,
    });
  });
});
