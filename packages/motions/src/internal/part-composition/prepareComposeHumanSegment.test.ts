import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { composeHumanSegment } from "./composeHumanSegment";
import type { IPerson } from "./compose-human-segment/IPerson";
import type { ISegment } from "./compose-human-segment/ISegment";
import { prepareComposeHumanSegment } from "./prepareComposeHumanSegment";
import { prepareHumanAuthoringResult } from "./prepareHumanAuthoring";

const TIMES: readonly number[] = [1, 1.25, 1.5, 2, 2.75, 3, 4];

test("reads the person once however many tracks, transitions and anchors follow", async () => {
  const body = await humanFixtureBody("m-average");
  const reads: string[] = [];
  const joins: string[] = [];
  const first = segment(body, []);
  const person = counted(
    {
      performer: performer(body),
      segments: [first],
      layers: [layer("lower", joins)],
      overlays: [],
      holds: [],
    },
    reads,
  );

  const tracks = prepareComposeHumanSegment(person, first);
  const prepared: readonly string[] = [...reads];
  assert.deepEqual(joins, []);
  const shown = tracks(first.motion.tracks);
  assert.deepEqual(joins, ["lower"]);
  const composed: IAutoMovieMotionHumanComposed[] = [
    shown(undefined, undefined),
    shown(undefined, () => ({ carried: {} })),
    shown(undefined, undefined),
  ];
  for (const each of composed) for (const t of TIMES) each.read(t);
  assert.deepEqual(reads, prepared);
  assert.deepEqual(joins, ["lower"]);

  // The tracks a placement installs evaluate again; the person is not read.
  tracks(first.motion.tracks)(undefined, undefined).read(1.5);
  assert.deepEqual(reads, prepared);
  assert.deepEqual(joins, ["lower", "lower"]);
});

test("shows what one composition of the same inputs shows, bit for bit", async () => {
  const body = await humanFixtureBody("m-average");
  const bindings: string[] = [];
  const first = segment(body, bindings);
  const person: IPerson = {
    performer: performer(body),
    segments: [first],
    layers: [layer("lower", [])],
    overlays: [],
    holds: [],
  };
  const once = composeHumanSegment(person, first);
  const staged = prepareComposeHumanSegment(person, first)(first.motion.tracks)(
    undefined,
    undefined,
  );
  assert.equal(staged.motion.end, once.motion.end);
  assert.deepEqual(staged.motion.tracks, once.motion.tracks);
  for (const t of TIMES) {
    assert.deepEqual(staged.read(t), once.read(t));
    assert.deepEqual(staged.read(t, ["root"]), once.read(t, ["root"]));
    assert.deepEqual(staged.own(t), once.own(t));
    assert.deepEqual(staged.leaf(t), once.leaf(t));
    assert.equal(staged.representative(t), once.representative(t));
  }
});

test("lays a later transition's offset over its decay and the anchors over every read", async () => {
  const body = await humanFixtureBody("m-average");
  const placed = segment(body, []);
  const person: IPerson = {
    performer: performer(body),
    segments: [placed],
    layers: [],
    overlays: [],
    holds: [],
  };
  const source: IAutoMovieMotionHumanSegment = {
    ...placed,
    composed: composeHumanSegment(person, placed),
  };
  // The action is placed entering by a blend whose offset is solved later.
  const first: ISegment = {
    ...placed,
    transition: { kind: "inertialize", duration: 0.5, source, cut: 1 },
  };
  const shown = prepareComposeHumanSegment(person, first)(first.motion.tracks);
  const bare = shown(undefined, undefined);
  const solved = shown(
    {
      kind: "inertialize",
      duration: 0.5,
      source,
      cut: 1,
      offset: (elapsed: number, pose: IAutoMoviePose): IAutoMoviePose =>
        pose.root === null
          ? pose
          : {
              ...pose,
              root: {
                ...pose.root,
                translation: {
                  ...pose.root.translation,
                  x: pose.root.translation.x + (0.5 - elapsed),
                },
              },
            },
    },
    undefined,
  );
  assert.notEqual(
    solved.read(1.1).posture.root.x,
    bare.read(1.1).posture.root.x,
  );
  for (const t of [1.5, 2, 3])
    assert.deepEqual(solved.read(t), bare.read(t));

  const asked: number[] = [];
  const anchored = shown(undefined, (t: number) => {
    asked.push(t);
    return { carried: {} };
  });
  anchored.read(2);
  anchored.leaf(2.5);
  anchored.read(3, ["root"]);
  assert.deepEqual(asked, [2, 2.5]);
});

function performer(body: IAutoMovieMotionHumanBody): IPerson["performer"] {
  return {
    subject: "actor",
    body,
    at: { x: 0, y: 0, z: 0 },
    yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
}

function counted(person: IPerson, reads: string[]): IPerson {
  return new Proxy(person, {
    get(target: IPerson, key: string | symbol, receiver: unknown): unknown {
      if (typeof key === "string") reads.push(key);
      return Reflect.get(target, key, receiver);
    },
  });
}

function layer(
  name: string,
  joins: string[],
): IAutoMovieMotionHumanSegment.ILayered {
  const events: readonly IAutoMovieMotionEvent[] = [{ name, time: 1.5 }];
  return {
    layer: { name, prepare: () => prepareHumanPart({ events }) },
    start: 0,
    end: Infinity,
    fade: 0,
    part: {
      ...prepareHumanPart({}),
      get events(): readonly IAutoMovieMotionEvent[] {
        joins.push(name);
        return events;
      },
    },
  };
}

function segment(body: IAutoMovieMotionHumanBody, bindings: string[]): ISegment {
  const offset: number = 1;
  const origin: number = 10;
  const input: IAutoMovieMotionHumanPreparedInput = {
    name: "pallet",
    target: { type: "root", entity: "pallet" },
  };
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const pallet: IAutoMovieMotionHumanProp = {
    subject: "pallet",
    frame: { position: { x: origin, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    motion(time) {
      return { position: { x: origin + time, y: 0, z: 0 }, rotation: this.frame.rotation };
    },
  };
  const entry = motionActionContext(body, {}, { subject: "actor", offset, posture, props: [pallet] });
  const context: IAutoMovieMotionHumanActionContext = {
    ...entry,
    prop(name) {
      bindings.push(name);
      return entry.prop(name);
    },
  };
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanAuthoringResult(context, {
    phases: { end: 2, events: () => [] },
    base: prepareHumanPart({
      inputs: [input],
      tracks: [{
        type: "root",
        input: input.name,
        start: 0,
        end: 2,
        position: { times: [0, 2], width: 3, degree: 0, coefficients: [1, 0, 0] },
        rotation: { times: [0, 2], width: 4, degree: 0, coefficients: [0, 0, 0], origins: [0, 0, 0, 1] },
      }],
    }),
    parts: [],
  }));
  return {
    index: 0,
    entry: 0,
    id: "carry-0",
    name: "stand",
    params: {},
    context,
    motion,
    offset,
    entryTime: offset,
    end: offset + motion.end,
    stops: [],
  };
}
