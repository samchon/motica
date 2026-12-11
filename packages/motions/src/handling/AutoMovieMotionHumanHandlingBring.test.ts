import assert from "node:assert/strict";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanHandling,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { HeldToolPlan } from "../internal/test/motions/handling/HeldToolPlan";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";

describe("AutoMovieMotionHumanHandling.bring", () => {
  const { IDENTITY, ZERO, heldEntry, prepareToolPoint } = HeldToolPlan;

  /**
   * Bring a held pen's nib to its ready point above the paper and hold it.
   *
   * Scenarios:
   *
   * 1. A pen held in the right hand, its nib 12 mm above a page, is brought
   *    to a point 5 cm across and 2 cm above the page's origin. The nib is
   *    at its entry point at the start and on the page point at `brought`,
   *    and stays there through the 0.3 s hold to the end. The hand keeps the
   *    pen from start to end, and the bring is decisive at `brought`.
   * 2. The same bring to a point 10 cm across arrives later: the aimed
   *    movement's time grows with its distance (Fitts's law).
   * 3. No named hand, a negative width and a negative hold each refuse on
   *    their own axis.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the nib's entry, its arrival and hold, the kept grip, the distance-timed arrival and the refusals.
   * @evidence contracts/development/testing.md#behavioral-verification The public template is prepared and the displayed nib is read by action second.
   * @evidence contracts/development/testing.md#independent-expectations The page points are literal offsets of the page frame, and Fitts's law only orders the two arrivals.
   */
  test("brings the held nib to its page point and holds it", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { posture, wrist } = heldEntry(body);
    const tip: IAutoMovieVector3 = { x: 0.025, y: -0.01, z: 0.01 };
    const pen: IAutoMovieMotionHumanProp = {
      subject: "pen",
      frame: { position: wrist.position, rotation: IDENTITY },
      points: { nib: { point: tip, normal: { x: 0, y: 1, z: 0 } } },
    };
    const nib: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(pen.frame)(tip);
    const paper: IAutoMovieMotionHumanProp = {
      subject: "paper",
      frame: { position: { ...nib, y: nib.y - 0.012 }, rotation: IDENTITY },
      points: {},
      affordances: [testAffordance("page", "surface", ZERO)],
    };
    const page = { type: "site", entity: paper.subject, site: "page" } as const;
    const params = (x: number, hold: number = 0.3): AutoMovieMotionHumanHandling.IBring => ({
      hands: {
        right: {
          prop: pen.subject,
          site: "nib",
          target: {
            type: "offset",
            of: page,
            transform: { position: { x, y: 0.02, z: 0 }, rotation: IDENTITY },
          },
        },
      },
      hold,
    });
    function entered(
      bring: AutoMovieMotionHumanHandling.IBring,
    ): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHandling.IBring> {
      return motionActionContext(body, bring, {
        posture,
        props: [pen, paper],
        holds: { right: pen.subject },
      });
    }
    const brought = (motion: IAutoMovieMotionHumanPrepared): number =>
      motion.events.find((event) => event.name === "brought")!.time;

    const context: ReturnType<typeof entered> = entered(params(0.05));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.bring(context));
    const at: number = brought(motion);
    assert.equal(motion.decisive, "brought");
    assert.ok(at > 0 && nclose(motion.end - at, 0.3, 1e-9), `brought at ${at} s of ${motion.end} s`);
    const nibAt: ReturnType<typeof prepareToolPoint> = prepareToolPoint(context, motion, wrist, nib);
    const pagePoint = AutoMovieEngineRigidTransform.preparePoint(paper.frame);
    assert.ok(vclose(nibAt(0), nib, AutoMovieEngineFilmTolerance.REFINEMENT), "the nib starts where the entry holds it");
    for (const t of [at, motion.end])
      assert.ok(
        vclose(nibAt(t), pagePoint({ x: 0.05, y: 0.02, z: 0 }), AutoMovieEngineFilmTolerance.REFINEMENT),
        `the nib is on its page point at ${t} s: ${JSON.stringify(nibAt(t))}`,
      );
    assert.deepEqual(motion.holds.map(({ prop, side }: IAutoMovieMotionHumanPrepared["holds"][number]): readonly string[] => [prop, side]), [[pen.subject, "right"]]);
    assert.ok(
      motion.contacts.some(
        (contact: IAutoMovieMotionHumanPrepared["contacts"][number]): boolean =>
          contact.part === "rightHand" &&
          contact.kind === "grip" &&
          contact.support.kind === "prop" &&
          contact.support.subject === pen.subject &&
          nclose(contact.start, 0, 1e-9) &&
          nclose(contact.end, 1, 1e-9),
      ),
      "the hand keeps the pen from start to end",
    );

    const far: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanHandling.bring(entered(params(0.1))));
    assert.ok(brought(far) > at, "a longer bring arrives later");

    for (const [bring, axis] of [
      [{ hands: {} }, "hands"],
      [{ ...params(0.05), width: -0.01 }, "width"],
      [params(0.05, -1), "hold"],
    ] as const) {
      const result: ReturnType<typeof AutoMovieMotionHumanHandling.bring> =
        AutoMovieMotionHumanHandling.bring(entered(bring));
      assert.equal(readMotionFinding(result).axis, axis);
      assert.equal(result.value, null);
    }
  });
});
