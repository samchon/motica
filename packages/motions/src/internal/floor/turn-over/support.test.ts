import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanTurnOver } from "@automovie/interface";

import { support } from "./support";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("support", () => {
  const root = { x: 0.2, y: 0.45, z: -1 };
  // The support reads only the entry root and the named prop's affordances.
  const context = {
    offset: 0,
    entry: { posture: { root } },
    prop: (id: string) => ({
      prop: {
        affordances:
          id === "bed"
            ? [
                { id: "mattress", kind: "surface" },
                { id: "edge", kind: "seat" },
              ]
            : undefined,
      },
    }),
  } as unknown as IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTurnOver>;
  const on = (fields: object): IAutoMovieMotionHumanTurnOver.IOn => fields as IAutoMovieMotionHumanTurnOver.IOn;
  function refused(result: ReturnType<typeof support>, value: string): void {
    assert.ok(!result.success);
    assert.equal(result.value, null);
    const [error]: typeof result.errors = result.errors;
    assert.equal(error?.kind, "affordance");
    assert.equal(error?.axis, "on");
    assert.equal(error?.value, value);
    assert.equal(error?.reason, `the prop declares no lying surface named ${value}`);
  }

  test("turns over on the surface under the entry root when no prop is named", () => {
    assert.deepEqual(requireMotionValue(support(context, undefined)), { type: "surface", under: root });
  });

  test("turns over on the prop's named lying surface", () => {
    assert.deepEqual(requireMotionValue(support(context, on({ prop: "bed", surface: "mattress" }))), {
      type: "site",
      entity: "bed",
      site: "mattress",
    });
  });

  test("refuses a surface the prop does not declare as one to lie on", () => {
    refused(support(context, on({ prop: "bed", surface: "edge" })), "edge");
    refused(support(context, on({ prop: "bed" })), "surface");
    refused(support(context, on({ prop: "chair", surface: "mattress" })), "mattress");
  });
});
