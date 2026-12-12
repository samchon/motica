import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import type { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { everydaySwipeTouchscreen } from "./everydaySwipeTouchscreen";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("everydaySwipeTouchscreen", () => {
  test("touches on the authored clock, cuts after withdrawal and refuses a missing approach", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const yaw: number = Math.PI / 12;
    const pitch: number = -75 * Math.PI / 360;
    const tablet: IAutoMovieMotionHumanProp = {
      subject: "tablet",
      fixed: true,
      frame: {
        position: { x: -0.15, y: 0.75 * body.measure.stature, z: 0.35 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: [
        {
          id: "glass",
          kind: "surface",
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.multiply(
              { x: 0, y: Math.sin(yaw), z: 0, w: Math.cos(yaw) },
              { x: Math.sin(pitch), y: 0, z: 0, w: Math.cos(pitch) },
            ),
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
          width: 0.18,
          depth: 0.12,
        },
      ],
    };
    const params: AutoMovieMotionHumanEveryday.ISwipeTouchscreen = {
      prop: tablet.subject,
      screen: "glass",
      from: 0.04 / 0.18,
      to: -0.04 / 0.18,
      approach: 0.2,
      duration: 0.4,
      withdraw: 0.3,
    };
    const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanEveryday.ISwipeTouchscreen> = motionActionContext(body, params, {
      props: [tablet],
      tempo: 1.5,
    });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(everydaySwipeTouchscreen(context));
    assert.equal(plan.decisive, "touchOut");
    assert.deepEqual(
      plan.events.map(({ name }) => name),
      ["touchIn", "touchOut", "withdrawn"],
    );
    assert.ok(nclose(plan.events[0]!.time, 0.2));
    assert.ok(nclose(plan.events[1]!.time, 0.6));
    assert.ok(nclose(plan.events[2]!.time, 0.9) && nclose(plan.end, 0.9));
    assert.equal(plan.interrupts.any?.[0]?.window.start, "withdrawn");

    const hands: readonly IAutoMovieMotionHumanPreparedContact[] = plan.contacts.filter(({ part }) => part === "rightHand");
    assert.equal(hands.length, 1);
    const [contact]: readonly IAutoMovieMotionHumanPreparedContact[] = hands;
    assert.equal(contact?.kind, "bear");
    assert.equal(contact.region, "indexPadRight");
    assert.equal(contact.load, 0);
    assert.deepEqual(contact.support, { kind: "prop", subject: tablet.subject });
    assert.ok(nclose(contact.start * plan.end, 0.2));
    assert.ok(nclose(contact.end * plan.end, 0.6));
    assert.equal(plan.contacts.filter(({ kind, start, end }) =>
      kind === "plant" && start === 0 && end === 1).length, 2);

    const declined: ReturnType<typeof everydaySwipeTouchscreen> = everydaySwipeTouchscreen({
      ...context, params: { ...params, approach: 0 },
    });
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
    assert.deepEqual([refusal.kind, refusal.axis], ["parameter", "travel"]);
    assert.equal(declined.value?.contacts.some(({ part }): boolean => part === "rightHand") ?? false, false);
  });
});
