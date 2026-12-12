import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeLadder,
  AutoMovieArchetypeTree,
} from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  AutoMovieMotionHumanLadderTreeClimb,
  AutoMovieMotionHumanObject,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("climbing ladder tree courses plan", () => {
  /**
   * Pass the ladder and tree routes to Base on their fixed authored clocks.
   *
   * Scenarios:
   * 1. The rail route ends hanging from the selected rails.
   * 2. The tree route keeps two branch plants through the last second.
   * 3. A zero rung count preserves the Base route refusal.
   */
  test("Pass the ladder and tree routes to Base on their fixed authored clocks", async () => {
    const body = await humanFixtureBody("m-average");
    const ladder = AutoMovieMotionHumanObject.prop(
      "ladder",
      requireArchetypeFixture(AutoMovieArchetypeLadder.create({
        kind: "fixed",
        rungs: 5,
        spacing: 0.3,
        width: 0.41,
        rungDiameter: 0.03,
      })),
      { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
    );
    const rail: AutoMovieMotionHumanLadderTreeClimb.ILadderClimb = {
      ladder: ladder.subject,
      rungs: 1,
      grips: "rails",
      seconds: 8,
    };
    const entered = motionActionContext(body, rail, {
      props: [ladder],
      tempo: 1.5,
    });
    const climbing: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLadderTreeClimb.climbLadder(entered));
    assert.equal(climbing.end, rail.seconds);
    assert.equal(climbing.ends?.kind, "hanging");
    const grips = climbing.contacts.filter(
      ({ end, kind }) => end === 1 && kind === "grip",
    );
    assert.deepEqual(
      grips
        .map(({ part }) => part)
        .sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0)),
      ["leftHand", "rightHand"],
    );
    assert.ok(grips.every(({ support }) => support.kind === "prop" &&
      support.subject === ladder.subject && /Rail(?:@|$)/.test(support.point ?? "")));
    assert.ok(climbing.events.some(({ name }) => name === "move1"));

    const tree = AutoMovieMotionHumanObject.prop(
      "oak",
      requireArchetypeFixture(AutoMovieArchetypeTree.create({
        kind: "whiteOak",
        dbh: 1,
        branches: 1,
        branchHeight: 1.4,
        branchDiameter: 0.18,
      })),
      { at: { x: 0, y: 0, z: 0.8 }, yaw: 180, fixed: true },
    );
    const branch: AutoMovieMotionHumanLadderTreeClimb.ITreeClimb = {
      tree: tree.subject,
      to: 0,
      seconds: 8,
    };
    const ascending: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLadderTreeClimb.climbTree(
        motionActionContext(body, branch, {
          // Face across the branch, with the first grip ahead of the body.
          at: { x: -body.measure.hand - body.measure.footLength / 2, y: 0, z: 0 },
          yaw: 90,
          props: [tree],
        }),
      ));
    assert.equal(ascending.end, branch.seconds);
    assert.equal(ascending.ends?.kind, "standing");
    const plants = ascending.contacts.filter(
      ({ end, kind }) => end === 1 && kind === "plant",
    );
    assert.deepEqual(
      plants
        .map(({ part }) => part)
        .sort((a, b): number => (a < b ? -1 : a > b ? 1 : 0)),
      ["leftFoot", "rightFoot"],
    );
    assert.ok(plants.every(({ support }) => support.kind === "prop" &&
      support.subject === tree.subject && support.affordance === "branch0"));
    assert.ok(ascending.events.some(({ name }) => name === "move1"));

    const refusal = readMotionFinding(
      AutoMovieMotionHumanLadderTreeClimb.climbLadder({
        ...entered,
        params: { ...rail, rungs: 0 },
      }),
    );
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "route.rungs");
  });
});

describe("climbing ladder tree template plan", () => {
  interface IDropRow {
    name: string;
    hold: number;
    drop: number;
    land: number;
    end: number;
  }

  function refusal(
    context: IAutoMovieMotionHumanActionContext,
    params: AutoMovieMotionHumanLadderTreeClimb.IBranchDrop,
  ): readonly [string | undefined, string | undefined] {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanLadderTreeClimb.dropFromBranch({ ...context, params }),
    );
    return [error.kind, error.axis];
  }

  /**
   * Pin a wire descent's release and landing plan from a branch hang.
   *
   * Scenarios:
   *
   * 1. A half-second drop after a quarter-second hang keeps both branch grips
   *    until 0.25 s and plants both feet from 0.71 s through 0.75 s.
   * 2. An immediate one-second drop has no grip window and plants both feet
   *    from 0.92 s through 1 s. Both rows end standing.
   * 3. Another seed and tempo preserve the fixed cues and contact windows.
   * 4. A negative hold, an empty flight window and an off-height landing
   *    refuse on the authored hold length, drop length, and landing height.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names held and immediate release, both landing windows, fixed timing across replays and three refusal inputs.
   * @evidence contracts/development/testing.md#behavioral-verification Composes a fixed phase sequence and a wire route through the public authoring commands on a hanging entry carrying two grip supports. Reads the prepared events, contacts, ending base and refusals.
   * @evidence contracts/development/testing.md#independent-expectations Release occurs at the authored start of descent and landing reserves the final eight percent of that phase. The fixed clocks and supplied supports determine the cue and contact windows independently of the prepared output.
   */
  test("Pin a wire descent's release and landing plan from a branch hang", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const placement: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      root: {
        ...standing.entry.posture.root,
        y: standing.entry.posture.root.y + 0.45,
      },
      joints: {
        ...standing.entry.posture.joints,
        leftUpperArm: [155, 5, 0],
        rightUpperArm: [155, 5, 0],
      },
      limbs: {},
    };
    const branch: IAutoMovieMotionHumanEntryState.ISupport["support"] = {
      kind: "prop",
      subject: "tree",
      point: "branch0",
      carries: false,
    };
    const params: AutoMovieMotionHumanLadderTreeClimb.IBranchDrop = {
      holdSeconds: 0.25,
      dropSeconds: 0.5,
      landingRootHeight: standing.entry.posture.root.y,
    };
    const rows: readonly IDropRow[] = [
      { name: "held release", hold: 0.25, drop: 0.5, land: 0.71, end: 0.75 },
      { name: "immediate release", hold: 0, drop: 1, land: 0.92, end: 1 },
    ];
    const epsilon: number = 1e-9;
    for (const row of rows)
      for (const run of [
        { seed: "first", tempo: 1 },
        { seed: "replay", tempo: 1.5 },
      ]) {
        const label: string = `${row.name} (${run.seed})`;
        const plan: IAutoMovieMotionHumanPrepared =
          requireMotionValue(AutoMovieMotionHumanLadderTreeClimb.dropFromBranch({
            ...entered(run.seed, run.tempo),
            params: { ...params, holdSeconds: row.hold, dropSeconds: row.drop },
          }));
        assert.deepStrictEqual(plan.ends?.kind, "standing", `${label} ending base`);
        assert.deepStrictEqual(plan.decisive, "release", `${label} decisive cue`);
        assert.ok(nclose(plan.end, row.end, epsilon), `${label} end`);
        const cues: readonly (readonly [string, number])[] = [
          ["takeoff", row.hold],
          ["release", row.hold],
          ["land", row.land],
          ["arrive", row.end],
        ];
        assert.deepStrictEqual(plan.events.map(({ name }) => name), cues.map(([name]) => name), `${label} cue order`);
        for (const [i, [name, time]] of cues.entries())
          assert.ok(nclose(plan.events[i]!.time, time, epsilon), `${label} ${name} at ${time} s`);

        const grips: IAutoMovieMotionHumanPrepared["contacts"] =
          plan.contacts.filter(({ kind }) => kind === "grip");
        const plants: IAutoMovieMotionHumanPrepared["contacts"] =
          plan.contacts.filter(({ kind }) => kind === "plant");
        assert.deepStrictEqual(grips.map(({ part }) => part), row.hold === 0 ? [] : ["leftHand", "rightHand"], `${label} grip parts`);
        for (const grip of grips) {
          assert.deepStrictEqual(grip.support, branch, `${label} grip support`);
          assert.ok(grip.start === 0 && nclose(grip.end * plan.end, row.hold, epsilon), `${label} ${grip.part} grips until release`);
        }
        assert.deepStrictEqual(plants.map(({ part }) => part), ["leftFoot", "rightFoot"], `${label} plant parts`);
        assert.ok(plan.contacts.length === grips.length + plants.length &&
            plants.every(
              ({ start, end, support }) =>
                nclose(start * plan.end, row.land, epsilon) &&
                end === 1 &&
                support.kind === "ground",
            ), `${label} has only the entry grips and landing plants`);
      }

    const hanging: IAutoMovieMotionHumanActionContext = entered("first", 1);
    assert.deepStrictEqual(refusal(hanging, { ...params, holdSeconds: -0.01 }), ["parameter", "holdSeconds"], "negative hold");
    assert.deepStrictEqual(refusal(hanging, { ...params, dropSeconds: 0 }), ["parameter", "dropSeconds"], "zero drop");
    assert.deepStrictEqual(refusal(hanging, {
        ...params,
        landingRootHeight: params.landingRootHeight + 0.2,
      }), ["parameter", "land"], "descending but above standing height");

    function entered(
      seed: string,
      tempo: number,
    ): IAutoMovieMotionHumanActionContext {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          base: { kind: "hanging" },
          posture: placement,
          supports: [
            { part: "leftHand", kind: "grip", support: branch },
            { part: "rightHand", kind: "grip", support: branch },
          ],
          seed,
          tempo,
        },
      );
      const { entry } = context;
      return {
        ...context,
        entry: {
          ...entry,
          feet: {
            left: { ...entry.feet.left, planted: false },
            right: { ...entry.feet.right, planted: false },
          },
        },
      };
    }
  });
});

describe("climbing supported course plan", () => {
  /**
   * Pin the support order and authored clock of a two-rung ladder access.
   *
   * Scenarios:
   * 1. The floor approach takes the rungs, then both rails before either foot
   *    arrives on the landing. Both feet remain on the landing at the end.
   * 2. Removing one of the material rails refuses the same transfer.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the supports, clock and rail refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the plan on a fixed ladder and finite landing.
   * @evidence contracts/development/testing.md#independent-expectations Derives the landing cues from the route's documented stance durations and checks that both rail contacts span the two arrivals.
   */
  test("Pin the support order and authored clock of a two-rung ladder access", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const ladder: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "ladder",
      requireArchetypeFixture(AutoMovieArchetypeLadder.create({
        kind: "fixed",
        rungs: 5,
        spacing: 0.3,
        width: 0.41,
        rungDiameter: 0.03,
      })),
      { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
    );
    const loft: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "loft",
      {
        affordances: [
          testAffordance("edge", "surface", { x: 0, y: 0, z: 0 }, undefined, {
            width: 0.8,
            depth: 0.8,
          }),
        ],
      },
      { at: { x: 0, y: 0.9, z: 0.8 }, yaw: 0, fixed: true },
    );
    const params: AutoMovieMotionHumanLadderTreeClimb.ILadderAccess = {
      ladder: "ladder",
      rungs: 2,
      landing: { prop: "loft", point: "edge" },
      seconds: 12,
    };
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanLadderTreeClimb.climbLadderAccess(
        motionActionContext(body, params, { props: [ladder, loft], tempo: 1.5 }),
      ));

    const epsilon: number = 1e-8;
    // The floor settles for 0.3 s, then each of the 12 moves takes 0.65 s.
    // The two releases take 0.4 s each, and the landing settles for 0.3 s.
    const sourceSeconds: number = 0.3 + 12 * 0.65 + 2 * 0.4 + 0.3;
    const leftArrival: number = (0.3 + 11 * 0.65) / sourceSeconds;
    const rightArrival: number = (0.3 + 12 * 0.65) / sourceSeconds;
    assert.ok(nclose(plan.end, params.seconds, epsilon));
    assert.ok(nclose(cue("leftLanding"), leftArrival * plan.end, epsilon));
    assert.ok(nclose(cue("rightLanding"), rightArrival * plan.end, epsilon));
    assert.ok(nclose(cue("landing"), plan.end, epsilon));
    assert.equal(plan.ends?.kind, "standing");

    const grips: IAutoMovieMotionHumanPrepared["contacts"] = plan.contacts.filter(
      ({ kind }) => kind === "grip",
    );
    for (const side of ["left", "right"] as const) {
      assert.ok(grips.some(
        ({ part, support, end }) =>
          part === `${side}Hand` && support.kind === "prop" &&
          support.subject === "ladder" && /^rung[0-9]+:/.test(support.point ?? "") &&
          end < leftArrival,
      ));
      const rail: IAutoMovieMotionHumanPreparedContact | undefined = grips.find(
        ({ part, support, start, end }) =>
          part === `${side}Hand` && support.kind === "prop" &&
          support.subject === "ladder" && /Rail:/.test(support.point ?? "") &&
          start <= leftArrival && end + epsilon >= rightArrival,
      );
      assert.ok(rail, `${side} rail bears throughout the landing transfer`);
      assert.ok(rail.end < 1, `${side} hand releases before the end`);

      const arrival: number =
        (side === "left" ? leftArrival : rightArrival) - 0.65 / 3 / sourceSeconds;
      assert.ok(plan.contacts.some(
        ({ part, kind, support, start, end }) =>
          part === `${side}Foot` && kind === "plant" && support.kind === "prop" &&
          support.subject === "loft" && support.point === `edge:${side}` &&
          nclose(start, arrival, epsilon) && end === 1,
      ), `${side} foot arrives on the landing and holds`);
    }

    const oneRail: IAutoMovieMotionHumanProp = {
      ...ladder,
      affordances: (ladder.affordances ?? []).filter(
        ({ id }) => id !== "leftRail",
      ),
    };
    const refusal = readMotionFinding(AutoMovieMotionHumanLadderTreeClimb.climbLadderAccess(
      motionActionContext(body, params, {
        props: [oneRail, loft],
        tempo: 1.5,
      }),
    ));
    assert.equal(refusal.kind, "affordance");
    assert.equal(refusal.axis, "landing.point");
    assert.match(refusal.reason, /two fixed side rails/);

    /** Read the time of a stance cue on the authored clock. */
    function cue(name: string): number {
      const time: number | undefined = plan.events.find(
        (event) => event.name === name,
      )?.time;
      assert.ok(time !== undefined, name);
      return time;
    }
  });
});
