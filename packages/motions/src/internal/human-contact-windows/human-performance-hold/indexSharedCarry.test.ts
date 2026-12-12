import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSharedCarry,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanPerformance } from "../../../perform/AutoMovieMotionHumanPerformance";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { testAffordance } from "../../test/motions/testAffordance";

import { indexSharedCarry } from "./indexSharedCarry";

type IEpisode = IAutoMovieMotionHumanSharedCarry.IPreparedEpisode;
type IPropState = IAutoMovieMotionHumanPerformanceState.IPropState;

/** The props as placement indexes them, each subject at its slot. */
function placed(props: IPropState[]): Required<Pick<IHumanPerformanceState, "props" | "index" | "diagnostics">> {
  return {
    props,
    diagnostics: [],
    index: {
      people: new Map(),
      props: new Map(props.map(({ prop }, slot: number): [string, number] => [prop.subject, slot])),
      anchors: new Map(),
      actions: new Map(),
    },
  };
}

describe("indexSharedCarry", () => {
  test("orders the episodes and retains an independently owned settled prop frame", () => {
    const reads: number[] = [];
    const later = carry(5);
    const earlier: IEpisode = { ...carry(0), frame: (time) => {
      reads.push(time);
      return frame(time);
    } };
    const state = propState();
    indexSharedCarry(input([later, earlier]), placed([state]));

    assert.deepEqual(reads, [2]);
    assert.deepEqual(state.sharedCarry.map(({ start }) => start), [0, 5]);
    const first = state.sharedCarry[0]!;
    assert.equal(first.frame(1.5).position.x, 1.5);
    const settled = first.frame(2);
    settled.position.x = 99;
    assert.equal(first.frame(2.5).position.x, 2);
    assert.equal(first.frame(1).position.x, 1);
    assert.deepEqual(reads, [2, 1.5, 1]);
  });

  test("locates a malformed moving sample without changing the settled frame", (): void => {
    const state: IPropState = propState();
    const self: ReturnType<typeof placed> = placed([state]);
    indexSharedCarry(input([{
      ...carry(0),
      frame: (t: number): IAutoMovieRigidTransform =>
        t === 1 ? { ...frame(t), rotation: { x: 0, y: 0, z: 0, w: 2 } } : frame(t),
    }]), self);
    const episode: IEpisode = state.sharedCarry[0]!;
    assert.deepEqual(episode.frame(1), state.prop.frame);
    assert.deepEqual(episode.frame(1), state.prop.frame);
    assert.deepEqual(episode.frame(2.5), frame(2));
    assert.equal(self.diagnostics.length, 1);
    assert.equal(self.diagnostics[0]!.location?.filmTime, 1);
    assert.deepEqual(self.diagnostics[0]!.location?.point, frame(1).position);
  });

  test("keeps independent episodes and records only the rejected material or timing", (): void => {
    const episode: IEpisode = carry(0);
    const [first, second]: IEpisode["roles"] = episode.roles;
    function declined(episodes: IEpisode[], state: IPropState, time: number): void {
      const self: ReturnType<typeof placed> = placed([state]);
      indexSharedCarry(input(episodes), self);
      const findings: readonly IAutoMovieMotionError[] = self.diagnostics;
      assert.equal(findings.length, 1);
      assert.equal(findings[0]!.axis, "sharedCarry.carton");
      assert.equal(findings[0]!.kind, "parameter");
      assert.equal(findings[0]!.location?.filmTime, time);
      assert.deepEqual(state.sharedCarry.map(({ start }: IEpisode): number => start), episodes.length === 1 ? [] : [0, 6]);
    }
    declined([episode], propState(true), 0);
    declined([{ ...episode, roles: [first, { ...second, handle: first.handle }] }], propState(), 0);
    declined([{ ...episode, roles: [first, { ...second, end: 1.5 }] }], propState(), 0);
    declined([episode, carry(3), carry(6)], propState(), 3);
    declined([{ ...episode, frame: (t: number): IAutoMovieRigidTransform => ({
      ...frame(t), rotation: { x: 0, y: 0, z: 0, w: 2 },
    }) }], propState(), episode.settled);
  });
});

/**
 * @evidence contracts/development/testing.md#behavioral-verification Prepare a single performance with an invalid rigid carry declaration, two unplayed carries and two invalid group contact declarations.
 * @evidence contracts/development/testing.md#independent-expectations Both unplayed carries leave their own props at their original frames. The missing roles and independent declarations each contribute findings while displayed bodies remain available.
 */
test("performance collects separate group and shared-role refusals without playing rejected carries", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const performers: IAutoMovieMotionHumanPerformer[] = ["a", "b"].map(
    (subject: string, i: number): IAutoMovieMotionHumanPerformer => ({
      subject, body, at: { x: i * 2, y: 0, z: 0 }, yaw: 0,
      proficiency: { type: "level", level: "trained" },
    }),
  );
  const fixed = { ...propState(true).prop, subject: "fixed" };
  const first = { ...propState().prop, subject: "first" };
  const second = { ...propState().prop, subject: "second" };
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "independent group and carry diagnostics",
    performers,
    props: [fixed, first, second],
    composition: AutoMovieMotionHumanChain.subject("a").play({
      name: "stand", template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 7, sway: 0 },
    }).node,
    groupContacts: [
      { members: ["a", "a"], contacts: [] },
      { members: ["b"], contacts: [] },
    ],
    sharedCarry: [
      { ...carry(0), prop: fixed.subject },
      { ...carry(0), prop: first.subject },
      { ...carry(4), prop: second.subject },
    ],
  });
  if (result.success) assert.fail("the declared groups and roles were infeasible");
  assert.deepEqual(result.errors.map(({ axis }) => axis), [
    "sharedCarry.fixed", "groupContacts[0]", "groupContacts[1]",
    "sharedCarry.first", "sharedCarry.first", "sharedCarry.second", "sharedCarry.second",
  ]);
  assert.deepEqual(result.errors.slice(3).map(({ performer, act, location }) =>
    [performer, act, location?.filmTime]), [
    ["a", "a-0", 0], ["b", "b-0", 1], ["a", "a-4", 4], ["b", "b-4", 5],
  ]);
  assert.equal(result.value.end, 7);
  for (const prop of [first, second])
    for (const time of [1, 2, 5, 6])
      assert.deepEqual(result.value.prop(prop.subject)(time), prop.frame);
  assert.ok(result.value.bones("a")(1).some((bone) => bone !== undefined));
});

/**
 * @evidence contracts/development/testing.md#behavioral-verification Read an absent group's required performer through public performance preparation.
 * @evidence contracts/development/testing.md#independent-expectations The input names no declared performer, so there is no group member for the structural reference.
 */
test("a group referring to an absent performer refuses structurally", () => {
  assert.throws(() => AutoMovieMotionHumanPerformance.prepare({
    seed: "unknown group participant",
    performers: [],
    composition: { type: "sequence", parts: [] },
    groupContacts: [{ members: ["unknown"], contacts: [] }],
  }), { axis: "groupContacts[0]", structural: true, value: "unknown" });
});

function input(sharedCarry: readonly IEpisode[]): IAutoMovieMotionHumanPerformance.IInput {
  return {
    seed: "carry-test",
    performers: [performer("a"), performer("b")],
    composition: { type: "sequence", parts: [] },
    sharedCarry,
  };
}

function performer(subject: string): IAutoMovieMotionHumanPerformer {
  return {
    subject,
    get body(): never {
      throw new Error("Indexing shared carry requires role ids, not performer anatomy");
    },
    at: { x: 0, y: 0, z: 0 },
    yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
}

function frame(x: number): IAutoMovieRigidTransform {
  return { position: { x, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

function carry(start: number): IEpisode {
  return {
    prop: "carton",
    start,
    settled: start + 2,
    end: start + 3,
    frame,
    roles: [
      { subject: "a", hand: "right", handle: "left", anchor: `a-${start}`, start, end: start + 3 },
      { subject: "b", hand: "left", handle: "right", anchor: `b-${start}`, start: start + 1, end: start + 3 },
    ],
  };
}

function propState(fixed = false): IPropState {
  return {
    prop: {
      subject: "carton",
      frame: frame(0),
      points: {},
      fixed,
      affordances: [
        testAffordance("left", "handle", { x: -0.5, y: 0, z: 0 }),
        testAffordance("right", "handle", { x: 0.5, y: 0, z: 0 }),
      ],
    },
    frame,
    sharedCarry: [],
    tethered: [],
    writers: () => [],
    travel: () => undefined,
    flights: () => [],
  };
}
