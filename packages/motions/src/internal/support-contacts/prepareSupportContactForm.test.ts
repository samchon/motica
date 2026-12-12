import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanSupport } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareSupportContactForm } from "./prepareSupportContactForm";

describe("prepareSupportContactForm", async () => {
  const body = await humanFixtureBody("m-average");
  const forms = prepareSupportContactForm(body);
  const points = prepareSupportContactForm(body, false);
  const contact = (part: string, socket?: string): IAutoMovieMotionHumanSupport.IContact =>
    ({ part, kind: "bear", ...(socket === undefined ? {} : { socket }) }) as unknown as IAutoMovieMotionHumanSupport.IContact;

  test("bears a seat on the floor through the hips and the thighs, free in plan", () => {
    const seat = forms(contact("seat"))({ x: 0.2, y: 0, z: 0.1 });
    assert.ok(seat.bearing!.test("hips") && seat.bearing!.test("leftUpperLeg") && !seat.bearing!.test("spine"));
    assert.deepEqual(seat.target.axes, ["x", "z"]);
    assert.deepEqual(seat.target.goal, { x: 0.2, y: 0, z: 0.1 });
  });

  test("aims a raised knee's region in all three axes, its normal down, and drops the normal for point observations", () => {
    const raised = { x: 0, y: 0.5, z: 0.3 };
    const knee = forms(contact("leftKnee"))(raised);
    assert.equal(knee.target.bone, body.surfaces.regions.kneeLeft.bone);
    assert.deepEqual(knee.target.axes, ["x", "y", "z"]);
    assert.deepEqual(knee.target.normal?.world, { x: 0, y: -1, z: 0 });
    assert.equal(points(contact("leftKnee"))(raised).target.normal, undefined);
  });

  test("constrains no axis of an unaimed contact", () => {
    assert.deepEqual(forms(contact("back"))(null).target.axes, []);
  });

  test("a back bearing uses the upper trunk even when the seat also touches", () => {
    const back = forms(contact("back"))(null);
    assert.ok(back.bearing?.test("chest"));
    assert.ok(back.bearing?.test("upperChest"));
    assert.ok(!back.bearing?.test("hips"));
    assert.ok(!back.bearing?.test("leftUpperLeg"));
  });
});
