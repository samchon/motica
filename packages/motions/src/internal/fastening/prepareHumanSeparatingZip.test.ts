import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../test/motions/testAffordance";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { prepareHumanSeparatingZip } from "./prepareHumanSeparatingZip";

type Instant = "start" | "first" | "transfer" | "finish";

const HALF: number = Math.SQRT1_2;
const OFFSET: number = 0.5;
const TIMES: Readonly<Record<Instant, number>> = {
  start: 0,
  first: 0.25,
  transfer: 0.75,
  finish: 1,
};
const END: number = 1.25;

// A 6 mm mouth at (0.1, 0.2, 0.3) facing +Z over a seat 20 mm below; the pin
// slides 20 mm in along -Z and the pull 300 mm out along +Z.
const AT: IAutoMovieVector3 = { x: 0.1, y: 0.2, z: 0.3 };
const FACING: IAutoMovieQuaternion = { x: HALF, y: 0, z: 0, w: HALF };
const PIN: IAutoMovieAffordance = testAffordance(
  "pin",
  "slider",
  AT,
  { x: 0, y: HALF, z: 0, w: HALF },
  { travel: 0.02, parts: ["pin-body"] },
);
const PULL: IAutoMovieAffordance = testAffordance(
  "pull",
  "slider",
  AT,
  { x: 0, y: -HALF, z: 0, w: HALF },
  { travel: 0.3, parts: ["pull-body"] },
);
const SITES: IAutoMovieAffordance[] = [
  testAffordance("mouth", "circular-aperture", AT, FACING, { radius: 0.006 }),
  testAffordance("seat", "socket", { ...AT, z: AT.z - 0.02 }, FACING),
  testAffordance("dock", "socket", AT, FACING, { rides: "pull" }),
  PIN,
  PULL,
];
const BODY: IAutoMoviePhysicalShapeBox = {
  id: "pin-body",
  kind: "box",
  material: "metal",
  halfExtents: { x: 0.004, y: 0.004, z: 0.005 },
  transform: { position: { ...AT, z: AT.z + 0.005 }, rotation: ORIGIN.rotation },
};

function face(site: string, entity: string = "jacket"): IAutoMovieMotionFrameTargetSite {
  return { type: "site", entity, site };
}

function phases(
  times: Readonly<Record<Instant, number>> = TIMES,
  end: number = END,
): IAutoMovieMotionHumanPhases<Instant> {
  return {
    end,
    time: (instant: Instant): number => times[instant],
  } as IAutoMovieMotionHumanPhases<Instant>;
}

const ZIP: IAutoMovieMotionHumanHand.ISeparatingZip<Instant> = {
  phases: phases(),
  side: "right",
  pull: { pull: [face("pullFront"), face("pullBack")], articulation: "pull" },
  pin: { pull: [face("pinFront"), face("pinBack")], articulation: "pin" },
  mouth: "mouth",
  seat: "seat",
  dock: "dock",
  direction: "close",
  start: "start",
  first: "first",
  transfer: "transfer",
  finish: "finish",
};

interface IScene {
  holds?: Partial<Record<"left" | "right", string>>;
  sites?: IAutoMovieAffordance[];
  prop?: Partial<IAutoMovieMotionHumanProp>;
  // The displayed slider travels at the first contact and at the transfer.
  contact?: Readonly<Record<string, number>>;
  transfer?: Readonly<Record<string, number>>;
}

function context(scene: IScene): IAutoMovieMotionHumanActionContext {
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: {
      subject: "jacket",
      frame: ORIGIN,
      points: {},
      fixed: true,
      affordances: scene.sites ?? SITES,
      shapes: [BODY],
      articulate: (): IAutoMovieMotionHumanProp.IPosed => ({ affordances: SITES }),
      ...scene.prop,
    },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    state: (t: number): Readonly<Record<string, number>> =>
      t === OFFSET + TIMES.first
        ? (scene.contact ?? {})
        : t === OFFSET + TIMES.transfer
          ? (scene.transfer ?? scene.contact ?? {})
          : {},
  };
  return {
    offset: OFFSET,
    entry: { holds: scene.holds ?? {} },
    prop: (subject: string): IAutoMovieMotionHumanPropReader => {
      assert.equal(subject, "jacket");
      return reader;
    },
  } as IAutoMovieMotionHumanActionContext;
}

function zip(
  scene: IScene = {},
  props: Partial<IAutoMovieMotionHumanHand.ISeparatingZip<Instant>> = {},
): ReturnType<typeof prepareHumanSeparatingZip<Instant>> {
  return prepareHumanSeparatingZip(context(scene), { ...ZIP, ...props });
}

function refused(axis: string, value: (value: unknown) => boolean, result: ReturnType<typeof zip>): void {
  const error = readMotionFinding(result);
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, axis);
  assert.ok(value(error.value));
}

describe("prepareHumanSeparatingZip", () => {
  test("refuses strokes out of order or outside the action", () => {
    for (const [times, end] of [
      [{ ...TIMES, start: -0.1 }, END],
      [{ ...TIMES, first: TIMES.start }, END],
      [{ ...TIMES, transfer: TIMES.first }, END],
      [{ ...TIMES, finish: TIMES.transfer }, END],
      [TIMES, TIMES.finish - 0.05],
    ] as const) {
      const error = readMotionFinding(zip({}, { phases: phases(times, end) }));
      assert.equal(error.kind, "parameter");
      assert.equal(error.axis, "times");
      assert.deepStrictEqual(error.value, [times.start, times.first, times.transfer, times.finish]);
    }
  });

  test("refuses a hand that already holds something", () => {
    for (const holds of [{ left: "cup" }, { right: "cup" }]) {
      refused("side", (value) => value === holds, zip({ holds }));
    }
  });

  test("refuses faces that are not all on one fixed fixture", () => {
    refused("pull", (value) => value === undefined,
      zip({}, { pull: { ...ZIP.pull, pull: [{ type: "site", site: "pullFront" }, face("pullBack")] } }),
    );
    refused("pull", (value) => value === "jacket",
      zip({}, { pin: { ...ZIP.pin, pull: [face("pinFront"), face("pinBack", "cloak")] } }),
    );
    refused("pull", (value) => value === "jacket",
      zip({}, { pull: { ...ZIP.pull, pull: [face("pullFront"), face("pullBack", "cloak")] } }),
    );
    refused("pull", (value) => value === "jacket", zip({ prop: { fixed: false } }));
  });

  test("refuses one slider for both parts, and reads each through its checks", () => {
    refused("pin", (value) => value === "pull",
      zip({}, { pin: { ...ZIP.pin, articulation: "pull" } }),
    );
    refused("fastener.articulation", (value) => value === "pin",
      zip({ sites: SITES.map((site) => (site.id === "pin" ? { ...PIN, reverse: 0.001 } : site)) }),
    );
    refused("mouth", (value) => value === "mouth",
      zip({ sites: SITES.filter((site) => site.id !== "mouth") }),
    );
  });

  test("refuses a displayed state the strokes cannot start from", () => {
    const state = (value: Record<string, number>) => (actual: unknown): boolean => {
      assert.deepStrictEqual(actual, value);
      return true;
    };
    // Closing starts with both parts at their open stops, the pull waiting
    // until the transfer.
    refused("fastener.state", state({ pin: 0.01, pull: 0, atTransfer: 0 }),
      zip({ contact: { pin: 0.01 }, transfer: {} }),
    );
    refused("fastener.state", state({ pin: 0, pull: 0.01, atTransfer: 0.01 }),
      zip({ contact: { pull: 0.01 } }),
    );
    refused("fastener.state", state({ pin: 0, pull: 0, atTransfer: 0.01 }),
      zip({ contact: {}, transfer: { pull: 0.01 } }),
    );
    // Opening starts from a seated pin and a drawn pull, the pin waiting
    // until the transfer.
    const open: Partial<IAutoMovieMotionHumanHand.ISeparatingZip<Instant>> = { direction: "open" };
    for (const [contact, transfer, refusal] of [
      [{ pin: 0.019, pull: 0.1 }, undefined, { pin: 0.019, pull: 0.1, atTransfer: 0.019 }],
      [{ pin: 0.02, pull: 0 }, undefined, { pin: 0.02, pull: 0, atTransfer: 0.02 }],
      [{ pin: 0.02, pull: 0.31 }, undefined, { pin: 0.02, pull: 0.31, atTransfer: 0.02 }],
      [{ pin: 0.02, pull: 0.1 }, { pin: 0.019 }, { pin: 0.02, pull: 0.1, atTransfer: 0.019 }],
    ] as const)
      refused("fastener.state", state(refusal),
        zip({ contact, ...(transfer === undefined ? {} : { transfer }) }, open),
      );
  });
});
