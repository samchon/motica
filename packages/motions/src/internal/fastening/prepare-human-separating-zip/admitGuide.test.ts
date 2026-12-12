import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import type { IZipSlider } from "./IZipSlider";
import { admitGuide } from "./admitGuide";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const HALF: number = Math.SQRT1_2;
const DEG: number = Math.PI / 180;
const RIGID: number = AutoMovieEngineFilmTolerance.RIGID;
const SITE: number = AutoMovieEngineFilmTolerance.SITE;

// A 6 mm circular mouth at (0.1, 0.2, 0.3), a quarter turn about +X: its +Y
// normal points along +Z, so the guide runs down -Z to a seat 20 mm below.
const AT: IAutoMovieVector3 = { x: 0.1, y: 0.2, z: 0.3 };
const FACING: IAutoMovieRigidTransform["rotation"] = { x: HALF, y: 0, z: 0, w: HALF };
const MOUTH: IAutoMovieAffordance = testAffordance("mouth", "circular-aperture", AT, FACING, {
  radius: 0.006,
});
const SEAT: IAutoMovieAffordance = testAffordance(
  "seat",
  "socket",
  { ...AT, z: AT.z - 0.02 },
  FACING,
);
const DOCK: IAutoMovieAffordance = testAffordance("dock", "socket", AT, FACING, {
  rides: "pull",
});
// The pin slides in along -Z, the pull out along +Z.
const PIN: IZipSlider = {
  site: testAffordance("pin", "slider", AT, { x: 0, y: HALF, z: 0, w: HALF }, {
    travel: 0.02,
    parts: ["pin-body"],
  }),
  travel: 0.02,
  axis: { x: 0, y: 0, z: -1 },
};
const PULL: IZipSlider = {
  site: testAffordance("pull", "slider", AT, { x: 0, y: -HALF, z: 0, w: HALF }, {
    travel: 0.3,
    parts: ["pull-body"],
  }),
  travel: 0.3,
  axis: { x: 0, y: 0, z: 1 },
};
// An 8 by 8 by 10 mm pin standing on the mouth, its far corners 5.66 mm out.
const BODY: IAutoMoviePhysicalShapeBox = {
  id: "pin-body",
  kind: "box",
  material: "metal",
  halfExtents: { x: 0.004, y: 0.004, z: 0.005 },
  transform: { position: { ...AT, z: AT.z + 0.005 }, rotation: ORIGIN.rotation },
};
const CORNER: number = Math.hypot(0.004, 0.004);
const IDS = { mouth: "mouth", seat: "seat", dock: "dock" } as IAutoMovieMotionHumanHand.ISeparatingZip<string>;

interface IGuide {
  mouth?: IAutoMovieAffordance;
  seat?: IAutoMovieAffordance;
  dock?: IAutoMovieAffordance;
  shapes?: IAutoMoviePhysicalShape[];
  insert?: IZipSlider;
  draw?: IZipSlider;
}

function admit(guide: IGuide = {}): ReturnType<typeof admitGuide> {
  const insert: IZipSlider = guide.insert ?? PIN;
  const draw: IZipSlider = guide.draw ?? PULL;
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: {
      subject: "jacket",
      frame: ORIGIN,
      points: {},
      affordances: [
        guide.mouth ?? MOUTH,
        guide.seat ?? SEAT,
        guide.dock ?? DOCK,
        insert.site,
        draw.site,
      ],
      shapes: guide.shapes ?? [BODY],
    },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
  };
  return admitGuide(reader, IDS, insert, draw);
}

/** A slider along `axis` with the pin's or the pull's site and travel. */
function along(slider: IZipSlider, axis: IAutoMovieVector3, travel: number = slider.travel): IZipSlider {
  return { ...slider, axis, travel };
}

/** A pin lowered `by` along -Z. */
function lowered(by: number): IAutoMoviePhysicalShapeBox {
  return {
    ...BODY,
    transform: {
      ...BODY.transform,
      position: { ...BODY.transform.position, z: BODY.transform.position.z - by },
    },
  };
}

function refused(axis: string, value: (value: unknown) => boolean, run: () => Parameters<typeof readMotionFinding>[0]): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, axis);
  assert.ok(value(error.value));
}

describe("admitGuide", () => {
  test("admits a pin that clears the mouth and seats within its radius", () => {
    requireMotionValue(admit());
  });

  test("refuses a guide without a stationary circular mouth and socket seat", () => {
    const mouths: IAutoMovieAffordance[] = [
      { ...MOUTH, kind: "aperture" },
      { ...MOUTH, radius: undefined },
      { ...MOUTH, radius: 0 },
      { ...MOUTH, rides: "pull" },
      { ...MOUTH, follows: { type: "ratio", id: "pull", ratio: 1 } },
    ];
    for (const mouth of mouths) refused("mouth", (value) => value === "mouth", () => admit({ mouth }));
    const seats: IAutoMovieAffordance[] = [
      { ...SEAT, kind: "surface" },
      { ...SEAT, rides: "pin" },
      { ...SEAT, follows: { type: "ratio", id: "pin", ratio: 1 } },
    ];
    for (const seat of seats) refused("mouth", (value) => value === "mouth", () => admit({ seat }));
  });

  test("docks the pull at the mouth and draws it out within the site attitude", () => {
    // SITE_ATTITUDE is 5 degrees.
    const tilted = (degrees: number): IZipSlider =>
      along(PULL, { x: Math.sin(degrees * DEG), y: 0, z: Math.cos(degrees * DEG) });
    requireMotionValue(admit({ draw: tilted(4) }));
    refused("dock", (value) => value === "dock", () => admit({ draw: tilted(6) }));
    const beside = (by: number): IAutoMovieAffordance =>
      testAffordance("dock", "socket", { ...AT, x: AT.x + by }, FACING, { rides: "pull" });
    requireMotionValue(admit({ dock: beside(SITE - 1e-4) }));
    refused("dock", (value) => value === "dock", () => admit({ dock: beside(SITE + 1e-4) }));
    const docks: IAutoMovieAffordance[] = [
      { ...DOCK, kind: "surface" },
      { ...DOCK, rides: undefined },
      { ...DOCK, rides: "pin" },
      { ...DOCK, follows: { type: "ratio", id: "pull", ratio: 1 } },
    ];
    for (const dock of docks) refused("dock", (value) => value === "dock", () => admit({ dock }));
  });

  test("seats the pin inward toward a bottom below the mouth on its axis", () => {
    const tilted = (degrees: number): IZipSlider =>
      along(PIN, { x: Math.sin(degrees * DEG), y: 0, z: -Math.cos(degrees * DEG) });
    requireMotionValue(admit({ insert: tilted(4) }));
    refused("seat", (value) => value === "seat", () => admit({ insert: tilted(6) }));
    // A bottom no deeper than the film is no seat.
    const deep = (depth: number): IAutoMovieAffordance =>
      testAffordance("seat", "socket", { ...AT, z: AT.z - depth }, FACING);
    refused("seat", (value) => value === "seat", () => admit({ seat: deep(RIGID - 1e-4) }));
    const aside = (by: number): IAutoMovieAffordance =>
      testAffordance("seat", "socket", { x: AT.x + by, y: AT.y, z: AT.z - 0.02 }, FACING);
    requireMotionValue(admit({ seat: aside(RIGID - 1e-4) }));
    refused("seat", (value) => value === "seat", () => admit({ seat: aside(RIGID + 1e-4) }));
  });

  test("bounds the withdrawn and seated pin within the film", () => {
    const bounds = (value: unknown): boolean =>
      typeof value === "object" && value !== null && "withdrawn" in value && "seated" in value;
    // Withdrawn, the pin may sink no more than the film into the mouth; a
    // matching stroke keeps its seated foot on the bottom.
    for (const [by, admitted] of [[RIGID - 1e-4, true], [RIGID + 1e-4, false]] as const) {
      const run: () => ReturnType<typeof admit> = () => admit({ shapes: [lowered(by)], insert: along(PIN, PIN.axis, 0.02 - by) });
      if (admitted) requireMotionValue(run());
      else refused("pin", bounds, run);
    }
    // Seated, the foot must meet the bottom within the film either way.
    for (const [stroke, admitted] of [
      [0.02 + RIGID - 1e-4, true],
      [0.02 + RIGID + 1e-4, false],
      [0.02 - RIGID + 1e-4, true],
      [0.02 - RIGID - 1e-4, false],
    ] as const) {
      const run: () => ReturnType<typeof admit> = () => admit({ insert: along(PIN, PIN.axis, stroke) });
      if (admitted) requireMotionValue(run());
      else refused("pin", bounds, run);
    }
    // The pin's corners may pass the mouth's radius by no more than the film.
    const mouth = (radius: number): IAutoMovieAffordance => ({ ...MOUTH, radius });
    requireMotionValue(admit({ mouth: mouth(CORNER - RIGID + 1e-4) }));
    refused("pin", bounds, () => admit({ mouth: mouth(CORNER - RIGID - 1e-4) }));
  });

  test("refuses a pin without one box collider", () => {
    const sphere: IAutoMoviePhysicalShapeSphere = {
      id: "pin-body",
      kind: "sphere",
      material: "metal",
      radius: 0.004,
      transform: BODY.transform,
    };
    const cap: IAutoMoviePhysicalShapeBox = { ...BODY, id: "pin-cap" };
    const twin: IZipSlider = {
      ...PIN,
      site: { ...PIN.site, parts: ["pin-body", "pin-cap"] },
    };
    for (const guide of [
      { shapes: [] },
      { shapes: [{ ...BODY, id: "pull-body" }] },
      { shapes: [sphere] },
      { shapes: [BODY, cap], insert: twin },
    ] satisfies IGuide[])
      refused("pin", (value) => value === "pin", () => admit(guide));
  });
});
