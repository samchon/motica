import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeClub,
  AutoMovieArchetypeSword,
} from "@automovie/archetypes";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFencing,
  AutoMovieMotionHumanMelee,
  AutoMovieMotionHumanObject,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/** A point at shoulder height 1.2 m ahead, within a step's reach. */
const SHOULDER: IAutoMovieMotionTarget = {
  kind: "point",
  frame: "world",
  at: { x: 0, y: 1.4, z: 1.2 },
};

/** A standing performer at the origin facing +Z, the prop in the right hand. */
async function wielder<P extends object>(
  prop: IAutoMovieMotionHumanProp,
  params: P,
): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  return motionActionContext(body, params, {
    props: [prop],
    holds: { right: prop.subject },
    carried: {
      right: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    },
  });
}

/** A held prop at the right hip, free to move. */
function held(
  subject: string,
  archetype: Parameters<typeof AutoMovieMotionHumanObject.prop>[1],
): IAutoMovieMotionHumanProp {
  return AutoMovieMotionHumanObject.prop(subject, archetype, {
    at: { x: -0.25, y: 0.9, z: 0.2 },
    yaw: 0,
    fixed: false,
  });
}

/**
 * A plan's projection the row must share with its base command: the end, the
 * decisive instant and every event's name and second.
 */
function shape(prepare: () => ReturnType<typeof AutoMovieMotionHumanFencing.cut>): Pick<
  IAutoMovieMotionHumanPrepared, "end" | "decisive" | "events"
> {
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare());
  return {
    end: plan.end,
    decisive: plan.decisive,
    events: plan.events.map(({ name, time }) => ({ name, time })),
  };
}

/**
 * Pin the melee rows through their public entries.
 *
 * Scenarios:
 *
 * 1. A bat's level swing and overhead strike are the staged cut from the
 *    forehand and from above with the club's `strike` place as tip and edge.
 * 2. An authored edge on a club row is kept.
 * 3. A knife's slash and backslash are the staged cut from the forehand and
 *    the backhand, its stab the staged thrust, and its overhand stab the
 *    staged cut from above with the knife's point meeting the target.
 * 4. An overhand stab is refused on its blade when the hand records another
 *    grip than the knife's `reverseGrip`.
 * 5. A bare-hand swing mimes the same cut as the bare-hand base command.
 *
 * Each admitted melee row produces a plan, including the bare-hand swing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row and the parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each row is prepared through its public entry and compared with the public Fencing command it fixes.
 * @evidence contracts/development/testing.md#independent-expectations The expected plan is the base command's own for the row's documented parameters, not a recorded number.
 */
describe("AutoMovieMotionHumanMelee", () => {
  test("the club rows are the staged cut on their line with the club's strike place", async () => {
    const bat = held("bat", requireArchetypeFixture(AutoMovieArchetypeClub.create({ kind: "bat" })));
    const swing = await wielder(bat, { blade: "bat", target: SHOULDER });
    assert.deepStrictEqual(
      shape(() => AutoMovieMotionHumanMelee.clubSwing(swing)),
      shape(() =>
        AutoMovieMotionHumanFencing.cut({
          ...swing,
          params: { ...swing.params, from: "forehand", tip: "strike", edge: "strike" },
        }),
      ),
    );
    assert.deepStrictEqual(
      shape(() => AutoMovieMotionHumanMelee.clubStrike(swing)),
      shape(() =>
        AutoMovieMotionHumanFencing.cut({
          ...swing,
          params: { ...swing.params, from: "above", tip: "strike", edge: "strike" },
        }),
      ),
    );
    const edged = await wielder(bat, { blade: "bat", target: SHOULDER, edge: "grip" });
    assert.deepStrictEqual(
      shape(() => AutoMovieMotionHumanMelee.clubSwing(edged)),
      shape(() =>
        AutoMovieMotionHumanFencing.cut({
          ...edged,
          params: { ...edged.params, from: "forehand", tip: "strike" },
        }),
      ),
    );
  });

  test("the knife rows are the staged cut on their line and the staged thrust", async () => {
    const knife = held("knife", requireArchetypeFixture(AutoMovieArchetypeSword.create({ kind: "knife" })));
    const context = await wielder(knife, { blade: "knife", target: SHOULDER });
    for (const [row, from] of [
      [AutoMovieMotionHumanMelee.knifeSlash, "forehand"],
      [AutoMovieMotionHumanMelee.knifeBackslash, "backhand"],
    ] as const)
      assert.deepStrictEqual(
        shape(() => row(context)),
        shape(() =>
          AutoMovieMotionHumanFencing.cut({
            ...context,
            params: { ...context.params, from },
          }),
        ),
        from,
      );
    assert.deepStrictEqual(
      shape(() => AutoMovieMotionHumanMelee.knifeStab(context)),
      shape(() => AutoMovieMotionHumanFencing.thrust(context)),
    );

    const overhand = shape(() => AutoMovieMotionHumanMelee.stabOverhand(context));
    assert.deepStrictEqual(
      overhand,
      shape(() =>
        AutoMovieMotionHumanFencing.cut({
          ...context,
          params: { ...context.params, from: "above", edge: "point" },
        }),
      ),
      "above",
    );
    const declined = AutoMovieMotionHumanMelee.stabOverhand({
      ...context,
      entry: { ...context.entry, holdSites: { right: { site: "grip" } } },
    });
    assert.equal(declined.value, null);
    const refusal = readMotionFinding(declined);
    assert.equal(refusal.path, "blade", "a knife held by its grip is refused on the blade");
    assert.equal(refusal.value, "grip");
  });

  test("a bare-hand swing mimes the same cut", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { target: SHOULDER });
    const mime = shape(() => AutoMovieMotionHumanMelee.clubSwing(context));
    assert.deepStrictEqual(
      mime,
      shape(() =>
        AutoMovieMotionHumanFencing.cut({
          ...context,
          params: { ...context.params, from: "forehand", tip: "strike", edge: "strike" },
        }),
      ),
    );
  });
});
