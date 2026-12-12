import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShapeSphere,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { testAffordance } from "../../test/motions/testAffordance";
import { chestPassSphere } from "./chestPassSphere";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("chestPassSphere", () => {
  test("admits a drag-free sphere with a centred grip affordance and refuses dragged or non-ball props", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const sphere: IAutoMoviePhysicalShapeSphere = {
      id: "ball",
      kind: "sphere",
      material: "rubber",
      radius: 0.12,
      transform: { position: { x: 0, y: 0.12, z: 0 }, rotation: ID },
    };
    const goodBall: IAutoMovieMotionHumanProp = {
      subject: "basketball",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: ID },
      points: {},
      affordances: [
        testAffordance("grip", "handle", { x: 0, y: 0.12, z: 0 }, ID, {
          aperture: 0.24,
        }),
      ],
      shapes: [sphere],
    };
    const draggedBall: IAutoMovieMotionHumanProp = {
      ...goodBall,
      subject: "balloon",
      body: {
        mass: 0.05,
        centerOfMass: null,
        drag: { coefficient: 0.5, area: 0.045 },
      },
    };
    const context = motionActionContext(
      body,
      {},
      {
        props: [goodBall, draggedBall],
        holds: { right: "basketball" },
      },
    );

    assert.equal(requireMotionValue(chestPassSphere(context, "basketball")), sphere);
    const refused: ReturnType<typeof chestPassSphere> = chestPassSphere(context, "balloon");
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refused);
    assert.deepEqual([finding.kind, finding.axis, finding.value, refused.value], ["affordance", "prop", "balloon", null]);
  });
});
