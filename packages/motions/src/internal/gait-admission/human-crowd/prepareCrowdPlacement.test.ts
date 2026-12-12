import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEnsemble,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { half } from "./half";
import type { ICrowdPlacement } from "./ICrowdPlacement";
import { prepareCrowdPlacement } from "./prepareCrowdPlacement";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

function member(
  body: IAutoMovieMotionHumanBody,
  index: number,
  subject: string,
  x: number,
  z: number,
): IAutoMovieMotionHumanEnsemble.IMember {
  return {
    index,
    subject,
    role: null,
    body,
    pool: 0,
    place: { at: { x, y: 0, z }, yaw: 0 },
    slot: null,
    detail: "full",
    attributes: {},
    proficiency: { type: "level", level: "trained" },
    prop: (name: string): string => `${subject}.${name}`,
  };
}

describe("prepareCrowdPlacement", (): void => {
  test("computes the group centroid and minimal enclosing disc radius across non-overlapping members", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const m0: IAutoMovieMotionHumanEnsemble.IMember = member(body, 0, "alice", 0, 0);
    const m1: IAutoMovieMotionHumanEnsemble.IMember = member(body, 1, "bob", 2, 0);
    const r: number = half(m0);

    const placed: ICrowdPlacement = requireMotionValue(prepareCrowdPlacement([m0, m1], 1.2));
    assert.ok(vclose(placed.at, { x: 1, y: 0, z: 0 }, 1e-12));
    // Each member is 1 m from the centroid, plus shoulder disc radius r.
    assert.ok(nclose(placed.radius, 1 + r, 1e-12));
  });

  test("refuses members whose opening marks overlap beyond refinement tolerance", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const m0: IAutoMovieMotionHumanEnsemble.IMember = member(body, 0, "alice", 0, 0);
    const m1: IAutoMovieMotionHumanEnsemble.IMember = member(body, 1, "bob", 0.1, 0);
    const finding: IAutoMovieMotionError = readMotionFinding(prepareCrowdPlacement([m0, m1], 1.2));
    assert.deepEqual([finding.kind, finding.performer, finding.axis, finding.value], ["participant", "bob", "crowd", "alice"]);
    assert.equal(finding.location?.filmTime, 1.2);
    assert.deepEqual(finding.location?.point, { x: 0.1, y: 0, z: 0 });
  });
});
