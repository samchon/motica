import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { admitBaseFootSupport } from "./admitBaseFootSupport";
import { readMotionFinding } from "../test/motions/readMotionFinding";

/** A crate that stays put, and a board that slides. */
const CRATE: IAutoMovieMotionHumanProp = { subject: "crate", frame: ORIGIN, points: {} };
const BOARD: IAutoMovieMotionHumanProp = {
  subject: "board",
  frame: ORIGIN,
  points: {},
  motion: (t: number): IAutoMovieRigidTransform => ({
    position: { x: t, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  }),
};

let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  context = motionActionContext(await humanFixtureBody("m-average"), {}, { props: [CRATE, BOARD] });
});

test("admits the ground and a prop that stays put", () => {
  assert.equal(admitBaseFootSupport(context, 1, { kind: "ground" }).success, true);
  assert.equal(admitBaseFootSupport(context, 1, { kind: "prop", subject: "crate" }).success, true);
});

test("reports the absent footrest at the start of the retimed stance", (): void => {
  const result: ReturnType<typeof admitBaseFootSupport> =
    admitBaseFootSupport({ ...context, offset: 3 }, 2, { kind: "prop", subject: "footrest" });
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.equal(result.value, null);
  assert.equal(finding.axis, "prop");
  assert.equal(finding.value, "footrest");
  assert.equal(finding.location?.filmTime, 3);
});

test("refuses a prop that moves as an affordance under the support", () => {
  const finding = readMotionFinding(
    admitBaseFootSupport(context, 1, { kind: "prop", subject: "board" }),
  );
  assert.equal(finding.kind, "affordance");
  assert.equal(finding.axis, "support");
  assert.equal(finding.value, "board");
});
