import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanStand,
  IAutoMovieRandom,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanObject } from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareStand } from "./prepareStand";

/** The film second the support starts moving and its speed, m/s. */
const OFFSET: number = 7;
const RATE: number = 0.4;

function near(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= tolerance;
}

describe("prepareStand", () => {
  async function setup() {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seen: number[] = [];
    const platform = AutoMovieMotionHumanObject.prop(
      "platform",
      {},
      { at: { x: 0, y: 0, z: 0 }, yaw: 0 },
      (t: number) => {
        seen.push(t);
        return { at: { x: RATE * (t - OFFSET), y: 0, z: 0 }, yaw: 0 };
      },
    );
    const context = motionActionContext<IAutoMovieMotionHumanStand.IParams>(
      body,
      { on: { prop: platform.subject }, sway: 0 },
      { props: [platform], offset: OFFSET },
    );
    const streams: string[] = [];
    const random: IAutoMovieMotionHumanActionContext["random"] = (
      channel: string,
    ): IAutoMovieRandom => {
      streams.push(channel);
      return context.random(channel);
    };
    return { seen, context, streams, random };
  }

  test("binds no sway stream and reuses the support frame at the opening", async () => {
    const { seen, context, streams, random } = await setup();
    seen.length = 0;
    const root = requireMotionValue(prepareStand({ ...context, random })(1)).preparePosture!(["root"]);
    assert.ok(near(root(0).root, context.entry.posture.root, 0));
    assert.ok(near(root(0).root, context.entry.posture.root, 0));
    assert.equal(streams.length, 0);
    assert.deepEqual(seen, [OFFSET]);
  });

  test("moves the settled root by the support's translation, on both readers", async () => {
    const { context, random } = await setup();
    const plan = requireMotionValue(prepareStand({ ...context, random })(1));
    const root = plan.preparePosture!(["root"]);
    const final: IAutoMovieVector3 = root(1).root;
    const earlier: IAutoMovieVector3 = root(0.75).root;
    // A quarter second at 0.4 m/s, from film second 7.75 to 8.
    assert.ok(Math.abs(final.x - earlier.x - RATE * 0.25) <= 1e-9);
    assert.ok(near(plan.posture(0.75).root, earlier, 1e-9));
    assert.ok(near(plan.posture(1).root, final, 1e-9));
  });

  test("binds one pair of sway streams for every duration it prepares", async () => {
    const { context, streams, random } = await setup();
    const bind = prepareStand({ ...context, params: { sway: 0.01 }, random });
    const short = requireMotionValue(bind(0.8)).preparePosture!(["root"]);
    const long = requireMotionValue(bind(1.2)).preparePosture!(["root"]);
    const first: IAutoMovieVector3 = short(0.3).root;
    const second: IAutoMovieVector3 = long(0.7).root;
    assert.deepEqual(streams, ["swayX", "swayZ"]);
    assert.ok(near(short(0.3).root, first, 1e-9));
    assert.ok(near(long(0.7).root, second, 1e-9));
  });
});
