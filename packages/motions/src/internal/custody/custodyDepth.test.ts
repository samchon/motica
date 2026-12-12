import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShapeBox,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { testAffordance } from "../test/motions/testAffordance";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { custodyDepth } from "./custodyDepth";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("custodyDepth", () => {
  test("measures the prop's solid extent below a declared site's local XZ plane", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    // Box spanning y in [0, 0.24] m; grip site at y = 0.18 m -> 0.18 m lies below site.
    const box: IAutoMoviePhysicalShapeBox = {
      id: "body",
      kind: "box",
      material: "rigid",
      halfExtents: { x: 0.04, y: 0.12, z: 0.04 },
      transform: { position: { x: 0, y: 0.12, z: 0 }, rotation: ID },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "mug",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: ID },
      points: {},
      affordances: [testAffordance("handle", "handle", { x: 0.05, y: 0.18, z: 0 })],
      shapes: [box],
    };
    const context = motionActionContext(body, {}, { props: [prop] });
    assert.ok(nclose(requireMotionValue(custodyDepth(context, { prop: "mug", site: "handle" })), 0.18, 1e-12));
  });

  test("refuses an undeclared site and lists the prop's declared affordances", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const prop: IAutoMovieMotionHumanProp = {
      subject: "mug",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: ID },
      points: {},
      affordances: [testAffordance("handle", "handle", { x: 0, y: 0.1, z: 0 })],
      shapes: [],
    };
    const context = motionActionContext(body, {}, { props: [prop] });
    const result: ReturnType<typeof custodyDepth> = custodyDepth(context, { prop: "mug", site: "spout" });
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(error.kind, "affordance");
    assert.equal(error.axis, "site");
    assert.equal(error.value, "spout");
    assert.deepEqual(error.feasible, { kind: "alternatives", values: ["handle"] });
  });
});
