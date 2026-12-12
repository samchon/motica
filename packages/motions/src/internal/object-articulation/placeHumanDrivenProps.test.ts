import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedProp,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import { HumanPerformanceState } from "../performance-state/HumanPerformanceState";
import { placeHumanDrivenProps } from "./placeHumanDrivenProps";

describe("placeHumanDrivenProps", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  const propTrack: IAutoMovieMotionHumanPreparedProp = {
    type: "prop",
    prop: "cart",
    start: 0,
    end: 1.0,
    position: {
      times: [0, 1.0],
      width: 3,
      degree: 1,
      coefficients: [0, 2.0, 0, 0, 0, 0],
    },
    rotation: {
      times: [0, 1.0],
      width: 4,
      degree: 0,
      coefficients: [0, 0, 0],
      origins: [0, 0, 0, 1],
    },
  };

  test("registers prop spans on movable rigid props, clears removed previous tracks, and refuses fixed or weighted prop tracks", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const cart: IAutoMovieMotionHumanProp = {
      subject: "cart",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
    };
    const self = new HumanPerformanceState({
      seed: "unit",
      performers: [],
      props: [cart],
      composition: { type: "parallel", parts: [] },
    });
    const driven = self.props[0]!.driven!;

    const action = {
      name: "push",
      offset: 0,
      entryTime: 0,
      end: 1.0,
      context,
      motion: {
        ...preparedMotion.part({ tracks: [propTrack] }),
        end: 1.0,
        interrupts: {},
      },
    };

    assert.equal(placeHumanDrivenProps(self, action).success, true);
    assert.ok(vclose(driven.at(0.5)!.frame(0.5).position, { x: 1.0, y: 0, z: 0 }, 1e-12));

    // Re-placing with no prop tracks clears the previously registered span.
    action.motion = { ...action.motion, tracks: [] };
    assert.equal(placeHumanDrivenProps(self, action, [propTrack]).success, true);
    assert.equal(driven.at(0.5), undefined);
    action.motion = { ...action.motion, tracks: [propTrack] };

    // Weighted prop tracks are refused.
    assert.equal(
      readMotionFinding(
        placeHumanDrivenProps(self, {
          ...action,
          motion: {
            ...action.motion,
            tracks: [
              propTrack,
              {
                ...propTrack,
                weight: { times: [0, 1], width: 1, degree: 0, coefficients: [0.5] },
              },
            ],
          },
        }),
      ).axis,
      "props.cart.track",
    );
    assert.equal(driven.at(0.5), undefined, "a later refusal leaves the first track unpublished");

    // Independent ownership failures must name every blocked track before publication.
    const blocked: ReturnType<typeof placeHumanDrivenProps> = placeHumanDrivenProps(self, {
      ...action,
      motion: {
        ...action.motion,
        tracks: [
          propTrack,
          { ...propTrack, prop: "absent", start: 0.25 },
          { ...propTrack, start: 0.5, weight: { times: [0, 1], width: 1, degree: 0, coefficients: [0.5] } },
        ],
      },
    });
    assert.ok(!blocked.success);
    assert.equal(blocked.value, null);
    assert.equal(blocked.errors.length, 2);
    assert.equal(blocked.errors[0]?.axis, "props.absent.track");
    assert.equal(blocked.errors[0]?.location?.filmTime, 0.25);
    assert.equal(blocked.errors[1]?.axis, "props.cart.track");
    assert.equal(blocked.errors[1]?.location?.filmTime, 0.5);
    assert.equal(driven.at(0.5), undefined);

    // Fixed props are refused.
    const fixedSelf = new HumanPerformanceState({
      seed: "unit",
      performers: [],
      props: [{ ...cart, fixed: true }],
      composition: { type: "parallel", parts: [] },
    });
    const fixed: IAutoMovieMotionError = readMotionFinding(placeHumanDrivenProps(fixedSelf, action));
    assert.equal(fixed.axis, "props.cart.track");
    assert.equal(fixed.location?.filmTime, action.entryTime);
  });
});
