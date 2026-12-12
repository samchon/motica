import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeHolster,
  AutoMovieArchetypeSword,
} from "@automovie/archetypes";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSheath,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionProp,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

describe("AutoMovieMotionHumanHandling.drawFromCarrier and putDownAperture", () => {
  /**
   * A standing performer draws a knife up out of a sheath standing at the
   * right hip and puts it back.
   *
   * Scenarios:
   *
   * 1. After `takeFromCarrier` with no lift, the draw publishes `drawn` after
   *    its start; at `drawn` the knife's frame lies on the sheath's entry
   *    socket and halfway through the draw on the line from the seat to the
   *    entry, each within the film's site tolerance.
   * 2. `putDownAperture` passes the knife through the entry at `aperture`
   *    before `placed`, seats it on the seat at `placed` and leaves it there
   *    once the hand is gone, each within the film's site tolerance.
   * 3. A draw whose hand does not hold the knife refuses `affordance` on
   *    `prop`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the drawn, aperture and placed cues, the end on the opening, the straight line, the seat and the refusal axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public pickup and draw play in a performance against a sheath staged by the public `AutoMovieMotionProp.sheathe`, and the knife's displayed frame is read by film second.
   * @evidence contracts/development/testing.md#independent-expectations The seat and entry are the staging's own sockets, and the bound is the engine's film site tolerance.
   */
  test("draws the knife out along the sheath's line, returns it and refuses an empty hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const holster = requireArchetypeFixture(
      AutoMovieArchetypeHolster.create({ kind: "sheath", blade: "knife" }),
    );
    const mouth: IAutoMovieVector3 = holster.affordance("mouth").frame.translation;
    // Upright at the right hip, the mouth a metre above the floor.
    const sheath = AutoMovieMotionHumanObject.prop("sheath", holster, {
      position: { x: -0.3, y: 1 - mouth.y, z: 0.25 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    const knife = AutoMovieMotionHumanObject.prop(
      "knife",
      requireArchetypeFixture(AutoMovieArchetypeSword.create({ kind: "knife" })),
      { at: { x: 0, y: 0, z: 0 }, yaw: 0 },
    );
    const sheathed: ReturnType<typeof AutoMovieMotionProp.sheathe> = AutoMovieMotionProp.sheathe(
      sheath,
      knife,
      { mouth: "mouth", tip: "point", handle: "grip", clearance: 0.085 },
    );
    assert.ok(sheathed.success);
    const staged: IAutoMovieMotionHumanSheath.IStaging = sheathed.value;
    const missing: ReturnType<typeof AutoMovieMotionProp.sheathe> = AutoMovieMotionProp.sheathe(sheath, knife, {
      mouth: "absent", tip: "point", handle: "grip", clearance: 0.085,
    });
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]?.domain, "motion");
    assert.equal(missing.errors[0]?.kind, "affordance");
    assert.equal(missing.errors[0]?.path, "mouth");
    assert.equal(missing.errors[0]?.value, "absent");
    const { seat, entry, slider, slide } = staged.sheath;
    const from = { prop: "sheath", aperture: entry, point: seat, slider, slide };
    const play = (gripped: boolean): AutoMovieMotionHumanPerformance => {
      const draw = { name: "draw", template: AutoMovieMotionHumanHandling.drawFromCarrier, params: { prop: "knife", from } };
      const back = {
        name: "return",
        template: AutoMovieMotionHumanHandling.putDownAperture,
        params: { prop: "knife", onto: { prop: "sheath", aperture: entry, point: seat } },
      };
      return new AutoMovieMotionHumanPerformance({
        seed: "draw",
        performers: [
          {
            subject: "a",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [staged.carrier, staged.blade],
        composition: (gripped
          ? AutoMovieMotionHumanChain.subject("a")
              .play({
                name: "grip",
                template: AutoMovieMotionHumanHandling.takeFromCarrier,
                params: { prop: "knife", handle: "grip", lift: 0 },
              })
              .play(draw)
              .play(back)
          : AutoMovieMotionHumanChain.subject("a").play(draw)
        ).node,
      });
    };

    // 1. The draw along the line.
    const take = play(true);
    const segment: IAutoMovieMotionHumanSegment = take.segments("a")[1]!;
    const drawn: number =
      segment.offset + segment.motion.events.find((e) => e.name === "drawn")!.time;
    assert.ok(drawn > segment.offset, `drawn at ${drawn} s after the draw's start at ${segment.offset} s`);
    const at = (t: number): IAutoMovieVector3 => take.prop("knife")(t).position;
    const seatAt: IAutoMovieVector3 = requireMotionValue(take.site("sheath", seat)(drawn)).position;
    const entryAt: IAutoMovieVector3 = requireMotionValue(take.site("sheath", entry)(drawn)).position;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(
      AutoMovieEngineVector3.distance(at(drawn), entryAt) < tolerance,
      `the knife ends ${AutoMovieEngineVector3.distance(at(drawn), entryAt)} m off the entry`,
    );
    const middle: IAutoMovieVector3 = at((segment.offset + drawn) / 2);
    const line: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(entryAt, seatAt),
    );
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(middle, seatAt);
    const off: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        offset,
        AutoMovieEngineVector3.scale(line, AutoMovieEngineVector3.dot(offset, line)),
      ),
    );
    assert.ok(off < tolerance, `the knife strays ${off} m off the sheath's line halfway`);

    // 2. The return through the opening.
    const returning: IAutoMovieMotionHumanSegment = take.segments("a")[2]!;
    const when = (name: string): number =>
      returning.offset + returning.motion.events.find((e) => e.name === name)!.time;
    const passed: number = when("aperture");
    const placed: number = when("placed");
    assert.ok(passed < placed, `the opening at ${passed} s before the seat at ${placed} s`);
    const through: number = AutoMovieEngineVector3.distance(
      at(passed),
      requireMotionValue(take.site("sheath", entry)(passed)).position,
    );
    assert.ok(through < tolerance, `the knife passes ${through} m off the opening`);
    const home: number = AutoMovieEngineVector3.distance(
      at(placed),
      requireMotionValue(take.site("sheath", seat)(placed)).position,
    );
    assert.ok(home < tolerance, `the knife seats ${home} m off the seat`);
    assert.ok(
      AutoMovieEngineVector3.distance(at(take.end), requireMotionValue(take.site("sheath", seat)(take.end)).position) < tolerance,
      "the knife stays seated after the hand leaves",
    );

    // 3. An empty hand.
    const empty = play(false).errors[0];
    assert.equal(empty?.kind, "affordance");
    assert.equal(empty?.axis, "prop");
  });
});
