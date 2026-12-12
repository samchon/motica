import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieAffordanceCoupling,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandFastenButton,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTether,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { UP } from "../../reference-frames/UP";
import type { IHumanTurningButton } from "./IHumanTurningButton";
import { prepare } from "./prepare";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const HALF: number = Math.SQRT1_2;
const OFFSET: number = 0.5;
const TIME: number = 0.25;
const FILM: number = OFFSET + TIME;
const TOUCH: number = 0.001;
const ACROSS: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

// A coat a quarter turn about +Y, (x, y, z) to (z, y, -x), off the origin.
const COAT: IAutoMovieRigidTransform = {
  position: { x: 1, y: 0.5, z: -2 },
  rotation: { x: 0, y: HALF, z: 0, w: HALF },
};

// A 20 by 10 mm slot on the coat at (0.1, 0.2, 0.3), a quarter turn about
// +Z, (x, y, z) to (-y, x, z), pierced along +Z. In the slot's frame a 6 by
// 1 by 4 mm toggle stands 5 mm up the slot and 5 mm behind it, its broad
// faces across the slot's height. Its hinge turns it about +Z through its
// centre, and its slider carries the hinge along +Z.
const SLOT: IAutoMovieAffordance = testAffordance(
  "slot",
  "aperture",
  { x: 0.1, y: 0.2, z: 0.3 },
  { x: 0, y: 0, z: HALF, w: HALF },
  { width: 0.02, height: 0.01, materialPart: "placket" },
);
const PIVOT: IAutoMovieVector3 = { x: 0.095, y: 0.2, z: 0.295 };
const SLIDER: IAutoMovieAffordance = testAffordance(
  "slider",
  "slider",
  PIVOT,
  // The slot's turn after a quarter turn about -Y: +X along +Z.
  { x: 0.5, y: -0.5, z: 0.5, w: 0.5 },
  { travel: 0.01, reverse: 0.002 },
);
const HINGE: IAutoMovieAffordance = testAffordance(
  "hinge",
  "hinge",
  PIVOT,
  // A third of a turn about (1, 1, 1): +Y along +Z.
  { x: 0.5, y: 0.5, z: 0.5, w: 0.5 },
  { rides: "slider", travel: 90, parts: ["toggle"] },
);
const BOX: IAutoMoviePhysicalShapeBox = {
  id: "toggle",
  kind: "box",
  material: "plastic",
  halfExtents: { x: 0.003, y: 0.0005, z: 0.002 },
  transform: { position: PIVOT, rotation: SLOT.frame.rotation },
};
// The broad faces, 0.5 mm either side of the centre along the coat's X.
const THUMB: IAutoMovieAffordance = testAffordance(
  "thumb",
  "surface",
  { x: 0.0945, y: 0.2, z: 0.295 },
  SLOT.frame.rotation,
  { rides: "hinge", materialPart: "toggle" },
);
const INDEX: IAutoMovieAffordance = testAffordance(
  "index",
  "surface",
  { x: 0.0955, y: 0.2, z: 0.295 },
  // The slot's turn after a half turn about +X: +Y along the coat's +X.
  { x: HALF, y: HALF, z: 0, w: 0 },
  { rides: "hinge", materialPart: "toggle" },
);
const SITES: IAutoMovieAffordance[] = [SLOT, SLIDER, HINGE, THUMB, INDEX];

const THUMB_SITE: IAutoMovieMotionFrameTargetSite = {
  type: "site",
  entity: "coat",
  site: "thumb",
};
const INDEX_SITE: IAutoMovieMotionFrameTargetSite = { ...THUMB_SITE, site: "index" };
const SLOT_SITE: IAutoMovieMotionFrameTargetSite = { ...THUMB_SITE, site: "slot" };
const FASTENER: IAutoMovieMotionHumanHandFastenButton = {
  type: "button",
  button: THUMB_SITE,
  opposite: INDEX_SITE,
  opening: SLOT_SITE,
};
const TURN: IAutoMovieMotionHumanHandFastenButton.ITurn = {
  hinge: "hinge",
  open: 0,
  closed: 90,
};

/** A thumb face pose: its point, outward normal and +X in the world. */
interface IPose {
  position: IAutoMovieVector3;
  normal: IAutoMovieVector3;
  across: IAutoMovieVector3;
}

// The thumb face at rest, turned 45 degrees 5 mm along, turned 90 degrees
// 10 mm along, and back at 0 degrees past the slider's 2 mm reverse stop.
const REST: IPose = {
  position: { x: 1.295, y: 0.7, z: -2.0945 },
  normal: { x: 0, y: 0, z: 1 },
  across: { x: 0, y: 1, z: 0 },
};
const HALFWAY: IPose = {
  position: { x: 1.3, y: 0.7 - 0.0005 * HALF, z: -2.095 + 0.0005 * HALF },
  normal: { x: 0, y: -HALF, z: HALF },
  across: { x: 0, y: HALF, z: HALF },
};
const CLOSED: IPose = {
  position: { x: 1.305, y: 0.6995, z: -2.095 },
  normal: { x: 0, y: -1, z: 0 },
  across: { x: 0, y: 0, z: 1 },
};
const OPENED: IPose = { ...REST, position: { x: 1.293, y: 0.7, z: -2.0945 } };

/** The point `distance` out along a pose's normal. */
function out(pose: IPose, distance: number): IAutoMovieVector3 {
  return {
    x: pose.position.x + pose.normal.x * distance,
    y: pose.position.y + pose.normal.y * distance,
    z: pose.position.z + pose.normal.z * distance,
  };
}

interface IScene {
  sites?: IAutoMovieAffordance[];
  shapes?: IAutoMoviePhysicalShape[];
  prop?: Partial<IAutoMovieMotionHumanProp>;
  state?: Readonly<Record<string, number>>;
}

interface ICall {
  fastener: IAutoMovieMotionHumanHandFastenButton;
  turn: IAutoMovieMotionHumanHandFastenButton.ITurn;
  direction: "close" | "open";
  wrist: IAutoMovieVector3;
  touch: number;
}

/** A fixed coat read only at the action's film time. */
function context(scene: IScene): IAutoMovieMotionHumanActionContext {
  const prop: IAutoMovieMotionHumanProp = {
    subject: "coat",
    frame: COAT,
    points: {},
    fixed: true,
    affordances: scene.sites ?? SITES,
    shapes: scene.shapes ?? [BOX],
    articulate: (): IAutoMovieMotionHumanProp.IPosed => ({ affordances: SITES }),
    ...scene.prop,
  };
  const reader: IAutoMovieMotionHumanPropReader = {
    prop,
    frame: (t: number): IAutoMovieRigidTransform => {
      assert.equal(t, FILM);
      return COAT;
    },
    state: (t: number): Readonly<Record<string, number>> => {
      assert.equal(t, FILM);
      return scene.state ?? {};
    },
  };
  return {
    offset: OFFSET,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => {
      assert.equal(subject, "coat");
      return reader;
    },
  } as IAutoMovieMotionHumanActionContext;
}

function turning(scene: IScene = {}, call: Partial<ICall> = {}): ReturnType<typeof prepare> {
  return prepare(
    context(scene),
    call.fastener ?? FASTENER,
    call.turn ?? TURN,
    call.direction ?? "close",
    TIME,
    call.wrist ?? out(REST, 0.1),
    call.touch ?? TOUCH,
  );
}

/** The coat's sites with each changed site in place of its namesake. */
function swap(...changed: IAutoMovieAffordance[]): IAutoMovieAffordance[] {
  return SITES.map(
    (site: IAutoMovieAffordance): IAutoMovieAffordance =>
      changed.find((other: IAutoMovieAffordance): boolean => other.id === site.id) ?? site,
  );
}

function ratio(id: string): IAutoMovieAffordanceCoupling {
  return { type: "ratio", id, ratio: 1 };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) < 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function posed(actual: IAutoMovieRigidTransform, expected: IPose): void {
  near(actual.position, expected.position);
  near(AutoMovieEngineQuaternion.rotateVector(actual.rotation, UP), expected.normal);
  near(AutoMovieEngineQuaternion.rotateVector(actual.rotation, ACROSS), expected.across);
}

function refused(axis: string, value: unknown, run: () => Parameters<typeof readMotionFinding>[0]): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, axis);
  assert.equal(error.value, value);
}

describe("prepare", () => {
  test("turns and slides the thumb face from rest to the closed pose", () => {
    const button: IHumanTurningButton = requireMotionValue(turning());
    assert.deepStrictEqual(
      [button.subject, button.slider, button.hinge],
      ["coat", "slider", "hinge"],
    );
    assert.deepStrictEqual(
      [button.from, button.to, button.angleFrom, button.angleTo],
      [0, 0.01, 0, 90],
    );
    assert.equal(button.thumb, THUMB_SITE);
    assert.equal(button.index, INDEX_SITE);
    // The index face 1 mm behind the thumb face, in the thumb face's frame.
    near(button.indexLocal, { x: 0, y: -0.001, z: 0 });
    posed(button.first, REST);
    posed(button.frame(0.5), HALFWAY);
    posed(button.last, CLOSED);
  });

  test("opens from the displayed closed state past the slider's reverse stop", () => {
    const button: IHumanTurningButton = requireMotionValue(turning(
      { state: { slider: 0.01, hinge: 90 } },
      { direction: "open", wrist: out(CLOSED, 0.1) },
    ));
    assert.deepStrictEqual(
      [button.from, button.to, button.angleFrom, button.angleTo],
      [0.01, -0.002, 90, 0],
    );
    posed(button.first, CLOSED);
    posed(button.last, OPENED);
  });

  test("refuses a fastener without two faces on one prop", () => {
    const fasteners: IAutoMovieMotionHumanHandFastenButton[] = [
      { ...FASTENER, button: { type: "site", site: "thumb" } },
      { type: "button", button: THUMB_SITE, opening: SLOT_SITE },
      { ...FASTENER, opposite: { ...INDEX_SITE, entity: "cloak" } },
      { ...FASTENER, opposite: THUMB_SITE },
    ];
    for (const fastener of fasteners)
      refused("fastener.button", fastener, () => turning({}, { fastener }));
  });

  test("refuses a hinge without an independent fixed-frame slider", () => {
    const scenes: IScene[] = [
      { sites: swap({ ...HINGE, kind: "slider" }) },
      { sites: swap({ ...HINGE, follows: ratio("slider") }) },
      { sites: swap({ ...HINGE, rides: undefined }) },
      { sites: swap({ ...HINGE, rides: "slot" }) },
      { sites: swap({ ...SLIDER, rides: "slot" }) },
      { sites: swap({ ...SLIDER, follows: ratio("slot") }) },
      { sites: swap({ ...SLIDER, travel: undefined }) },
      { sites: swap({ ...SLIDER, travel: 0 }) },
      // No other site may follow the hinge or the slider.
      { sites: [...SITES, testAffordance("dial", "hinge", PIVOT, undefined, { follows: ratio("hinge") })] },
      { sites: [...SITES, testAffordance("bead", "slider", PIVOT, undefined, { follows: ratio("slider") })] },
      // The coat must articulate by authored state alone, standing still.
      { prop: { articulate: undefined } },
      { prop: { poseAt: (): IAutoMovieMotionHumanProp.IPosed => ({ affordances: SITES }) } },
      { prop: { point: () => () => undefined } },
      { prop: { held: {} as IAutoMovieMotionHumanProp.IHeld } },
      { prop: { tracks: [{} as IAutoMovieMotionHumanProp.ITrack] } },
      { prop: { tethers: [{} as IAutoMovieMotionHumanTether] } },
    ];
    for (const scene of scenes) refused("fastener.button", "hinge", () => turning(scene));
  });

  test("refuses a hinge that does not own one flat box", () => {
    const sphere: IAutoMoviePhysicalShapeSphere = {
      id: "toggle",
      kind: "sphere",
      material: "plastic",
      radius: 0.003,
      transform: BOX.transform,
    };
    const scenes: IScene[] = [
      { sites: swap({ ...HINGE, parts: undefined }) },
      { sites: swap({ ...HINGE, parts: ["toggle", "placket"] }) },
      { sites: swap({ ...HINGE, parts: ["missing"] }) },
      { shapes: [sphere] },
      // The box's Y must be its thinnest half extent, and positive.
      { shapes: [{ ...BOX, halfExtents: { x: 0.003, y: 0.002, z: 0.002 } }] },
      { shapes: [{ ...BOX, halfExtents: { x: 0.003, y: 0, z: 0.002 } }] },
      // No other site may claim the box.
      { sites: swap({ ...SLIDER, parts: ["toggle"] }) },
    ];
    for (const scene of scenes) refused("fastener.button", "hinge", () => turning(scene));
  });

  test("refuses an opening that is not a stationary aperture in its own placket", () => {
    refused("fastener.opening", "slot", () =>
      turning({}, { fastener: { ...FASTENER, opening: { ...SLOT_SITE, entity: "cloak" } } }),
    );
    const slots: IAutoMovieAffordance[] = [
      { ...SLOT, kind: "surface" },
      { ...SLOT, width: undefined },
      { ...SLOT, width: 0 },
      { ...SLOT, height: undefined },
      { ...SLOT, height: 0 },
      { ...SLOT, materialPart: undefined },
      { ...SLOT, rides: "slider" },
      { ...SLOT, follows: ratio("cuff") },
    ];
    for (const slot of slots)
      refused("fastener.opening", "slot", () => turning({ sites: swap(slot) }));
    // No site may claim the placket.
    refused("fastener.opening", "slot", () =>
      turning({ sites: swap({ ...SLIDER, parts: ["placket"] }) }),
    );
  });

  test("refuses a displayed state or a button angle beyond the stops", () => {
    const states: readonly Readonly<Record<string, number>>[] = [
      { slider: 0.02 },
      { slider: -0.003 },
      { hinge: 120 },
      { hinge: -1 },
    ];
    for (const state of states)
      refused("fastener.button", "hinge", () => turning({ state }));
    for (const turn of [
      { ...TURN, closed: 95 },
      { ...TURN, open: -5 },
    ]) {
      const error: ReturnType<typeof readMotionFinding> = readMotionFinding(turning({}, { turn }));
      assert.equal(error.kind, "parameter");
      assert.equal(error.axis, "fastener.turn");
      assert.equal(error.value, turn);
      assert.deepStrictEqual(error.feasible, {
        kind: "range",
        minimum: 0,
        maximum: 90,
        unit: "deg",
      });
    }
  });

  test("refuses a thumb face that does not face the approaching hand", () => {
    // The wrist 100 mm out from the face clears a 99 mm touch but not 101.
    requireMotionValue(turning({}, { touch: 0.099 }));
    refused("fastener.button", "thumb", () => turning({}, { touch: 0.101 }));
    refused("fastener.button", "thumb", () => turning({}, { wrist: out(REST, -0.1) }));
  });

  test("refuses the prop, sites, faces and passage its steps reject", () => {
    refused("fastener.button", "coat", () => turning({ prop: { fixed: false } }));
    refused("fastener.turn", "missing", () =>
      turning({}, { turn: { ...TURN, hinge: "missing" } }),
    );
    // An index face turned out with the thumb face.
    refused("fastener.button", "index", () =>
      turning({ sites: swap({ ...INDEX, frame: { ...INDEX.frame, rotation: THUMB.frame.rotation } }) }),
    );
    // A slot 1 mm wide is too narrow for the turning toggle.
    refused("fastener.opening", "slot", () => turning({ sites: swap({ ...SLOT, width: 0.001 }) }));
  });
});
