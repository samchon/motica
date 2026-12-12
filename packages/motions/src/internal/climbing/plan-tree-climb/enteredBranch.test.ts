import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";

import { enteredBranch } from "./enteredBranch";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

function on(subject: string, site: { affordance: string } | { point: string }): IAutoMovieMotionHumanContactWindow.ISupport {
  return { kind: "prop", subject, ...site };
}

function plants(left: IAutoMovieMotionHumanContactWindow.ISupport, right: IAutoMovieMotionHumanContactWindow.ISupport): IAutoMovieMotionHumanEntryState["supports"] {
  return [
    { part: "leftFoot", kind: "plant", support: left },
    { part: "rightFoot", kind: "plant", support: right },
  ];
}

function depart(body: IAutoMovieMotionHumanBody, supports: IAutoMovieMotionHumanEntryState["supports"]): ReturnType<typeof enteredBranch> {
  return enteredBranch(motionActionContext(body, {}, { supports }), "oak");
}

test("departs from the one branch both feet stand on, named by affordance or by point", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const branch: IAutoMovieMotionHumanContactWindow.ISupport = on("oak", { affordance: "branch0" });
  assert.deepEqual(requireMotionValue(depart(body, plants(branch, branch))), { site: "branch0", leftFoot: branch, rightFoot: branch });
  const point: IAutoMovieMotionHumanContactWindow.ISupport = on("oak", { point: "crotch" });
  assert.equal(requireMotionValue(depart(body, plants(point, point))).site, "crotch");
});

test("refuses feet that are not both on one branch of this tree", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const branch: IAutoMovieMotionHumanContactWindow.ISupport = on("oak", { affordance: "branch0" });
  const lone: IAutoMovieMotionHumanEntryState["supports"] = [{ part: "leftFoot", kind: "plant", support: branch }];
  for (const supports of [
    plants(branch, on("oak", { affordance: "branch1" })),
    plants(branch, { kind: "ground" }),
    plants(on("elm", { affordance: "branch0" }), on("elm", { affordance: "branch0" })),
    lone,
  ]) {
    const result: ReturnType<typeof enteredBranch> = depart(body, supports);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.path, "route.to");
    assert.equal(result.errors[0]!.value, "ground");
  }
});
