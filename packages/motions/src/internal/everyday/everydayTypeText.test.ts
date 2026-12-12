import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanTypeText,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import { everydayTypeText } from "./everydayTypeText";

describe("everydayTypeText", () => {
  test("presses each key after the 0.3 s lead, moves only the later key by a pause and refuses a trailing pause", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanTypeText.IParams = { keyboard: "keyboard", text: "fj" };
    const keyboard: IAutoMovieMotionHumanProp = {
      subject: "keyboard",
      frame: {
        position: {
          x: 0,
          y: body.measure.shoulderHeight - body.measure.upperArm - 0.005,
          z:
            body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.z +
            body.measure.forearm +
            0.5 * body.measure.hand,
        },
        rotation: { x: 0, y: 1, z: 0, w: 0 },
      },
      points: {},
      affordances: [
        { id: "homeRow", kind: "surface", frame: AutoMovieEngineTransform.identity(), extent: null },
        { id: "keys", kind: "surface", frame: AutoMovieEngineTransform.identity(), extent: null, width: 0.25 },
      ],
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTypeText.IParams> =
      motionActionContext(body, params, { props: [keyboard] });
    const straight: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayTypeText(context));
    const paused: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayTypeText({
      ...context,
      params: { ...params, pauseAfter: { key: 1, duration: 0.25 } },
    }));
    for (const plan of [straight, paused]) {
      assert.deepEqual(
        plan.events.map(({ name }: IAutoMovieMotionEvent): string => name),
        ["press1", "press2"],
      );
      assert.ok(nclose(plan.events[0]!.time, 0.3));
      assert.ok(plan.events[0]!.time < plan.events[1]!.time && plan.events[1]!.time < plan.end);
      assert.deepEqual(
        plan.contacts.map(({ part, kind }): [string, string] => [part, kind]),
        [
          ["leftFoot", "plant"],
          ["rightFoot", "plant"],
        ],
      );
      assert.ok(plan.contacts.every(({ start, end }): boolean => nclose(start, 0) && nclose(end, 1)));
    }
    assert.ok(nclose(paused.events[0]!.time, straight.events[0]!.time));
    assert.ok(nclose(paused.events[1]!.time - straight.events[1]!.time, 0.25));
    assert.ok(nclose(paused.end - straight.end, 0.25));
    const refused: ReturnType<typeof everydayTypeText> = everydayTypeText({
      ...context,
      params: { ...params, pauseAfter: { key: 2, duration: 0.25 } },
    });
    assert.ok(!refused.success);
    const refusal: IAutoMovieMotionError | undefined = refused.errors[0];
    assert.deepEqual([refusal?.kind, refusal?.axis], ["parameter", "pauseAfter.key"]);
  });

  describe("variation", () => {
    async function typed(seed: string, p: number): Promise<number[]> {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
      const keyboard: IAutoMovieMotionHumanProp = {
        subject: "keyboard",
        frame: {
          position: {
            x: 0,
            y: body.measure.shoulderHeight - body.measure.upperArm - 0.005,
            z:
              body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.z +
              body.measure.forearm +
              0.5 * body.measure.hand,
          },
          rotation: { x: 0, y: 1, z: 0, w: 0 },
        },
        points: {},
        affordances: [
          { id: "homeRow", kind: "surface", frame: AutoMovieEngineTransform.identity(), extent: null },
          { id: "keys", kind: "surface", frame: AutoMovieEngineTransform.identity(), extent: null, width: 0.25 },
        ],
      };
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayTypeText({
        ...motionActionContext<IAutoMovieMotionHumanTypeText.IParams>(
          body,
          { keyboard: "keyboard", text: "fjfjfjfjfjfj" },
          { props: [keyboard], seed },
        ),
        skill: motionActionContext.skill(p, seed),
      }));
      const times: number[] = plan.events.map(({ time }: IAutoMovieMotionEvent): number => time);
      return times.slice(1).map((t: number, i: number): number => t - times[i]!);
    }

    function cv(xs: readonly number[]): number {
      const mean: number = xs.reduce((a: number, b: number): number => a + b, 0) / xs.length;
      const variance: number =
        xs.reduce((sum: number, x: number): number => sum + (x - mean) ** 2, 0) / (xs.length - 1);
      return Math.sqrt(variance) / mean;
    }

    test("replays the same keystrokes for the same seed and skill", async () => {
      assert.deepEqual(await typed("take", 2 / 3), await typed("take", 2 / 3));
    });

    test("times the keystrokes differently under another take seed", async () => {
      const a: number[] = await typed("take-a", 2 / 3);
      const b: number[] = await typed("take-b", 2 / 3);
      assert.ok(a.some((x: number, i: number): boolean => x !== b[i]), `${a} vs ${b}`);
    });

    test("types slower and less evenly as a novice than as an elite", async () => {
      // Feit, Weir and Oulasvirta 2016: 34 to 79 words a minute; keystroke
      // intervals vary less for the faster typists.
      const novice: number[] = await typed("spread", 0);
      const elite: number[] = await typed("spread", 1);
      const sum = (xs: number[]): number => xs.reduce((a: number, b: number): number => a + b, 0);
      assert.ok(sum(novice) > sum(elite), `novice ${sum(novice)} s, elite ${sum(elite)} s`);
      assert.ok(cv(novice) > cv(elite), `novice ${cv(novice)}, elite ${cv(elite)}`);
    });
  });
});
