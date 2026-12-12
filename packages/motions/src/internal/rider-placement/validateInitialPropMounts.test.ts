import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanProp, IAutoMovieRigidTransform } from "@automovie/interface";

import { softPanel } from "../test/engine/softPanel";
import { testAffordance } from "../test/motions/testAffordance";
import { validateInitialPropMounts } from "./validateInitialPropMounts";

/** No offset. */
const AT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

/** A rigid prop at the origin with the named points and, when given, a mount. */
function prop(
  subject: string,
  points: IAutoMovieMotionHumanProp["affordances"],
  mounted?: IAutoMovieMotionHumanProp.IMounted,
): IAutoMovieMotionHumanProp {
  return {
    subject,
    frame: AT,
    points: {},
    affordances: points,
    ...(mounted === undefined ? {} : { mounted }),
  };
}

/** A rack with a peg and a shelf. */
const RACK: IAutoMovieMotionHumanProp = prop("rack", [
  testAffordance("peg", "hook", { x: 0, y: 1, z: 0 }),
  testAffordance("shelf", "surface", { x: 0, y: 0.5, z: 0 }),
]);

/** A holder with a rim socket, mounted when given. */
function holder(subject: string, mounted?: IAutoMovieMotionHumanProp.IMounted): IAutoMovieMotionHumanProp {
  return prop(subject, [testAffordance("rim", "socket", { x: 0, y: 0.1, z: 0 })], mounted);
}

const CUP: IAutoMovieMotionHumanProp = holder("cup", { prop: "rack", point: "peg", offset: AT });

/** The finding for one refused mount. */
function refusal(result: ReturnType<typeof validateInitialPropMounts>): IAutoMovieMotionError {
  assert.ok(!result.success);
  const error: IAutoMovieMotionError | undefined = result.errors[0];
  assert.ok(error !== undefined);
  return error;
}

describe("validateInitialPropMounts", () => {
  test("admits a two-level chain through a prop's own socket and an unmounted prop", () => {
    const props = [RACK, CUP, holder("lid", { prop: "cup", point: "rim", offset: AT }), holder("spare")];
    const admitted = validateInitialPropMounts(props);
    assert.ok(admitted.success);
    assert.deepEqual(admitted.value, props);
  });

  test("refuses a chain that returns, naming its path", () => {
    const mounted = holder("b", { prop: "a", point: "rim", offset: AT });
    const result = validateInitialPropMounts([
      holder("a", { prop: "b", point: "rim", offset: AT }),
      mounted,
    ]);
    const refused = refusal(result);
    assert.equal(refused.axis, "props.a.mounted");
    assert.deepEqual(refused.value, ["a", "b", "a"]);
    assert.equal(result.value[0]?.mounted, undefined);
    assert.equal(result.value[1], mounted);
  });

  test("refuses a mounted prop with another placement authority, on its mount", () => {
    for (const change of [
      { fixed: true },
      { worn: { subject: "actor", bone: "head" as const, offset: AT } },
      { soft: softPanel({ columns: 2, rows: 2 }) },
      { motion: (): IAutoMovieRigidTransform => AT },
    ])
      assert.equal(refusal(validateInitialPropMounts([RACK, { ...CUP, ...change }])).axis, "props.cup.mounted");
  });

  test("refuses a mount on a missing prop or an undeclared affordance, on that field", () => {
    assert.equal(
      refusal(validateInitialPropMounts([holder("cup", { prop: "shelf", point: "peg", offset: AT })])).axis,
      "props.cup.mounted.prop",
    );
    assert.equal(
      refusal(validateInitialPropMounts([RACK, holder("cup", { prop: "rack", point: "hook", offset: AT })])).axis,
      "props.cup.mounted.point",
    );
  });

  test("refuses an offset whose rotation is not a unit quaternion", () => {
    const offset: IAutoMovieRigidTransform = { ...AT, rotation: { x: 0, y: 0, z: 0, w: 2 } };
    assert.equal(
      refusal(validateInitialPropMounts([RACK, holder("cup", { prop: "rack", point: "peg", offset })])).axis,
      "props.cup.mounted.offset",
    );
  });
});
