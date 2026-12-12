import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandFastenButton,
  IAutoMovieMotionHumanHandFastenZip,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import type { IHumanFastenGeometry } from "./IHumanFastenGeometry";
import { prepare } from "./prepare";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const HALF: number = Math.SQRT1_2;
const UPRIGHT: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const OFFSET: number = 0.5;
const TIME: number = 0.25;
const TOUCH: number = 0.001;

// A jacket a quarter turn about +Y, (x, y, z) to (z, y, -x), off the origin.
const JACKET: IAutoMovieRigidTransform = {
  position: { x: 1, y: 0.5, z: -2 },
  rotation: { x: 0, y: HALF, z: 0, w: HALF },
};
// A zipper sliding along its +X, its pull faces 4 mm either side along Z.
const ZIPPER: IAutoMovieAffordance = testAffordance("zipper", "slider", ZERO, UPRIGHT, {
  travel: 0.3,
  reverse: 0.01,
  parts: ["zipper-body"],
});
const FRONT: IAutoMovieAffordance = testAffordance(
  "pullFront",
  "surface",
  { x: 0, y: 0, z: 0.004 },
  { x: HALF, y: 0, z: 0, w: HALF },
  { rides: "zipper" },
);
const BACK: IAutoMovieAffordance = testAffordance(
  "pullBack",
  "surface",
  { x: 0, y: 0, z: -0.004 },
  { x: -HALF, y: 0, z: 0, w: HALF },
  { rides: "zipper" },
);
const ZIP: IAutoMovieMotionHumanHandFastenZip = {
  type: "zip",
  pull: [
    { type: "site", entity: "jacket", site: "pullFront" },
    { type: "site", entity: "jacket", site: "pullBack" },
  ],
  articulation: "zipper",
  travel: 0.25,
};

// A 4 mm round button 13 mm behind a 6 mm hole whose +Y faces world +X.
const HOLE: IAutoMovieAffordance = testAffordance(
  "hole",
  "circular-aperture",
  ZERO,
  { x: 0, y: 0, z: -HALF, w: HALF },
  { radius: 0.006 },
);
const SLIDE: IAutoMovieAffordance = testAffordance("slide", "slider", ZERO, UPRIGHT, {
  travel: 0.026,
  parts: ["button"],
});
const FACE: IAutoMovieAffordance = testAffordance(
  "face",
  "surface",
  { x: -0.013, y: 0.004, z: 0 },
  UPRIGHT,
  { rides: "slide" },
);
const SPHERE: IAutoMoviePhysicalShape = {
  id: "button",
  kind: "sphere",
  material: "plastic",
  radius: 0.004,
  transform: { position: { x: -0.013, y: 0, z: 0 }, rotation: UPRIGHT },
};
const BUTTON: IAutoMovieMotionHumanHandFastenButton = {
  type: "button",
  button: { type: "site", entity: "shirt", site: "face" },
  opening: { type: "site", entity: "shirt", site: "hole" },
};
const ABOVE: IAutoMovieVector3 = { x: -0.013, y: 0.1, z: 0 };

interface IStage {
  context: IAutoMovieMotionHumanActionContext;
  asked: number[];
}

function stage(
  prop: IAutoMovieMotionHumanProp,
  state: Readonly<Record<string, number>> = {},
): IStage {
  const asked: number[] = [];
  const reader: IAutoMovieMotionHumanPropReader = {
    prop,
    frame: (t: number): IAutoMovieRigidTransform => {
      asked.push(t);
      return prop.frame;
    },
    state: (t: number): Readonly<Record<string, number>> => {
      asked.push(t);
      return state;
    },
  };
  return {
    asked,
    context: {
      offset: OFFSET,
      prop: (subject: string): IAutoMovieMotionHumanPropReader => {
        assert.equal(subject, prop.subject);
        return reader;
      },
    } as IAutoMovieMotionHumanActionContext,
  };
}

function prop(
  subject: string,
  frame: IAutoMovieRigidTransform,
  affordances: readonly IAutoMovieAffordance[],
  extra: Partial<IAutoMovieMotionHumanProp> = {},
): IAutoMovieMotionHumanProp {
  return {
    subject,
    frame,
    points: {},
    fixed: true,
    affordances,
    articulate: () => ({ affordances }),
    ...extra,
  };
}

function jacket(
  sites: readonly IAutoMovieAffordance[] = [ZIPPER, FRONT, BACK],
  extra: Partial<IAutoMovieMotionHumanProp> = {},
): IAutoMovieMotionHumanProp {
  return prop("jacket", JACKET, sites, extra);
}

function shirt(
  sites: readonly IAutoMovieAffordance[] = [HOLE, SLIDE, FACE],
  shapes: readonly IAutoMoviePhysicalShape[] = [SPHERE],
): IAutoMovieMotionHumanProp {
  return prop("shirt", ORIGIN, sites, { shapes });
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(
      actual.x - expected.x,
      actual.y - expected.y,
      actual.z - expected.z,
    ) < 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function refusal(
  kind: string,
  axis: string,
  value: (value: unknown) => boolean,
): (error: ReturnType<typeof readMotionFinding>) => boolean {
  return (error: ReturnType<typeof readMotionFinding>): boolean =>
    error.kind === kind &&
    error.axis === axis &&
    value(error.value);
}

function zip(
  value: IStage,
  fastener: IAutoMovieMotionHumanHand.IFastener = ZIP,
  direction: "close" | "open" = "close",
  touch: number = TOUCH,
): ReturnType<typeof prepare> {
  return prepare(value.context, fastener, direction, TIME, ZERO, touch);
}

describe("prepare", () => {
  test("places a zip's pull faces and stroke through the prop frame", () => {
    const at: IStage = stage(jacket(), { zipper: 0.05 });
    const geometry: IHumanFastenGeometry = requireMotionValue(zip(at));
    // The state and frame are read at the action's clock past its offset.
    assert.deepStrictEqual(at.asked, [OFFSET + TIME, OFFSET + TIME]);
    assert.equal(geometry.subject, "jacket");
    assert.equal(geometry.articulation, "zipper");
    assert.equal(geometry.from, 0.05);
    assert.equal(geometry.to, 0.25);
    assert.equal(geometry.thumbSite, "pullFront");
    assert.equal(geometry.indexSite, "pullBack");
    // Both faces start 50 mm along the slider's +X before the frame's turn.
    near(geometry.thumb, { x: 1.004, y: 0.5, z: -2.05 });
    near(geometry.index, { x: 0.996, y: 0.5, z: -2.05 });
    near(geometry.delta, { x: 0, y: 0, z: -0.2 });
    // The thumb's +X is the slider's, turned by the frame.
    near(geometry.forward, { x: 0, y: 0, z: -1 });
  });

  test("runs an unstated zip travel to the stop its direction names", () => {
    const free: IAutoMovieMotionHumanHandFastenZip = {
      type: "zip",
      pull: ZIP.pull,
      articulation: ZIP.articulation,
    };
    assert.equal(requireMotionValue(zip(stage(jacket()), free, "open")).to, 0.3);
    assert.equal(requireMotionValue(zip(stage(jacket()), free, "close")).to, -0.01);
    // A state the prop does not report starts at rest.
    assert.equal(requireMotionValue(zip(stage(jacket()), free, "open")).from, 0);
  });

  test("refuses travels beyond the slider's stops", () => {
    const range = { kind: "range", minimum: -0.01, maximum: 0.3, unit: "m" };
    for (const [travel, state, value] of [
      [0.31, 0, 0.31],
      [-0.02, 0, -0.02],
      [0.2, 0.4, 0.4],
    ] as const) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(zip(stage(jacket(), { zipper: state }), { ...ZIP, travel }));
      assert.ok(refusal("parameter", "fastener.travel", (v) => v === value)(finding));
      assert.deepStrictEqual(finding.feasible, range);
    }
  });

  test("refuses a zip slider that cannot carry the pull", () => {
    const sites = (slider: IAutoMovieAffordance, front: IAutoMovieAffordance = FRONT) =>
      [slider, front, BACK];
    for (const [value, fastener] of [
      [jacket(sites({ ...ZIPPER, kind: "handle" })), ZIP],
      [jacket(sites({ ...ZIPPER, rides: "other" })), ZIP],
      [jacket(sites({ ...ZIPPER, follows: { type: "ratio", id: "other", ratio: 1 } })), ZIP],
      [jacket(sites({ ...ZIPPER, travel: 0 })), ZIP],
      [jacket(sites({ ...ZIPPER, parts: [] })), ZIP],
      [jacket(sites(ZIPPER, { ...FRONT, rides: "other" })), ZIP],
      [jacket(sites(ZIPPER, { ...FRONT, follows: { type: "ratio", id: "zipper", ratio: 1 } })), ZIP],
      [jacket(undefined, { articulate: undefined }), ZIP],
      [jacket(), { ...ZIP, articulation: "missing" }],
    ] as const)
      assert.ok((refusal("affordance", "fastener.articulation", (v) => v === fastener.articulation))(readMotionFinding(
        zip(stage(value), fastener),
      )));
  });

  test("refuses pull faces that do not oppose across a gap on one slider", () => {
    for (const [value, fastener, touch] of [
      [jacket(), { ...ZIP, pull: [ZIP.pull[0], { ...ZIP.pull[1], entity: "other" }] }, TOUCH],
      [jacket(), { ...ZIP, pull: [ZIP.pull[0], ZIP.pull[0]] }, TOUCH],
      [jacket([ZIPPER, FRONT, { ...BACK, rides: undefined }]), ZIP, TOUCH],
      // Both faces turned out along +Z.
      [jacket([ZIPPER, FRONT, { ...BACK, frame: { ...BACK.frame, rotation: FRONT.frame.rotation } }]), ZIP, TOUCH],
      // The 8 mm gap is no wider than the touch.
      [jacket(), ZIP, 0.008],
    ] as const)
      assert.ok((refusal("affordance", "fastener.pull", (v) => v === fastener.pull))(readMotionFinding(
        zip(stage(value), fastener, "close", touch),
      )));
    assert.ok((refusal("affordance", "fastener.pull", (v) => v === "pullFront"))(readMotionFinding(
      zip(stage(jacket()), { ...ZIP, pull: [{ ...ZIP.pull[0], entity: undefined }, ZIP.pull[1]] }),
    )));
    assert.ok((refusal("affordance", "fastener.pull", (v) => v === "jacket"))(readMotionFinding(
      zip(stage(jacket(undefined, { fixed: false })), ZIP),
    )));
  });

  test("places a round button's opposite pole and keeps the hand on its face", () => {
    const geometry: IHumanFastenGeometry = requireMotionValue(prepare(
      stage(shirt()).context,
      BUTTON,
      "close",
      TIME,
      ABOVE,
      TOUCH,
    ));
    assert.equal(geometry.from, 0);
    assert.equal(geometry.to, 0.026);
    assert.equal(geometry.articulation, "slide");
    assert.equal(geometry.thumbSite, "face");
    assert.ok(!("indexSite" in geometry));
    near(geometry.thumb, { x: -0.013, y: 0.004, z: 0 });
    near(geometry.index, { x: -0.013, y: -0.004, z: 0 });
    near(geometry.delta, { x: 0.026, y: 0, z: 0 });
    near(geometry.forward, { x: 1, y: 0, z: 0 });
    // A hand below the working face would press it from inside.
    assert.ok((refusal("affordance", "fastener.button", (v) => v === "face"))(readMotionFinding(
      prepare(stage(shirt()).context, BUTTON, "close", TIME, { ...ABOVE, y: -0.1 }, TOUCH),
    )));
    assert.ok((refusal("affordance", "fastener.opening", (v) => (v as { entity?: string }).entity === "other"))(readMotionFinding(
      prepare(
          stage(shirt()).context,
          { ...BUTTON, opening: { ...BUTTON.opening, entity: "other" } },
          "close",
          TIME,
          ABOVE,
          TOUCH,
        ),
    )));
  });

  test("binds a flat button's named faces to one thin box on its slider", () => {
    // A 6 by 1 by 4 mm box 5 mm up a 20 by 10 mm slot and 5 mm behind it,
    // its slider's +X turned onto the slot's +Z.
    const slot: IAutoMovieAffordance = testAffordance("slot", "aperture", ZERO, UPRIGHT, {
      width: 0.02,
      height: 0.01,
      materialPart: "placket",
    });
    const slide: IAutoMovieAffordance = testAffordance(
      "slide",
      "slider",
      ZERO,
      { x: 0, y: -HALF, z: 0, w: HALF },
      { travel: 0.01, parts: ["button"] },
    );
    const box: IAutoMoviePhysicalShape = {
      id: "button",
      kind: "box",
      material: "plastic",
      halfExtents: { x: 0.003, y: 0.0005, z: 0.002 },
      transform: { position: { x: 0, y: 0.005, z: -0.005 }, rotation: UPRIGHT },
    };
    const top: IAutoMovieAffordance = testAffordance(
      "top",
      "surface",
      { x: 0, y: 0.0055, z: -0.005 },
      UPRIGHT,
      { rides: "slide", materialPart: "button" },
    );
    const bottom: IAutoMovieAffordance = testAffordance(
      "bottom",
      "surface",
      { x: 0, y: 0.0045, z: -0.005 },
      { x: 1, y: 0, z: 0, w: 0 },
      { rides: "slide", materialPart: "button" },
    );
    const flat: IAutoMovieMotionHumanHandFastenButton = {
      type: "button",
      button: { type: "site", entity: "shirt", site: "top" },
      opening: { type: "site", entity: "shirt", site: "slot" },
      opposite: { type: "site", entity: "shirt", site: "bottom" },
    };
    const wrist: IAutoMovieVector3 = { x: 0, y: 0.1, z: -0.005 };
    const geometry: IHumanFastenGeometry = requireMotionValue(prepare(
      stage(shirt([slot, slide, top, bottom], [box])).context,
      flat,
      "close",
      TIME,
      wrist,
      TOUCH,
    ));
    assert.equal(geometry.indexSite, "bottom");
    near(geometry.thumb, { x: 0, y: 0.0055, z: -0.005 });
    near(geometry.index, { x: 0, y: 0.0045, z: -0.005 });
    near(geometry.delta, { x: 0, y: 0, z: 0.01 });
    // One box, thinnest along its local Y, must carry the named faces.
    for (const shapes of [
      [SPHERE],
      [{ ...box, halfExtents: { x: 0.003, y: 0.004, z: 0.002 } }],
      [box, { ...box, id: "button" }],
    ] as IAutoMoviePhysicalShape[][])
      assert.ok((refusal("affordance", "fastener.button", (v) => v === "top"))(readMotionFinding(
        prepare(
            stage(shirt([slot, slide, top, bottom], shapes)).context,
            flat,
            "close",
            TIME,
            wrist,
            TOUCH,
          ),
      )));
  });
});
