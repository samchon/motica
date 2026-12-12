import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { standingPerformanceState } from "../../test/motions/standingPerformanceState";
import { prepareHumanDisplayBatch } from "./prepareHumanDisplayBatch";

test("keeps independent display demands when a person and prop are both absent", async (): Promise<void> => {
  const { state }: standingPerformanceState.IResult = await standingPerformanceState();
  const result: ReturnType<typeof prepareHumanDisplayBatch> = prepareHumanDisplayBatch(
    state,
    2,
    {
      people: [{ subject: "missing" }, { subject: "actor", pose: true }],
      props: [{ subject: "unbound", frame: true }],
    },
    (): undefined => undefined,
  );
  assert.ok(!result.success && result.value !== null);
  assert.equal(result.errors.length, 2);
  assert.equal(result.errors[0]?.value, "missing");
  assert.equal(result.errors[1]?.value, "unbound");
  const shown: IAutoMovieMotionHumanPerformance.IDisplayBatch = result.value(0.5);
  assert.equal(shown.people.length, 1);
  assert.equal(shown.people[0]?.subject, "actor");
  assert.ok(shown.people[0]?.pose);
  assert.deepEqual(shown.props, []);
});

test("keeps authored contact order and reads the closed support at a tied boundary", async () => {
  const { read, frames } = await contactBatch();
  const displayed = read(0.5).people[0]!.contacts!;
  assert.deepEqual(displayed.active.map(({ window }) => window.id), [0, 1]);
  assert.deepEqual(displayed.active.map(({ support }) => support.geometry), [
    supportAt(23),
    supportAt(13),
  ]);
  assert.deepEqual(
    displayed.events.map(({ event }) => [event.type, event.contact.window.id]),
    [["end", 3], ["start", 0], ["start", 2], ["end", 2]],
  );
  assert.deepEqual(displayed.events.map(({ event }) => event.contact.support.geometry), [
    supportAt(33),
    supportAt(23),
    supportAt(23),
    supportAt(23),
  ]);
  assert.deepEqual(frames, [
    { subject: "early", time: 0.5 },
    { subject: "late", time: 0.5 },
    { subject: "ending", time: 0.5 },
  ]);

  frames.length = 0;
  const outside = read(-0.125);
  assert.equal(outside.time, 0);
  assert.deepEqual(outside.people[0]!.contacts, { active: [], events: [] });
  assert.deepEqual(frames, []);
});

test("keeps the enclosing display independent of a nested support seek", async () => {
  let reenter: (() => void) | undefined;
  const { read, frames } = await contactBatch((subject, time) => {
    if (subject === "late" && time === 0.5) {
      const nested = reenter;
      reenter = undefined;
      nested?.();
    }
  });
  const atBoundary = read(0.5);
  const later = read(0.75);
  let nested: IAutoMovieMotionHumanPerformance.IDisplayBatch | undefined;
  reenter = () => {
    nested = read(0.75);
  };
  frames.length = 0;
  assert.deepEqual(read(0.5), atBoundary);
  assert.deepEqual(nested, later);
  assert.deepEqual(frames, [
    { subject: "early", time: 0.5 },
    { subject: "late", time: 0.5 },
    { subject: "late", time: 0.75 },
    { subject: "ending", time: 0.5 },
  ]);
  assert.deepEqual(read(0.75), later);
  assert.deepEqual(read(0.5), atBoundary);
});

test("checks only the selected windows when seeking across sparse contact intervals", async () => {
  const { read, frames } = await contactBatch();
  assert.equal(read.contacts.length, 131);
  let bounds: number = 0;
  // Observe the unchanged film-clock bounds that the prior reader scanned.
  for (const window of read.contacts) {
    const { start, end } = window;
    Object.defineProperties(window, {
      start: {
        enumerable: true,
        get(): number {
          ++bounds;
          return start;
        },
      },
      end: {
        enumerable: true,
        get(): number {
          ++bounds;
          return end;
        },
      },
    });
  }
  for (const [time, expected] of [
    [0.75, [0]],
    [0.125, []],
    [0.5, [0, 1]],
    [0.0625, [68]],
    [0.75, [0]],
  ] as const) {
    const before: number = bounds;
    const contacts = read(time).people[0]!.contacts!;
    assert.deepEqual(contacts.active.map(({ window }) => window.id), expected);
    // At the tied boundary at most four records can contribute to membership.
    assert.ok(bounds - before <= 8, `read ${bounds - before} contact bounds at ${time} s`);
  }
  // The former reader tested every bound window at each read for membership
  // and boundary: at least both bounds of all 131 windows, which the bound
  // above refuses.
  const before: number = bounds;
  read.contacts.map(({ start, end }) => ({
    active: start <= 0.5 && 0.5 < end,
    boundary: 0.5 === start || 0.5 === end,
  }));
  assert.equal(bounds - before, 2 * 131);
  assert.deepEqual(frames, [
    { subject: "late", time: 0.75 },
    { subject: "early", time: 0.5 },
    { subject: "late", time: 0.5 },
    { subject: "ending", time: 0.5 },
    { subject: "dormant", time: 0.0625 },
    { subject: "late", time: 0.75 },
  ]);
});

interface IFrameRead {
  readonly subject: string;
  readonly time: number;
}

interface IContactBatch {
  readonly read: IAutoMovieMotionHumanPerformance.IDisplayReader;
  readonly frames: IFrameRead[];
}

async function contactBatch(
  onFrame?: (subject: string, time: number) => void,
): Promise<IContactBatch> {
  const frames: IFrameRead[] = [];
  const props: IAutoMovieMotionHumanProp[] = ([
    ["early", 10],
    ["late", 20],
    ["ending", 30],
    ["dormant", 40],
  ] as const).map(([subject, origin]) => prop(subject, origin));
  const { state } = await standingPerformanceState(props);
  const person = state.people[0]!;
  const [placed, ...other] = person.segments;
  for (const segment of other) segment.motion.contacts = [];
  placed!.motion.contacts = [
    window(0.5, 0.875, "late"),
    window(0.25, 0.625, "early"),
    window(0.5, 0.5, "late"),
    window(0.375, 0.5, "ending"),
    ...Array.from({ length: 127 }, (_, i) => window(i / 1_024, i / 1_024 + 1 / 2_048, "dormant")),
  ];
  const read: IAutoMovieMotionHumanPerformance.IDisplayReader = requireMotionValue(prepareHumanDisplayBatch(
    state,
    2,
    { people: [{ subject: person.performer.subject, contacts: true }] },
    (): undefined => undefined,
  ));
  frames.length = 0;
  return { read, frames };

  function prop(subject: string, origin: number): IAutoMovieMotionHumanProp {
    const rotation = { x: 0, y: 0, z: 0, w: 1 };
    return {
      subject,
      fixed: false,
      frame: { position: { x: origin, y: 0, z: 0 }, rotation },
      points: { spot: { point: { x: 1, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } } },
      motion(time: number): IAutoMovieRigidTransform {
        frames.push({ subject, time });
        onFrame?.(subject, time);
        return { position: { x: origin + 4 * time, y: 0, z: 0 }, rotation };
      },
    };
  }
}

function window(start: number, end: number, subject: string): IAutoMovieMotionHumanPreparedContact {
  return {
    part: "leftLowerLeg",
    kind: "bear",
    start,
    end,
    support: { kind: "prop", subject, point: "spot" },
  };
}

function supportAt(x: number): IAutoMovieMotionHumanPerformance.INormal {
  return { type: "normal", point: { x, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
}
