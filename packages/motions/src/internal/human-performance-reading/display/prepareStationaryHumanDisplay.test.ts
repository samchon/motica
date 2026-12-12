import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { prepareHumanRootTrack } from "../../prepared-tracks/prepareHumanRootTrack";
import { composeHumanSegment } from "../../part-composition/composeHumanSegment";
import {
  prepareFindSettledHumanSegment,
} from "../../action-placement/prepareFindSettledHumanSegment";
import {
  prepareReadHumanFrame,
} from "../../frame-composition/prepareReadHumanFrame";
import {
  prepareStationaryHumanDisplay,
} from "./prepareStationaryHumanDisplay";
import {
  prepareStationaryHumanMaterial,
} from "../../material-contact/geometry/prepareStationaryHumanMaterial";
import { standingPerformanceState } from "../../test/motions/standingPerformanceState";
import { preparedMotion } from "../../test/motions/preparedMotion";

/* Read two finite pairs from a shared placement of each performer. */
function verifyStationaryMaterial(person: Person): void {
  const source: Person = spheres(person);
  let reads: number = 0;
  const a: IAutoMovieMotionHumanPreparedPosture = posture(() => {
    ++reads;
    return source.initial;
  });
  const b: IAutoMovieMotionHumanPreparedPosture = posture(() => {
    ++reads;
    return {
      ...source.initial,
      root: { ...source.initial.root, x: source.initial.root.x + 0.205 },
    };
  });
  const first: Person = placed(source, [a]);
  const second: Person = placed(
    { ...source, performer: { ...source.performer, subject: "partner" } },
    [b],
  );
  const sites = BONES.map((bone: AutoMovieHumanoidBone) => ({
    first: site(bone, 1),
    second: site(bone, -1),
  }));
  const window: IAutoMovieMotionHumanActionPlan.IDisplayedInterval = {
    start: 2.5,
    end: 3.25,
  };
  const contacts = prepareStationaryHumanMaterial(first, second, sites, 0.01)(
    window,
  );
  assert.ok(reads === 2 &&
      contacts?.length === 2 &&
      contacts.every(
        ({ first, second }) =>
          nclose(first.clearance, 0.005) &&
          nclose(second.clearance, 0.005) &&
          vclose(first.point, { x: -0.1, y: 0, z: 0 }, 1e-4) &&
          vclose(second.point, { x: 0.1, y: 0, z: 0 }, 1e-4),
      ), "two clearances and two material pairs from one pose per performer");
  const wrong = {
    ...sites[0]!,
    second: { ...sites[0]!.second, point: { x: 0.1, y: 0, z: 0 } },
  };
  assert.ok(prepareStationaryHumanMaterial(first, second, [wrong], 0.01)(window) ===
      undefined, "the exterior point must lie on the finite receiving region");
  const moves: Person = placed(second, [b, excursion()]);
  const before: number = reads;
  assert.ok(prepareStationaryHumanMaterial(first, moves, sites, 0.01)(window) ===
      undefined && reads === before, "a moving partner cannot certify retained contacts or require a pose read");
}

type Person = IAutoMovieMotionHumanSegment.IPerson;

function posture(
  read: (t: number) => IAutoMovieMotionHumanPosture,
): IAutoMovieMotionHumanPreparedPosture {
  return {
    type: "posture",
    name: "hold",
    slot: 0,
    over: false,
    start: 0,
    end: 2,
    channels: ["root"],
    driven: ["root"],
    read,
    still: { start: 0.5, end: 1.5 },
  };
}

function excursion(): IAutoMovieMotionHumanPreparedTrack {
  return prepareHumanRootTrack({
    start: 0,
    end: 2,
    blend: "add",
    position: [
      { type: "stop", time: 0.5, value: { x: 0, y: 0, z: 0 } },
      { type: "stop", time: 1, value: { x: 0.15, y: 0, z: 0 } },
      { type: "stop", time: 1.25, value: { x: 0, y: 0, z: 0 } },
    ],
    rotation: [
      { type: "stop", time: 0, value: AutoMovieEngineQuaternion.identity() },
      { type: "stop", time: 2, value: AutoMovieEngineQuaternion.identity() },
    ],
  });
}

/* Place the synthetic tracks using the actual compositor and entry selector. */
function placed(
  source: Person,
  tracks: readonly IAutoMovieMotionHumanPreparedTrack[],
  next?: number,
): Person {
  const motion: IAutoMovieMotionHumanPrepared = {
    ...preparedMotion.of(tracks),
    end: 2,
  };
  const first: IAutoMovieMotionHumanSegment = {
    ...source.segments[0]!,
    index: 0,
    entry: 0,
    offset: 2,
    entryTime: 2,
    end: 4,
    motion,
  };
  const segments: IAutoMovieMotionHumanSegment[] = [first];
  if (next !== undefined)
    segments.push({
      ...first,
      index: 1,
      entry: 1,
      offset: next,
      entryTime: next,
      end: next + 2,
    });
  const person: Person = {
    ...source,
    segments,
    // These synthetic holds have their own placed clock, without any added motion.
    idle: undefined,
    entered: prepareFindSettledHumanSegment(segments),
  };
  for (const segment of segments)
    segment.composed = composeHumanSegment(person, segment);
  return person;
}

const BONES: readonly AutoMovieHumanoidBone[] = ["hips", "spine"];

/* Keep the real rig and give each sampled bone a sphere centred at its joint. */
function spheres(source: Person): Person {
  const segments: IAutoMovieMotionHumanColliders.ISegment[] = BONES.map(
    (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanColliders.ISegment => ({
      bone,
      offset: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
      shapes: [
        {
          kind: "sphere",
          id: bone,
          material: "skin",
          radius: 0.1,
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      ],
    }),
  );
  return {
    ...source,
    performer: {
      ...source.performer,
      body: { ...source.performer.body, colliders: { bones: BONES, segments } },
    },
  };
}

function site(
  bone: AutoMovieHumanoidBone,
  side: number,
): IAutoMovieHumanoidSurfaces.IFrame {
  return {
    bone,
    point: { x: side * 0.1, y: 0, z: 0 },
    normal: { x: side, y: 0, z: 0 },
    radius: 0.01,
  };
}

/**
 * Certify the whole displayed window from a placed hold.
 *
 * Scenarios:
 *
 * 1. An interior interval of a translated hold reads just one pose. A window
 *    that includes either a moving prefix or the hold's excluded end fails.
 * 2. The first action's held end certifies up to, but excluding, a new entry.
 *    Provisional placement cannot certify the same interval.
 * 3. A native root track moves between equal endpoints and remains visible.
 *    Its excursion prevents a certificate even over a still posture track.
 * 4. A post-composition writer or an overlay defeats the same certificate.
 * 5. Two opposed sphere pairs give finite points and clearance from one pose
 *    per performer. An off-region witness and a moving partner fail admission.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the placement, half-open hold, held endpoint and writers the case covers, including the finite witnesses and failed region admission.
 * @evidence contracts/development/testing.md#behavioral-verification Demands hips on the composed person's requested interval and observes a moving root on the same display reader. It counts pose reads while resolving two material pairs.
 * @evidence contracts/development/testing.md#independent-expectations The film offset is 2 s, a second entry wins from 5 s, and the native track keys are 0, 0.15 and 0 metres of lateral travel. Two 0.1 m spheres 0.205 m apart have a 0.005 m gap and their witnesses lie 0.1 m along the line of centres within 0.1 mm, allowing for the iterative witness.
 */
describe("prepareStationaryHumanDisplay", () => {
  test("certifies a held window from one pose and refuses moving, written or overlaid displays", async () => {
    const { state } = await standingPerformanceState();
    const source: Person = state.people[0]!;
    let reads: number = 0;
    const still: IAutoMovieMotionHumanPreparedPosture = posture((t) => {
      ++reads;
      const root: IAutoMovieVector3 = source.initial.root;
      return {
        ...source.initial,
        root: { ...root, x: root.x + Math.max(0, 0.5 - t) / 10 },
      };
    });
    const person: Person = placed(source, [still], 5);
    const display: ReturnType<typeof prepareStationaryHumanDisplay> = prepareStationaryHumanDisplay(
      person,
      ["hips"],
    );
    const known: IAutoMovieResolvedBones | undefined = display({ start: 2.5, end: 3.25 })?.();
    assert.ok(known?.[AutoMovieEngineBoneIndex.hips] !== undefined && reads === 1, "one pose on the proven window");
    assert.ok(display({ start: 2.25, end: 3.25 }) === undefined &&
        display({ start: 2.5, end: 3.5 }) === undefined &&
        reads === 1, "both window boundaries must be covered");
    assert.ok(display({ start: 4, end: 4.75 }) !== undefined &&
        display({ start: 4, end: 5 }) === undefined, "the held final pose ends at the next entry");
    const provisional: ReturnType<typeof prepareStationaryHumanDisplay> = prepareStationaryHumanDisplay(
      {
        ...person,
        entered: undefined,
      },
    );
    assert.ok(provisional({ start: 2.5, end: 3.25 }) === undefined, "unsettled placement supplies no certificate");

    const moving: Person = placed(source, [still, excursion()]);
    const frame: ReturnType<typeof prepareReadHumanFrame> = prepareReadHumanFrame(
      moving,
    );
    const x = (t: number): number => frame(t).pose.root!.translation.x;
    assert.ok(nclose(x(2.5), x(3.25)) && nclose(x(3) - x(2.5), 0.15), "equal endpoints preserve the native root excursion between them");
    assert.ok(prepareStationaryHumanDisplay(moving)({ start: 2.5, end: 3.25 }) ===
        undefined, "a still base cannot certify the moving display");
    const written: Person = placed(source, [
      {
        ...still,
        placed: (t, pose) => ({
          ...pose,
          root: {
            ...pose.root!,
            translation: { ...pose.root!.translation, x: t },
          },
        }),
      },
    ]);
    const writtenFrame: ReturnType<typeof prepareReadHumanFrame> = prepareReadHumanFrame(
      written,
    );
    assert.ok(nclose(writtenFrame(3.25).pose.root!.translation.x, 1.25) &&
        prepareStationaryHumanDisplay(written)({ start: 2.5, end: 3.25 }) ===
          undefined, "the last writer overrides the still posture");
    const over: Person = placed(
      {
        ...source,
        overlays: [{ ...moving.segments[0]!, entry: 2, channels: ["root"] }],
      },
      [still],
    );
    assert.ok(prepareStationaryHumanDisplay(over)({ start: 2.5, end: 3.25 }) === undefined, "an overlapping overlay owns more than the still posture");
    verifyStationaryMaterial(source);
  });
});
