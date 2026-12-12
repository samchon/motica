import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanPreparedProp } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { preparedMotion } from "../../test/motions/preparedMotion";

import { prepareSpan } from "./prepareSpan";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("prepareSpan", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const tilted = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })((0.4 * 180) / Math.PI);

  const baseTrack: IAutoMovieMotionHumanPreparedProp = {
    type: "prop",
    prop: "cart",
    start: 0.2,
    end: 1.2,
    position: {
      times: [0.2, 1.2],
      width: 3,
      degree: 1,
      coefficients: [0, 1.0, 0.3, 0, 0, 2.0],
    },
    rotation: {
      times: [0.2, 1.2],
      width: 4,
      degree: 0,
      coefficients: [0, 0, 0],
      origins: [tilted.x, tilted.y, tilted.z, tilted.w],
    },
  };

  test("evaluates local prop curves on the film clock, uprights tilted frames when upright is true, and refuses self-referential inputs", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const action = {
      name: "push",
      offset: 2.0,
      entryTime: 2.0,
      end: 3.5,
      context,
      motion: {
        ...preparedMotion.part({ tracks: [baseTrack] }),
        end: 1.5,
        interrupts: {},
      },
    };

    const span: NonNullable<ReturnType<typeof prepareSpan>["value"]> = requireMotionValue(prepareSpan(action, { ...baseTrack, upright: true }));
    assert.equal(span.start, 2.2);
    assert.equal(span.end, 3.2);
    // At film second 2.7 (local t = 0.7, halfway through [0.2, 1.2]): position = (0.5, 0.3, 1.0), upright removes pitch tilt!
    const sampled = span.frame(2.7);
    assert.ok(vclose(sampled.position, { x: 0.5, y: 0.3, z: 1.0 }, 1e-12));
    assert.ok(qclose(sampled.rotation, identity, 1e-12));

    // Self-dependent prop root input refuses.
    assert.equal(
      readMotionFinding(
        prepareSpan(
          {
            ...action,
            motion: {
              ...action.motion,
              inputs: [
                { name: "self-root", target: { type: "root", entity: "cart" } },
              ],
            },
          },
          { ...baseTrack, input: "self-root", source: 0 },
        ),
      ).axis,
      "props.cart.track",
    );
  });
});
