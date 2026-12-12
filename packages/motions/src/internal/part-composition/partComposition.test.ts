import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAdmitHumanInputs } from "./prepareAdmitHumanInputs";
import { admitHumanParts } from "./admitHumanParts";
import { joinHumanParts } from "./joinHumanParts";
import { orderHumanTracks } from "./orderHumanTracks";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { prepareHumanAuthoringResult } from "./prepareHumanAuthoring";

test("orders the three track ranks and binds first authored references", () => {
  const trunk = {
    start: 0,
    end: 1,
    type: "joint",
    bone: "neck",
    angles: { times: [0, 1], width: 3, degree: 0, coefficients: [0, 0, 0] },
    blend: "add",
  } satisfies IAutoMovieMotionHumanPreparedTrack;
  const arm = {
    ...trunk,
    bone: "leftLowerArm",
  } satisfies IAutoMovieMotionHumanPreparedTrack;
  const entered = {
    ...arm,
    entered: true,
  } satisfies IAutoMovieMotionHumanPreparedTrack;
  const stage = posture("opening", true);
  const base = posture("opening", false);
  const closing = posture("closing", false);
  const goal = {
    start: 0,
    end: 1,
    type: "goals",
    of: "closing",
    slot: 42,
  } satisfies IAutoMovieMotionHumanPreparedTrack;
  const unknown = { ...goal, of: "missing" };
  const root = rootTrack("partner");
  const detached = { ...root, input: "missing" };
  const ordered = orderHumanTracks(
    [goal, stage, arm, root, trunk, base, unknown, entered, closing, detached],
    [input("pallet"), input("partner"), input("partner", "other")],
  );
  assert.deepEqual(ordered, [
    { ...root, source: 1 },
    { ...base, slot: 0 },
    entered,
    { ...closing, slot: 2 },
    { ...detached, source: -1 },
    { ...stage, slot: 0 },
    trunk,
    { ...goal, slot: 2 },
    arm,
    { ...unknown, slot: -1 },
  ]);
  assert.equal(ordered[8], arm);
  assert.equal(stage.slot, 42);
  assert.equal(goal.slot, 42);
});

test("keeps the first record when separately authored parts share one of 32 input names", () => {
  const first = Array.from({ length: 32 }, (_, index) => input(`mark-${index}`));
  const repeated = {
    name: first[25]!.name,
    delay: 0,
    target: { entity: "partner", type: "root" },
  } satisfies IAutoMovieMotionHumanPreparedInput;
  const base = prepareHumanPart({ inputs: first.slice(0, 28) });
  const added = prepareHumanPart({
    inputs: [repeated, repeated, ...first.slice(28)],
  });
  assert.equal(prepareAdmitHumanInputs([base])("parts[0]", added), undefined);

  const joined = joinHumanParts([base, added]);
  assert.deepEqual(joined.inputs, first);
  assert.equal(joined.inputs[25], first[25]);
});

test("indexes each of 32 input names once per consuming stage", () => {
  let reads: number = 0;
  const inputs: IAutoMovieMotionHumanPreparedInput[] = Array.from(
    { length: 32 },
    (_: unknown, i: number): IAutoMovieMotionHumanPreparedInput => ({
      get name(): string {
        ++reads;
        return `mark-${i}`;
      },
      target: { type: "root", entity: "partner" },
    }),
  );
  const parts = inputs.map((each) => prepareHumanPart({ inputs: [each] }));
  assert.ok(admitHumanParts(
    { subject: "actor" },
    { base: parts[0]!, parts: parts.slice(1), phases: { end: 1 } },
  ).success);
  const admit: number = reads;
  reads = 0;
  const joined = joinHumanParts(parts);
  const join: number = reads;
  reads = 0;
  const roots = inputs.map((_, i) => rootTrack(`mark-${31 - i}`));
  const ordered = orderHumanTracks(roots, joined.inputs);
  const bind: number = reads;
  reads = 0;
  orderHumanTracks([posture("base", false)], joined.inputs);
  const unused: number = reads;
  reads = 0;
  orderHumanTracks([rootTrack("mark-0")], joined.inputs);

  assert.deepEqual([admit, join, bind, unused, reads], [32, 32, 32, 0, 1]);
  assert.deepEqual(joined.inputs, inputs);
  assert.deepEqual(
    ordered,
    roots.map((root, i) => ({ ...root, source: 31 - i })),
  );
});

test("joins the names present after collecting live track fields", () => {
  const renamed = input("before");
  const partner = input("after");
  const part = {
    ...prepareHumanPart({ inputs: [renamed] }),
    get tracks(): readonly IAutoMovieMotionHumanPreparedTrack[] {
      renamed.name = "after";
      return [];
    },
  };
  const added = prepareHumanPart({ inputs: [partner] });
  const joined = joinHumanParts([part, added]);
  assert.equal(joined.inputs.length, 1);
  assert.equal(joined.inputs[0], renamed);
});

test("binds from names after the phase callback while keeping the joined input order", () => {
  const first = input("before");
  const second = input("shared");
  const changed = posture("before", false);
  const root = rootTrack("shared");
  const old = rootTrack("before");
  const goal = {
    type: "goals",
    start: 0,
    end: 1,
    of: "shared",
    slot: 99,
  } satisfies IAutoMovieMotionHumanPreparedTrack;
  const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(
    { subject: "actor" },
    {
      base: prepareHumanPart({ inputs: [first], tracks: [changed, root, old] }),
      parts: [prepareHumanPart({ inputs: [second], tracks: [goal] })],
      phases: {
        end: 2,
        events: () => {
          first.name = "shared";
          changed.name = "shared";
          return [];
        },
      },
    },
  ));

  assert.equal(prepared.inputs.length, 2);
  assert.equal(prepared.inputs[0], first);
  assert.equal(prepared.inputs[1], second);
  assert.deepEqual(prepared.tracks, [
    { ...changed, slot: 0 },
    { ...root, source: 0 },
    { ...old, source: -1 },
    { ...goal, slot: 0 },
  ]);
});

test("keeps phase, base and added data in their authored order", () => {
  const phase = { name: "startMoving", time: 0.125 };
  const baseEvent = { name: "baseSet", time: 0.25 };
  const added = { name: "startMoving", time: 0.75 };
  const tools = { prop: "hammer", side: "left", tip: "face" } as const;
  const early = { entity: "z", name: "grab", time: 0.25 };
  const tieA = { entity: "a", name: "gaze", time: 0.75 };
  const tieB = { ...tieA };
  const sameEntity = { entity: "a", name: "step", time: 0.75 };
  const nextEntity = { entity: "z", name: "gaze", time: 0.75 };
  const variations = [variation("base"), variation("clock"), variation("part")];
  const contact = {
    part: "leftFoot",
    kind: "plant",
    start: 0,
    end: 1,
    support: { kind: "ground" },
  } as const;
  const laterContact = { ...contact, part: "rightFoot" } as const;
  const base = prepareHumanPart({
    tracks: [posture("base", false)],
    events: [{ name: phase.name, time: 0 }, baseEvent],
    cues: [nextEntity, tieA],
    contacts: [contact],
    variations: [variations[0]!],
  });
  const part = prepareHumanPart({
    tracks: [
      { ...posture("close", true), start: 0.5, end: 1.5, driven: ["leftLeg"] },
    ],
    events: [added],
    cues: [sameEntity, tieB, early],
    contacts: [laterContact],
    variations: [variations[2]!],
    ends: { kind: "standing" },
    wields: tools,
  });
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(
    { subject: "actor" },
    {
      phases: { end: 2, events: () => [phase], uses: [variations[1]!] },
      base,
      parts: [part],
      decisive: phase.name,
    },
  ));
  assert.deepEqual(motion.events, [phase, baseEvent, added]);
  assert.deepEqual(motion.contacts, [
    { ...contact, end: 0.25 },
    { ...contact, start: 0.75 },
    laterContact,
  ]);
  assert.deepEqual(motion.variations, variations);
  assert.deepEqual(motion.cues, [early, tieA, tieB, sameEntity, nextEntity]);
  assert.equal(motion.cues[1], tieA);
  assert.equal(motion.cues[2], tieB);
  assert.equal(motion.wields, tools);
  assert.deepEqual(motion.ends, { kind: "standing" });
  assert.equal(motion.decisive, phase.name);
});

test("retains input, weapon, force and decisive-event refusal order", () => {
  const phases = { end: 2, events: () => [{ name: "act", time: 0 }] };
  const weapon: IAutoMovieMotionHumanPreparedWeapon = {
    id: "arm",
    bone: "leftHand",
    tip: { x: 0, y: 0.1, z: 0 },
    tail: { x: 0, y: 0, z: 0 },
    radius: 0.05,
    start: 0,
    end: 1,
    speed: 1,
  };
  const base = prepareHumanPart({
    inputs: [input("partner"), input("prop")],
    weapons: [weapon],
  });
  const equivalent = { ...input("partner"), delay: 0 };
  const conflict = { ...input("prop"), delay: 0.25 };
  const valid = prepareHumanPart({ inputs: [equivalent] });
  const invalid = prepareHumanPart({
    inputs: [equivalent, conflict, input("partner", "other")],
    weapons: [weapon],
    forces: [
      {
        kind: "sustained",
        subject: "actor",
        at: { bone: "hips", point: { x: 0, y: 0, z: 0 } },
        start: 0,
        end: 3,
        force: { x: 1, y: 0, z: 0 },
      },
    ],
  });
  assert.partialDeepStrictEqual(
    readMotionFinding(prepareHumanAuthoringResult(
        { subject: "actor" },
        { phases, base, parts: [valid, invalid], decisive: "missing" },
      )),
    {
      kind: "parameter",
      axis: "parts[1].inputs[1].name",
      value: "prop",
    },
  );
  assert.partialDeepStrictEqual(
    readMotionFinding(admitHumanParts(
        { subject: "actor" },
        { phases, base, parts: [{ ...valid, weapons: [weapon] }, invalid] },
      )),
    {
      kind: "parameter",
      axis: "parts[0].weapons[0].id",
      value: "arm",
    },
  );
  assert.partialDeepStrictEqual(
    readMotionFinding(admitHumanParts(
        { subject: "actor" },
        {
          phases,
          base,
          parts: [{ ...invalid, inputs: [equivalent], weapons: [] }],
        },
      )),
    {
      kind: "parameter",
      axis: "parts[0].forces[0]",
      value: { from: 0, to: 3 },
    },
  );
  assert.partialDeepStrictEqual(
    prepareAdmitHumanInputs([])(
        "base",
        prepareHumanPart({ inputs: [equivalent, input("partner", "other")] }),
      ),
    {
      kind: "parameter",
      axis: "base.inputs[1].name",
      value: "partner",
    },
  );
  assert.partialDeepStrictEqual(
    readMotionFinding(prepareHumanAuthoringResult(
        { subject: "actor" },
        { phases, base, parts: [valid], decisive: "missing" },
      )),
    {
      kind: "parameter",
      axis: "decisive",
      value: "missing",
      feasible: { kind: "alternatives", values: ["act"] },
    },
  );
});

test("inherits each window from the first base posture that supplies it", () => {
  const balance = {
    by: "hips",
    start: 0.2,
    end: 0.8,
    weight: 0.5,
    ramp: { in: 0.1, out: 0.2 },
  } as const;
  const physical = { start: 0.4, end: 1.4 };
  const phases = { end: 2, events: () => [] };
  const context = { subject: "actor" };
  const part = prepareHumanPart({
    tracks: [
      {
        ...posture("added", false),
        balanceWindow: { ...balance, weight: 1 },
        physicalWindow: { start: 0.75, end: 1.75 },
      },
    ],
  });
  const base = prepareHumanPart({
    tracks: [
      { ...posture("overlay", true), balanceWindow: null, physicalWindow: null },
      { ...posture("first", false), balanceWindow: balance },
      {
        ...posture("second", false),
        balanceWindow: { ...balance, by: "trunk" },
        physicalWindow: physical,
      },
    ],
  });
  const props = { phases, base, parts: [part] };

  const inherited: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(context, props));
  assert.equal(inherited.balanceWindow, balance);
  assert.equal(inherited.physicalWindow, physical);

  const disabled: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(context, {
    ...props,
    balanceWindow: null,
    physicalWindow: null,
  }));
  assert.equal(disabled.balanceWindow, null);
  assert.equal(disabled.physicalWindow, null);

  const addedOnly: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(context, {
    ...props,
    base: prepareHumanPart({}),
  }));
  assert.equal("balanceWindow" in addedOnly, false);
  assert.equal("physicalWindow" in addedOnly, false);
});

function input(
  name: string,
  entity = "partner",
): IAutoMovieMotionHumanPreparedInput {
  return { name, target: { type: "root", entity } };
}

function rootTrack(input: string): IAutoMovieMotionHumanPreparedRoot {
  return {
    start: 0,
    end: 1,
    type: "root",
    input,
    position: { times: [0, 1], width: 3, degree: 0, coefficients: [0, 0, 0] },
    rotation: {
      times: [0, 1],
      width: 4,
      degree: 0,
      coefficients: [0, 0, 0],
      origins: [0, 0, 0, 1],
    },
  };
}

function posture(
  name: string,
  over: boolean,
): IAutoMovieMotionHumanPreparedPosture {
  return {
    start: 0,
    end: 2,
    type: "posture",
    name,
    slot: 42,
    over,
    channels: [],
    driven: [],
    read: () => ({
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    }),
  };
}

function variation(key: string): IAutoMovieMotionHumanVariation.IUse {
  return {
    key,
    value: 0,
    source: { type: "provisional", missing: "sample" },
  };
}
