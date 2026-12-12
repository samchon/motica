import {
  AutoMovieArchetypeCleaning,
  AutoMovieArchetypeDrinkware,
} from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanHousehold } from "../../daily/AutoMovieMotionHumanHousehold";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { requireArchetypeFixture } from "../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { toolCaseContact } from "./internal/toolCaseContact";

/*
 * The household rows, each with the right hand from quiet standing, the prop
 * first taken up from a bench beside the right hand
 * (`AutoMovieMotionHumanHousehold`):
 *
 * - `household-laundry`: a folded cloth set into a basket on the counter;
 * - `household-dish`: a sponge scrubbed 80 mm across a plate on the counter;
 * - `household-chop`: a knife raised over a board and brought down on it;
 * - `household-medicine`: a cup's lip raised to the mouth, tipped 30 degrees
 *   and lowered;
 * - `household-inhaler`: an inhaler's mouthpiece raised to the mouth, its
 *   canister pressed by the index finger, and lowered;
 * - `household-drop`: a held cup let slip.
 *
 * The counter stands 225 mm below the elbow, as the household family's other
 * rows. The mouth rows state their poses on the performer's own `mouth`
 * region (+Y out of the face, +X to the left, +Z down), so the vessel rides
 * the head. Every case reports the standard everyday verdicts (foot slip and
 * range of motion); the keyed rows report the prop at the pose its decisive
 * event names within 10 mm, and the mouth rows the lip or mouthpiece within
 * 10 mm of the mouth (decision 11's accuracy). The prop's path is drawn as a
 * trail (green).
 * Parameter who: The body.
 * Parameter suffix: The case names' suffix.
 * Returns: The cases.
 */
export function householdActionCases(
  who: FamilyCaseKit.IBody,
  suffix: string,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  const m = who.body.measure;
  const bench: number = m.shoulderHeight - m.upperArm - 0.15;
  const counter: number = m.shoulderHeight - m.upperArm - 0.225;
  const shelf: IAutoMovieVector3 = { x: -0.25, y: bench, z: 0.3 };
  const mouth: IAutoMovieMotionFrameTarget = { type: "site", site: "mouth" };
  const cup = (): IAutoMovieMotionHumanProp =>
    AutoMovieMotionHumanObject.prop(
      "item",
      requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ kind: "cup" })),
      {
        at: shelf,
        yaw: 0,
      },
    );
  const rows: IHouseholdRow[] = [
    {
      row: "laundry",
      prop: AutoMovieMotionHumanObject.prop(
        "item",
        requireArchetypeFixture(AutoMovieArchetypeCleaning.create({ kind: "cloth" })),
        { at: shelf, yaw: 0 },
      ),
      handle: "grip",
      decisive: "loaded",
      plan: () => {
        // The cloth's `face` points down out of its underside, so the frame
        // it seats on is the basket's floor turned the same way.
        const receiving: IAutoMovieMotionFrameTargetWorld = {
          type: "world",
          transform: {
            position: { x: -0.15, y: counter + 0.05, z: 0.4 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(180),
          },
        };
        return {
          check: { kind: "pose", pose: receiving.transform },
          chain: (c) =>
            c.play({
              name: "loadLaundry",
              template: AutoMovieMotionHumanHousehold.loadLaundry,
              params: {
                bundle: "item",
                side: "right",
                baseSite: "face",
                receiving,
                approachSeconds: 0.8,
                dwellSeconds: 0.3,
                retractSeconds: 0.6,
              },
            }),
        };
      },
    },
    {
      row: "dish",
      prop: AutoMovieMotionHumanObject.prop(
        "item",
        requireArchetypeFixture(AutoMovieArchetypeCleaning.create({ kind: "sponge" })),
        { at: shelf, yaw: 0 },
      ),
      handle: "grip",
      decisive: "scrubStart",
      plan: () => {
        const dish: IAutoMovieMotionFrameTargetWorld = world({ x: -0.15, y: counter + 0.02, z: 0.35 });
        const contact: IAutoMovieRigidTransform = at(0, 0, -0.04, IDENTITY);
        return {
          check: { kind: "pose", pose: compose(dish.transform, contact) },
          chain: (c) =>
            c.play({
              name: "washDish",
              template: AutoMovieMotionHumanHousehold.washDish,
              params: {
                sponge: "item",
                side: "right",
                dish,
                contact,
                far: at(0, 0, 0.04, IDENTITY),
                clear: at(0, 0.05, -0.04, IDENTITY),
                approachSeconds: 0.7,
                outSeconds: 0.4,
                backSeconds: 0.4,
                liftSeconds: 0.5,
              },
            }),
        };
      },
    },
    {
      row: "chop",
      prop: held("item", shelf, 0.28, 0.012, LAID),
      handle: "grip",
      decisive: "cut",
      plan: () => {
        const board: IAutoMovieMotionFrameTargetWorld = world({ x: -0.12, y: counter + 0.02, z: 0.22 });
        const cut: IAutoMovieRigidTransform = at(0, 0.012, 0.02, LAID);
        return {
          check: { kind: "pose", pose: compose(board.transform, cut) },
          chain: (c) =>
            c.play({
              name: "chopOnBoard",
              template: AutoMovieMotionHumanHousehold.chopOnBoard,
              params: {
                knife: "item",
                side: "right",
                board,
                raised: at(0, 0.1, 0, LAID),
                cut,
                clear: at(0, 0.04, 0.02, LAID),
                raiseSeconds: 0.5,
                cutSeconds: 0.25,
                liftSeconds: 0.35,
              },
            }),
        };
      },
    },
    {
      row: "medicine",
      prop: cup(),
      handle: "body",
      decisive: "tipped",
      plan: (prop) => {
        // The rim across from the named lip, the side that faces the mouth
        // when the right hand holds the cup's body from its right.
        const named: IAutoMovieVector3 = site(prop, "lip");
        const lip: IAutoMovieVector3 = { x: named.x, y: named.y, z: -named.z };
        return {
          check: { kind: "mouth", point: lip },
          chain: (c) =>
            c.play({
              name: "takeMedicine",
              template: AutoMovieMotionHumanHousehold.takeMedicine,
              params: {
                cup: "item",
                side: "right",
                mouth,
                atLips: atMouth(lip, 0),
                tipped: atMouth(lip, 30),
                lowered: lowered(lip),
                raiseSeconds: 0.8,
                tipSeconds: 0.4,
                dwellSeconds: 0.5,
                lowerSeconds: 0.7,
              },
            }),
        };
      },
    },
    {
      row: "inhaler",
      prop: held("item", shelf, 0.09, 0.015, IDENTITY),
      handle: "grip",
      decisive: "actuated",
      plan: (prop) => {
        const piece: IAutoMovieVector3 = site(prop, "mouthpiece");
        return {
          check: { kind: "mouth", point: piece },
          chain: (c) =>
            c.play({
              name: "useInhaler",
              template: AutoMovieMotionHumanHousehold.useInhaler,
              params: {
                inhaler: "item",
                side: "right",
                mouth,
                sealed: atMouth(piece, 0),
                lowered: lowered(piece),
                press: { type: "pose", digit: "index", flexion: [20, 15, 5] },
                raiseSeconds: 0.8,
                pressSeconds: 0.25,
                releaseSeconds: 0.3,
                lowerSeconds: 0.7,
              },
            }),
        };
      },
    },
    {
      row: "drop",
      prop: cup(),
      handle: "body",
      decisive: "dropped",
      plan: () => ({
        check: undefined,
        chain: (c) =>
          c.play({
            name: "dropObject",
            template: AutoMovieMotionHumanHousehold.dropObject,
            params: { prop: "item", side: "right", holdSeconds: 0.4, openSeconds: 0.45 },
          }),
      }),
    },
  ];
  const region = who.body.surfaces.regions.mouth;
  const mouthAt: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace> =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      region,
    );
  for (const { row, prop, handle, decisive, plan } of rows) {
    const name: string = `household-${row}${suffix}`;
    const planned: IHouseholdPlanned = plan(prop);
    const performance: IAutoMovieMotionHumanPerformance.IView | null = FamilyCaseKit.attempt(out, name, () =>
      FamilyCaseKit.perform(
        "household",
        [{ subject: "a", body: who.body }],
        planned.chain(
          AutoMovieMotionHumanChain.subject("a")
            .play({ name: "stand", template: AutoMovieMotionHumanEveryday.stand, params: { hold: 0.3 } })
            .play({
              name: "pickUp",
              template: AutoMovieMotionHumanHandling.pickUp,
              params: { prop: "item", handle, hand: "right" },
            }),
        ).node,
        [prop],
      ),
    );
    if (performance === null) continue;
    const frameOf = performance.prop("item");
    const path: IAutoMovieVector3[] = [];
    for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 24) path.push(frameOf(t).position);
    const time: number = FamilyCaseKit.event(performance, decisive);
    const verdicts: IMotionCaptureCase.IVerdict[] = [
      ...everydayVerdicts.standard(performance, "a", who.body),
    ];
    const check: IHouseholdCheck | undefined = planned.check;
    if (check?.kind === "pose")
      verdicts.push(
        everydayVerdicts.within(
          `prop at its pose at ${decisive}`,
          AutoMovieEngineVector3.distance(frameOf(time).position, check.pose.position),
          0.01,
          "mm",
        ),
      );
    else if (check?.kind === "mouth") {
      const frame: IAutoMovieRigidTransform = frameOf(time);
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, check.point),
      );
      const lips: IAutoMovieVector3 = mouthAt(
        performance.bones("a")(time)[AutoMovieEngineBoneIndex[region.bone]]!,
      ).point;
      verdicts.push(
        everydayVerdicts.within(
          `prop at the mouth at ${decisive}`,
          AutoMovieEngineVector3.distance(point, lips),
          0.01,
          "mm",
        ),
      );
    }
    out.push({
      name,
      times: FamilyCaseKit.times(performance, 0.25, [[time, decisive]]),
      performers: [FamilyCaseKit.figure(performance, who.man)],
      trails: [{ color: 0x40a040, points: path }],
      boxes: [
        {
          centre: { x: -0.2, y: counter / 2, z: 0.55 },
          half: { x: 0.35, y: counter / 2, z: 0.25 },
          color: 0x9aa4b0,
        },
      ],
      verdicts,
    });
  }
  return out;
}

/*
 * One household row: its name, its prop, the handle the right hand takes, the
 * event that decides it, and its plan for the prop.
 */
interface IHouseholdRow {
  row: string;
  prop: IAutoMovieMotionHumanProp;
  handle: string;
  decisive: string;
  plan: (prop: IAutoMovieMotionHumanProp) => IHouseholdPlanned;
}

/*
 * A row's action appended to a chain, and what its decisive event is checked
 * against.
 */
interface IHouseholdPlanned {
  check: IHouseholdCheck | undefined;
  chain: (chain: AutoMovieMotionHumanChain) => AutoMovieMotionHumanChain;
}

/*
 * The decisive check: the prop's frame at a world pose, or a point of the prop
 * at the performer's mouth.
 */
type IHouseholdCheck =
  | { kind: "pose"; pose: IAutoMovieRigidTransform }
  | { kind: "mouth"; point: IAutoMovieVector3 };

const IDENTITY: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();

/*
 * A long prop laid level, its +Y ahead: a quarter turn about x.
 */
const LAID: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
  90,
);

/*
 * An upright prop in the mouth's frame, its -Z side toward the face and its
 * -X side, where the right hand holds it, on the performer's right: a quarter
 * turn about x, which takes its +Y up (the frame's -Z) and its -Z to the
 * frame's -Y.
 */
const UPRIGHT_AT_MOUTH: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
  -90,
);

/*
 * How far an inhaler's mouthpiece juts past its canister, metres.
 */
const MOUTHPIECE: number = 0.03;

/*
 * How far out of the mouth's skin point a lip or mouthpiece rests, metres:
 * on the lips, not in them.
 */
const ON_LIPS: number = 0.005;

/*
 * A prop's point, by its affordance id, in the prop's frame.
 */
function site(prop: IAutoMovieMotionHumanProp, id: string): IAutoMovieVector3 {
  const found = prop.affordances?.find((a) => a.id === id);
  if (found === undefined) throw new Error(`The prop has no ${id}`);
  return found.frame.translation;
}

/*
 * The pose in the mouth's frame that sets a prop's point on the mouth, the
 * prop upright and its top tipped `tip` degrees toward the face.
 */
function atMouth(point: IAutoMovieVector3, tip: number): IAutoMovieRigidTransform {
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-tip),
    UPRIGHT_AT_MOUTH,
  );
  return {
    position: AutoMovieEngineVector3.subtract(
      { x: 0, y: ON_LIPS, z: 0 },
      AutoMovieEngineQuaternion.rotateVector(rotation, point),
    ),
    rotation,
  };
}

/*
 * The upright prop lowered to the chest, 25 cm below and 15 cm ahead of the
 * mouth.
 */
function lowered(point: IAutoMovieVector3): IAutoMovieRigidTransform {
  const pose: IAutoMovieRigidTransform = atMouth(point, 0);
  return {
    ...pose,
    position: AutoMovieEngineVector3.add(pose.position, {
      x: 0,
      y: 0.15,
      z: 0.25,
    }),
  };
}

/*
 * A rigid pose at authored coordinates, metres.
 */
function at(x: number, y: number, z: number, rotation: IAutoMovieQuaternion): IAutoMovieRigidTransform {
  return { position: { x, y, z }, rotation };
}

/*
 * A level world frame target.
 */
function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
  return { type: "world", transform: { position, rotation: IDENTITY } };
}

/*
 * A pose in a frame, in world.
 */
function compose(frame: IAutoMovieRigidTransform, pose: IAutoMovieRigidTransform): IAutoMovieRigidTransform {
  return {
    position: AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(frame.rotation, pose.position),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(frame.rotation, pose.rotation),
  };
}

/*
 * A slim held prop: a capsule `length` long along its +Y and `radius` thick,
 * its `base` at its root, its `grip` on its right side (-X) at its middle and
 * its `mouthpiece` low on its -Z side, jutting `MOUTHPIECE` past the body as an
 * inhaler's does, lying on the bench at `position`
 * turned by `rotation`.
 */
function held(
  subject: string,
  position: IAutoMovieVector3,
  length: number,
  radius: number,
  rotation: IAutoMovieQuaternion,
): IAutoMovieMotionHumanProp {
  const x: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  return {
    subject,
    frame: { position, rotation },
    points: {},
    shapes: [
      {
        id: "body",
        material: "wood",
        transform: {
          position: { x: 0, y: length / 2, z: 0 },
          rotation: IDENTITY,
        },
        kind: "capsule",
        radius,
        halfLength: Math.max(0, length / 2 - radius),
      },
    ],
    affordances: [
      toolCaseContact(
        "base",
        "surface",
        { x: 0, y: 0, z: 0 },
        { x: 0, y: -1, z: 0 },
        x,
      ),
      toolCaseContact(
        "mouthpiece",
        "surface",
        { x: 0, y: radius, z: -radius - MOUTHPIECE },
        { x: 0, y: 0, z: -1 },
        x,
      ),
      toolCaseContact(
        "grip",
        "handle",
        { x: -radius, y: length / 2, z: 0 },
        { x: -1, y: 0, z: 0 },
        y,
        { grip: "power", aperture: 2 * radius, length: Math.min(0.1, length) },
      ),
    ],
  };
}
