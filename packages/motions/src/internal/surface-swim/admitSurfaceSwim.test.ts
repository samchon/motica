import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBase } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitSurfaceSwim } from "./admitSurfaceSwim";
import { prepareBaseSwimPath } from "./prepareBaseSwimPath";

test("defaults to three surface cycles, or one falter", () => {
  assert.deepEqual(requireMotionValue(admitSurfaceSwim({ stroke: "frontCrawl", water: 0 })), {
    cycles: 3,
    water: 0,
  });
  assert.deepEqual(requireMotionValue(admitSurfaceSwim({ stroke: "falter", water: 1.25 })), {
    cycles: 1,
    water: 1.25,
  });
});

test("requires declared water before validating the stroke count", () => {
  const cases: readonly {
    props: IAutoMovieMotionHumanBase.IMeasureSwim;
    axis: "water" | "cycles";
    kind: "base" | "parameter";
  }[] = [
    { props: { stroke: "falter", cycles: 2 }, axis: "water", kind: "base" },
    {
      props: { stroke: "falter", water: 1, cycles: 2 },
      axis: "cycles",
      kind: "parameter",
    },
    {
      props: { stroke: "frontCrawl", water: 1, cycles: 1.5 },
      axis: "cycles",
      kind: "parameter",
    },
  ];
  for (const { props, axis, kind } of cases) {
    const finding: IAutoMovieMotionError = readMotionFinding(admitSurfaceSwim(props));
    assert.equal(finding.axis, axis);
    assert.equal(finding.kind, kind);
  }
});

test("refuses the same missing water plane before stationary count or path checks", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const request: IAutoMovieMotionHumanBase.IMeasureSwim = {
    stroke: "falter",
    cycles: 2,
  };

  for (const error of [
    readMotionFinding(admitSurfaceSwim(request)),
    readMotionFinding(prepareBaseSwimPath(context, { ...request, path: [] }, [])),
  ]) {
    assert.equal(error.kind, "base");
    assert.equal(error.axis, "water");
    assert.equal(error.value, undefined);
    assert.equal(error.reason, "the swim has no declared water surface");
    assert.equal(error.fix, "give the water's height in world metres");
  }
});
