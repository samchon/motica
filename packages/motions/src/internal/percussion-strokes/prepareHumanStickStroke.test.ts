import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanVariation,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanStickStroke } from "./prepareHumanStickStroke";
import { PERCUSSION_STROKE_HEIGHT } from "./PERCUSSION_STROKE_HEIGHT";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { AutoMovieMotionHumanInstrumentStroke } from "../../authoring/AutoMovieMotionHumanInstrumentStroke";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { testAffordance } from "../test/motions/testAffordance";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const IDENTITY: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

/** A prop whose sites are its affordances, each normal along the site's +Y. */
function prop(
  subject: string,
  affordances: readonly IAutoMovieAffordance[],
  frame: IAutoMovieRigidTransform,
  fixed: boolean,
): IAutoMovieMotionHumanProp {
  const points: Record<string, IAutoMovieMotionHumanProp.IPointsEntry> = {};
  for (const { id, frame: local } of affordances)
    points[id] = {
      point: local.translation,
      normal: AutoMovieEngineQuaternion.rotateVector(local.rotation, { x: 0, y: 1, z: 0 }),
    };
  return { subject, frame, points, affordances, ...(fixed ? { fixed: true } : {}) };
}

/** A right-held stick over a drum whose head lies ahead of and below the hand. */
async function stage(options: { fixed?: boolean; tilt?: number } = {}) {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const hand: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(motionActionContext(body, {}), {
    target: { type: "link", link: "rightHand" },
  })(0)).position;
  const drum: IAutoMovieMotionHumanProp = prop(
    "drum",
    [testAffordance("head", "surface", { x: 0, y: 0, z: 0 })],
    {
      position: AutoMovieEngineVector3.add(hand, { x: 0, y: -0.15, z: 0.25 }),
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(options.tilt ?? 0),
    },
    options.fixed ?? true,
  );
  const stick: IAutoMovieMotionHumanProp = prop(
    "stick",
    [testAffordance("grip", "handle", { x: 0, y: 0, z: 0 }), testAffordance("face", "surface", { x: 0, y: 0, z: 0.3 })],
    IDENTITY,
    false,
  );
  return motionActionContext(body, {}, { holds: { right: "stick" }, carried: { right: IDENTITY }, props: [stick, drum] });
}

function stroke(
  context: Awaited<ReturnType<typeof stage>>,
  hand: AutoMovieHumanSide = "right",
  height: IAutoMovieMotionHumanVariation.IRange = PERCUSSION_STROKE_HEIGHT,
): ReturnType<typeof prepareHumanStickStroke> {
  return prepareHumanStickStroke(context, { hand, stick: "stick", prop: "drum", site: "head", axis: "drum", height });
}

function fixedHeight(metres: number): IAutoMovieMotionHumanVariation.IRange {
  return { ...PERCUSSION_STROKE_HEIGHT, novice: metres, elite: metres, scatter: [0, 0] };
}

test("reports a missing drum before scheduling a stroke", async (): Promise<void> => {
  const context: Awaited<ReturnType<typeof stage>> = await stage();
  const result: ReturnType<typeof prepareHumanStickStroke> = prepareHumanStickStroke(context, {
    hand: "right",
    stick: "stick",
    prop: "absent",
    site: "head",
    axis: "drum",
    height: PERCUSSION_STROKE_HEIGHT,
  });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.path, "drum");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, context.offset);
});

test("delivers and rebounds over equal clearances, and raises and recovers over equal travels", async () => {
  const { phases }: AutoMovieMotionHumanInstrumentStroke.IStickStrokePlan = requireMotionValue(stroke(await stage()));
  const ready: number = phases.time("ready");
  const contact: number = phases.time("contact1");
  const recover: number = phases.time("recover");
  assert.ok(0 < ready && ready < contact && contact < recover && recover < phases.end);
  assert.ok(Math.abs(contact - ready - (recover - contact)) < 1e-12);
  assert.ok(Math.abs(ready - phases.time("raise") - (phases.end - recover)) < 1e-12);
  assert.equal(phases.uses?.[0]?.key, PERCUSSION_STROKE_HEIGHT.key);
});

test("lengthens the strike spans for a higher stroke", async () => {
  const context = await stage();
  function span(metres: number): number {
    const { phases }: AutoMovieMotionHumanInstrumentStroke.IStickStrokePlan = requireMotionValue(stroke(context, "right", fixedHeight(metres)));
    return phases.time("contact1") - phases.time("ready");
  }
  assert.ok(span(0.15) < span(0.3));
});

test("refuses a non-positive height, the free hand, a tilted head and a portable drum", async () => {
  const context = await stage();
  function assertAxis(result: ReturnType<typeof stroke>, name: string): void {
    assert.equal(result.success, false);
    assert.ok(result.errors.some((error: IAutoMovieMotionError): boolean => error.axis === name));
  }
  assertAxis(stroke(context, "right", fixedHeight(0)), "height");
  assertAxis(stroke(context, "left"), "stick");
  const tilted = await stage({ tilt: 30 });
  assertAxis(stroke(tilted), "drum");
  const portable = await stage({ fixed: false });
  assertAxis(stroke(portable), "drum");
});
