import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanBalanceAppliedForce } from "./IHumanBalanceAppliedForce";
import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanBalanceForces } from "./prepareHumanBalanceForces";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("prepareHumanBalanceForces", () => {
  test("resolves direct forces and splits body-weight loads evenly across application points", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});

    const direct: IHumanBalanceAppliedForce[] = requireMotionValue(requireMotionValue(prepareHumanBalanceForces(
      context,
      {
        type: "force",
        newtons: { x: 0, y: 0, z: 80 },
        at: { type: "world", transform: { position: { x: 0, y: 1.2, z: 0.3 }, rotation: ID } },
      },
    ))(0, context.entry.posture));
    assert.equal(direct.length, 1);
    assert.ok(vclose(direct[0]!.force, { x: 0, y: 0, z: 80 }, 1e-12));
    assert.ok(vclose(direct[0]!.at, { x: 0, y: 1.2, z: 0.3 }, 1e-12));

    const weighted: IHumanBalanceAppliedForce[] = requireMotionValue(requireMotionValue(prepareHumanBalanceForces(
      context,
      {
        type: "weight",
        share: 0.5,
        at: [
          { type: "world", transform: { position: { x: 0.2, y: 1.0, z: 0 }, rotation: ID } },
          { type: "world", transform: { position: { x: -0.2, y: 1.0, z: 0 }, rotation: ID } },
        ],
      },
    ))(0, context.entry.posture));
    assert.equal(weighted.length, 2);
    const expectedEach: number =
      (0.5 * body.massModel.mass * AutoMovieEngineGravity.STANDARD) / 2;
    assert.ok(nclose(weighted[0]!.force.y, -expectedEach, 1e-9));
    assert.ok(nclose(weighted[1]!.force.y, -expectedEach, 1e-9));
  });
});
