import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieMotionHumanProp, IAutoMovieMotionHumanStrikingHeld } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { readHeldRacket } from "./readHeldRacket";

describe("readHeldRacket", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const faceTurn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90);

  function affordance(
    id: string,
    y: number,
    rotation = identity,
  ): IAutoMovieAffordance {
    return {
      id,
      kind: "handle",
      frame: {
        translation: { x: 0, y, z: 0 },
        rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
    };
  }

  test("reads shaft length from grip to face and overrides axis and edge from sweetSpot and face directions", async (): Promise<void> => {
    const body = await humanFixtureBody("m-average");
    const racket: IAutoMovieMotionHumanProp = {
      subject: "racket",
      frame: { position: { x: 0, y: 1, z: 0 }, rotation: identity },
      points: {},
      affordances: [
        affordance("grip", 0, identity),
        affordance("face", 0.52, faceTurn),
        affordance("sweetSpot", 0.52, identity),
      ],
    };
    const context = motionActionContext(
      body,
      {},
      {
        props: [racket],
        holds: { right: "racket" },
        carried: { right: { position: { x: 0, y: 0, z: 0 }, rotation: identity } },
      },
    );

    const tool: IAutoMovieMotionHumanStrikingHeld.ITool = requireMotionValue(readHeldRacket(context, "right", "racket"));
    assert.equal(tool.prop, "racket");
    assert.equal(tool.side, "right");
    assert.ok(nclose(tool.length, 0.52, 1e-12));
    assert.ok(nclose(AutoMovieEngineVector3.length(tool.axis), 1, 1e-12));
    assert.ok(nclose(AutoMovieEngineVector3.length(tool.edge), 1, 1e-12));
    assert.ok(nclose(AutoMovieEngineVector3.dot(tool.axis, tool.edge), 0, 1e-12));
    assert.ok(vclose(tool.axis, { x: 0, y: 1, z: 0 }, 1e-12));
    assert.ok(vclose(tool.edge, { x: 0, y: 0, z: 1 }, 1e-12));
  });

  test("refuses when the named hand does not hold the racket at entry", async (): Promise<void> => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const refused: ReturnType<typeof readHeldRacket> = readHeldRacket(context, "right", "racket");
    assert.equal(readMotionFinding(refused).axis, "prop");
    assert.equal(refused.value, null);
  });
});
