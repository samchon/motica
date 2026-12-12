import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeDrinkware } from "@automovie/archetypes";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedHold,
  IAutoMovieMotionMeeting,
} from "@automovie/interface";

import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { AutoMovieMotionHumanObject, AutoMovieMotionHumanTouch } from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

describe("toast with a held glass", () => {
  /**
   * A toast brings the glass its hand holds and keeps it.
   *
   * The performance lets a hand that holds a prop move only through a grip
   * window on that prop, which takes the hand over from its hold; any other
   * use of the hand is refused ("fistBump needs the right hand, which holds
   * g2"). The gallery's wine toast was refused this way while every unit case
   * toasted without a held glass.
   *
   * One prepared high five with `prop`: `a` holds the wine glass `g1` in the
   * right hand, and the shared meeting puts the contact at chest height 0.3 m
   * ahead. No whole take.
   *
   * Scenarios:
   *
   * 1. The toast declares one right-hand grip window on `g1` over the whole
   *    act, carrying it.
   * 2. It leaves `g1` held in the right hand.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the custody rule, the scene it refused and the setup.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares the public `Touch.highFive` on a context whose right hand carries a stock wine glass.
   * @evidence contracts/development/testing.md#independent-expectations The windows and holds expected are exactly those the performance's custody rule accepts for a hand that moves its held prop.
   */
  test("brings the held glass in a grip window and keeps it", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const glass = AutoMovieMotionHumanObject.prop(
      "g1",
      requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ kind: "wineGlass" }, 1)),
      { at: { x: 0, y: 0, z: 0 }, yaw: 0 },
    );
    const meeting = (kind: { name: string }): IAutoMovieMotionMeeting => ({
      kind: kind.name,
      frame: { origin: { x: 0, y: 0, z: 0.3 }, yaw: 0 },
      contacts: { initiator: { x: 0, y: 1.3, z: -0.03 }, responder: { x: 0, y: 1.3, z: 0.03 } },
      instants: { ready: 1, stroke: 1, relax: 1.1 },
      roles: [
        { name: "initiator", subject: "a" },
        { name: "responder", subject: "b" },
      ],
      solid: true,
    });
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTouch.highFive(
      motionActionContext(body, { partner: "b", prop: "g1" }, {
        props: [glass],
        holds: { right: "g1" },
        carried: { right: { position: { x: 0, y: -0.02, z: 0.04 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
        meeting: (kind) => ({ success: true, value: meeting(kind) }),
      }),
    ));

    // 1. One carrying grip window on the glass over the whole act.
    const grips: IAutoMovieMotionHumanPreparedContact[] = motion.contacts.filter(
      (contact: IAutoMovieMotionHumanPreparedContact): boolean =>
        contact.part === "rightHand" &&
        contact.kind === "grip" &&
        contact.support.kind === "prop" &&
        contact.support.subject === "g1",
    );
    assert.equal(grips.length, 1, "one grip window on g1");
    assert.deepEqual([grips[0]!.start, grips[0]!.end], [0, 1]);
    assert.ok(grips[0]!.support.kind === "prop" && grips[0]!.support.carries !== false, "the grip carries g1");

    // 2. The glass stays in the right hand.
    assert.ok(
      motion.holds.some((hold: IAutoMovieMotionHumanPreparedHold): boolean => hold.prop === "g1" && hold.side === "right"),
      "g1 stays held in the right hand",
    );
  });
});
