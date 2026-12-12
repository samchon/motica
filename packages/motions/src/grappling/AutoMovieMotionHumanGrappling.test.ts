import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClinch,
  IAutoMovieMotionHumanGrapple,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionTargetPerson,
  IAutoMovieProficiency,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanTouch,
} from "../index";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { syntheticHumanPlan } from "../internal/test/motions/synthetic/syntheticHumanPlan";
import { AutoMovieMotionHumanGrappling } from "./AutoMovieMotionHumanGrappling";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

/**
 * `a`'s clinch on `b`, who stands 0.55 m ahead facing it, or with `behind` a
 * chest's depth ahead facing away (no nearer than a foot's length, so the feet
 * do not overlap).
 */
function clinch(
  body: IAutoMovieMotionHumanBody,
  params: Omit<IAutoMovieMotionHumanClinch.IParams, "partner">,
  options: {
    level?: IAutoMovieProficiency.Level;
    hand?: AutoMovieHumanSide;
    behind?: boolean;
  } = {},
): IAutoMovieMotionHumanSegment {
  return new AutoMovieMotionHumanPerformance({
    seed: "clinch",
    performers: [
      {
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: options.level ?? "trained" },
        ...(options.hand === undefined ? {} : { dominance: { hand: options.hand } }),
      },
      {
        subject: "b",
        body,
        at: {
          x: 0,
          y: 0,
          z:
            options.behind === true
              ? Math.max(body.measure.chestDepth, body.measure.footLength)
              : 0.55,
        },
        yaw: options.behind === true ? 0 : 180,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    composition: AutoMovieMotionHumanChain.subject("a").play({
      name: "clinch",
      template: AutoMovieMotionHumanGrappling.clinch,
      params: { partner: "b", ...params },
    }).node,
  }).segments("a")[0]!;
}

/** An event's second on the clinch's clock. */
function at(segment: IAutoMovieMotionHumanSegment, name: string): number {
  const time: number | undefined = segment.motion.events.find((event) => event.name === name)?.time;
  assert.ok(time !== undefined, `no ${name} event`);
  return time;
}

describe("AutoMovieMotionHumanGrappling.clinch", () => {
  test("closes both hands on the partner from ready to relax, holding the authored seconds", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const grip of ["plum", "collarSleeve"] as const) {
      const segment: IAutoMovieMotionHumanSegment = clinch(body, { grip, hold: 1.5 });
      const grips = segment.motion.contacts.filter((contact) => contact.kind === "grip");
      assert.deepEqual(
        grips.map((contact) => contact.part).sort(),
        ["leftHand", "rightHand"],
        `${grip}: ${grips.map((contact) => contact.part).join(", ")}`,
      );
      for (const contact of grips)
        assert.ok(
          contact.support?.kind === "person" && contact.support.subject === "b",
          `${grip}: ${contact.part} grips no part of the partner`,
        );
      const held: number = at(segment, "relax") - at(segment, "ready");
      assert.ok(Math.abs(held - 1.5) < 0.3, `${grip}: held ${held} s`);
    }
  });

  test("takes the collar with the dominant hand", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const hand of ["left", "right"] as const) {
      const segment: IAutoMovieMotionHumanSegment = clinch(body, { grip: "collarSleeve" }, { hand });
      const collar = segment.motion.contacts.find(
        (contact) =>
          contact.kind === "grip" &&
          contact.support?.kind === "person" &&
          "region" in contact.support &&
          (contact.support.region === "neckLeft" || contact.support.region === "neckRight"),
      );
      assert.equal(collar?.part, `${hand}Hand`, `${hand}-handed collar by ${collar?.part}`);
    }
  });

  test("locks the head from behind with the dominant arm around the neck", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    for (const hand of ["left", "right"] as const) {
      const segment: IAutoMovieMotionHumanSegment = clinch(
        body,
        { grip: "headlock" },
        { hand, behind: true },
      );
      const held = (part: string): string | undefined => {
        const contact = segment.motion.contacts.find(
          (contact) => contact.kind === "grip" && contact.part === part,
        );
        return contact?.support?.kind === "person" && "region" in contact.support
          ? contact.support.region
          : undefined;
      };
      const other: AutoMovieHumanSide = hand === "right" ? "left" : "right";
      assert.equal(
        held(`${hand}Hand`),
        hand === "right" ? "neckLeft" : "neckRight",
        `${hand}-handed headlock: the arm around the neck`,
      );
      assert.equal(held(`${other}Hand`), "headBack", `${hand}-handed headlock: the cupping palm`);
    }
  });

  test("reaches the grip sooner at elite skill than at novice", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const novice: number = at(clinch(body, { grip: "plum" }, { level: "novice" }), "ready");
    const elite: number = at(clinch(body, { grip: "plum" }, { level: "elite" }), "ready");
    assert.ok(elite < novice, `elite ${elite} s, novice ${novice} s`);
  });
});

/** `a`'s entry before `b`, who stands 0.55 m ahead facing it, or at its back when `behind`. */
async function facing<P extends object>(
  params: P,
  behind: boolean = false,
): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await BODY;
  // Behind, the partner's back stands a chest's depth ahead, and no nearer
  // than a foot's length so the feet do not overlap.
  const partner = motionActionContext(body, {}, {
    subject: "b",
    at: {
      x: 0,
      y: 0,
      z: behind
        ? Math.max(body.measure.chestDepth, body.measure.footLength)
        : 0.55,
    },
    yaw: behind ? 0 : 180,
  });
  return motionActionContext(body, params, {
    seed: "grappling-rows",
    partners: [
      {
        subject: "b",
        body,
        plan: syntheticHumanPlan({ duration: 4, posture: partner.entry.posture }),
      },
    ],
  });
}

/** The plan's data a row and its base command must share. */
function shape(motion: IAutoMovieMotionHumanPrepared): unknown {
  return {
    end: motion.end,
    decisive: motion.decisive,
    events: motion.events.map(({ name, time }) => [name, time]),
    contacts: motion.contacts.map(({ kind, part, start, end }) => [kind, part, start, end]),
  };
}

/** `b`'s region. */
function on(region: IAutoMovieMotionTargetPerson["region"]): IAutoMovieMotionTargetPerson {
  return { kind: "person", subject: "b", region };
}

/**
 * The stage fight's grabs and holds are rows of the touch and the clinch.
 *
 * Scenarios:
 *
 * 1. A grab plans as one squeeze of the palm on the upper arm.
 * 2. A choke plans as both palms' squeeze on the neck's two sides.
 * 3. A hair pull plans as one squeeze of the fingertips on the crown.
 * 4. A headlock plans as the clinch's headlock grip on the partner.
 * 5. A restraint plans as the clinch on the partner kept three seconds.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row and the parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each public row is called on an in-memory standing entry facing a standing partner and its plan is read.
 * @evidence contracts/development/testing.md#independent-expectations Each row's plan is compared with its base command's plan for the parameters written in the test.
 */
describe("AutoMovieMotionHumanGrappling rows", () => {
  const squeeze = { effector: "palm", kind: "squeeze", count: 1 } as const;

  test("A grab plans as one squeeze of the palm on the upper arm", async () => {
    const grab = await facing({ target: on("upperArmRight") });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.grab(grab))),
      shape(requireMotionValue(AutoMovieMotionHumanTouch.touch({ ...grab, params: { ...grab.params, ...squeeze } }))),
    );
  });

  test("A choke plans as both palms' squeeze on the neck's two sides", async () => {
    const choke = await facing({ target: on("neckLeft"), other: on("neckRight") });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.choke(choke))),
      shape(requireMotionValue(AutoMovieMotionHumanTouch.touch({ ...choke, params: { ...choke.params, ...squeeze } }))),
    );
  });

  test("A hair pull plans as one squeeze of the fingertips on the crown", async () => {
    const pull = await facing({ target: on("crown") });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.hairPull(pull))),
      shape(
        requireMotionValue(AutoMovieMotionHumanTouch.touch({
          ...pull,
          params: { ...pull.params, ...squeeze, effector: "fingertips" },
        })),
      ),
    );
  });

  test("A headlock plans as the clinch's headlock grip on the partner", async () => {
    const lock = await facing({ partner: "b" }, true);
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.headlock(lock))),
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.clinch({ ...lock, params: { partner: "b", grip: "headlock" } }))),
    );
  });

  test("A restraint plans as the clinch on the partner kept three seconds", async () => {
    const hold = await facing({ partner: "b" });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.restrain(hold))),
      shape(requireMotionValue(AutoMovieMotionHumanGrappling.clinch({ ...hold, params: { partner: "b", hold: 3 } }))),
    );
  });
});

/**
 * The staged grappling beat coordinates independent role cues on one clock.
 *
 * Scenarios:
 * 1. The completed receiver settles, the denied receiver stays upright, and
 *    both versions keep their accent in sync with the initiator.
 * 2. Director-authored role cues select the terminal posture for other beats.
 * 3. An occurrence without a distinct cast partner is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Each scenario identifies its cast and the action plan it expects.
 * @evidence contracts/development/testing.md#behavioral-verification The public template is prepared from each occurrence and its clock, terminal support, contact and force declarations are read.
 * @evidence contracts/development/testing.md#independent-expectations A four-second scene puts the accent at one second and the settled pose at three and a half seconds. A denied role stays off the floor regardless of cast.
 */
describe("AutoMovieMotionHumanGrappling.grapple", () => {
  test("both roles share the accent while the outcome changes the receiver's support", async () => {
    const scene: IAutoMovieMotionHumanGrapple.IRehearsedScene = {
      kind: "singleLeg",
      side: "left",
      duration: 4,
    };
    const initiator: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanGrappling.grapple(
        await facing<IAutoMovieMotionHumanGrapple.IParams>({
          ...scene,
          role: "initiator",
          partner: "b",
        }),
      ));
    for (const outcome of ["complete", "denied"] as const) {
      const receiver: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanGrappling.grapple(
          await facing<IAutoMovieMotionHumanGrapple.IParams>({
            ...scene,
            outcome,
            role: "receiver",
            partner: "b",
          }),
        ));
      assert.equal(receiver.ends?.kind === "lying", outcome === "complete");
      for (const motion of [initiator, receiver]) {
        assert.equal(motion.end, 4);
        assert.equal(motion.decisive, "accent");
        assert.equal(motion.events.find(({ name }) => name === "accent")?.time, 1);
        assert.equal(motion.events.find(({ name }) => name === "settled")?.time, 3.5);
        assert.ok(motion.contacts.every(({ support }) => support?.kind !== "person"));
        assert.deepEqual(motion.forces, []);
      }
    }
  });

  test("director-authored blocking determines each role's terminal support", async () => {
    const scene: IAutoMovieMotionHumanGrapple.IAuthoredScene = {
      kind: "mmaReset",
      blocking: { initiator: "hold", receiver: "sit" },
    };
    for (const role of ["initiator", "receiver"] as const) {
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanGrappling.grapple(
          await facing<IAutoMovieMotionHumanGrapple.IParams>({
            ...scene,
            role,
            partner: "b",
          }),
        ));
      assert.equal(motion.ends?.kind === "seated", role === "receiver");
    }
  });

  test("refuses a cast without a second performer", async () => {
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGrapple.IParams> =
      await facing<IAutoMovieMotionHumanGrapple.IParams>({
        kind: "seoiNage",
        role: "receiver",
        partner: "a",
      });
    const result: ReturnType<typeof AutoMovieMotionHumanGrappling.grapple> = AutoMovieMotionHumanGrappling.grapple(context);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([error.kind, error.axis], ["participant", "partner"]);
  });
});
