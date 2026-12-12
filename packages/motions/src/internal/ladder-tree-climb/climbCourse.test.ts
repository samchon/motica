import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeLadder,
  AutoMovieArchetypeTree,
} from "@automovie/archetypes";

import { requireArchetypeFixture } from "../test/requireArchetypeFixture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { climbCourse } from "./climbCourse";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("climbCourse", () => {
  test("places a ladder route on a fixed clock independent of performer tempo and ends hanging", async () => {
    const body = await humanFixtureBody("m-average");
    const ladder = AutoMovieMotionHumanObject.prop(
      "ladder",
      requireArchetypeFixture(AutoMovieArchetypeLadder.create({
        kind: "fixed",
        rungs: 5,
        spacing: 0.3,
        width: 0.41,
        rungDiameter: 0.03,
      })),
      { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
    );
    const context = motionActionContext(body, {}, { props: [ladder], tempo: 1.6 });

    const prepared: Extract<ReturnType<typeof climbCourse>, { success: true }>["value"] = requireMotionValue(climbCourse(
      context,
      { type: "ladder", ladder: "ladder", rungs: 1, grips: "rails" },
      6.5,
    ));
    assert.equal(prepared.end, 6.5);
    assert.equal(prepared.ends?.kind, "hanging");
    assert.ok(prepared.events.some((e) => e.name === "move1"));

    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(climbCourse(
      context,
      { type: "ladder", ladder: "ladder", rungs: 0, grips: "rails" },
      6.5,
    ));
    assert.equal(refused.axis, "route.rungs");
  });

  test("places a tree branch route on a fixed clock ending standing on the target branch", async () => {
    const body = await humanFixtureBody("m-average");
    const tree = AutoMovieMotionHumanObject.prop(
      "oak",
      requireArchetypeFixture(AutoMovieArchetypeTree.create({
        kind: "whiteOak",
        dbh: 1,
        branches: 1,
        branchHeight: 1.4,
        branchDiameter: 0.18,
      })),
      { at: { x: 0, y: 0, z: 0.8 }, yaw: 180, fixed: true },
    );
    const context = motionActionContext(
      body,
      {},
      {
        at: { x: -body.measure.hand - body.measure.footLength / 2, y: 0, z: 0 },
        yaw: 90,
        props: [tree],
      },
    );

    const prepared: Extract<ReturnType<typeof climbCourse>, { success: true }>["value"] = requireMotionValue(climbCourse(
      context,
      { type: "branches", tree: "oak", to: 0 },
      7.2,
    ));
    assert.equal(prepared.end, 7.2);
    assert.equal(prepared.ends?.kind, "standing");
    assert.equal(
      prepared.contacts.filter((c) => c.end === 1 && c.kind === "plant").length,
      2,
    );
  });
});
