import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCyclingHelmet } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanObject,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireArchetypeFixture } from "../test/requireArchetypeFixture";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";
import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { prepareHumanGripChoice } from "./motionHumanGripChoice";

/** The workbench's height, metres. */
const BENCH: number = 0.9;

/** The carton's lift after its shared carry, metres. */
const LIFT: number = 0.06;

/** The carton's width, height and depth, metres. */
const SIZE: IAutoMovieVector3 = { x: 0.43, y: 0.33, z: 0.36 };

/** A side handle's offset out of its wall, radius and half length, metres. */
const HANDLE = { offset: 0.065, radius: 0.018, halfLength: 0.11 } as const;

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

/**
 * A 43 × 33 × 36 cm carton with a round power handle out of each side wall at
 * half height, its bar along the depth. The handle mounts lie beyond the
 * hand's breadth at the bar's ends and are left out.
 */
function carton(): IAutoMovieMotionHumanObject.IModel {
  const y: number = SIZE.y / 2;
  const along: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  const affordances: IAutoMovieAffordance[] = [];
  const shapes: IAutoMoviePhysicalShape[] = [
    {
      id: "box",
      kind: "box",
      material: "paper",
      halfExtents: AutoMovieEngineVector3.scale(SIZE, 0.5),
      transform: { position: { x: 0, y, z: 0 }, rotation: IDENTITY },
    },
  ];
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    const center: IAutoMovieVector3 = {
      x: sign * (SIZE.x / 2 + HANDLE.offset),
      y,
      z: 0,
    };
    // Contact +Y faces out of the wall and +X runs along the bar.
    const out: IAutoMovieVector3 = { x: sign, y: 0, z: 0 };
    affordances.push({
      id,
      kind: "handle",
      symmetry: "round",
      extent: null,
      grip: "power",
      aperture: HANDLE.radius * 2,
      length: HANDLE.halfLength * 2,
      frame: {
        translation: center,
        rotation: AutoMovieEngineMath.quaternionFromBasis(
          along,
          out,
          AutoMovieEngineVector3.cross(along, out),
        ),
        scale: { x: 1, y: 1, z: 1 },
      },
    });
    // A capsule's own axis is +Y; a quarter turn about +X lays it along +Z.
    shapes.push({
      id: `${id}-handle`,
      kind: "capsule",
      material: "paper",
      radius: HANDLE.radius,
      halfLength: HANDLE.halfLength,
      transform: {
        position: center,
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90),
      },
    });
  }
  return { affordances, shapes: () => shapes };
}

/** The carton's motion up by the lift and about up by a turn, degrees. */
function carried(turn: number): IAutoMovieRigidTransform {
  return {
    position: { x: 0, y: LIFT, z: 0 },
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(turn),
  };
}

/** The world axis of a prop's bar affordance. */
function barAxis(prop: IAutoMovieMotionHumanProp, site: string): IAutoMovieVector3 {
  const affordance: IAutoMovieAffordance = prop.affordances!.find(
    (a: IAutoMovieAffordance): boolean => a.id === site,
  )!;
  return AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(prop.frame.rotation, affordance.frame.rotation),
    { x: 1, y: 0, z: 0 },
  );
}

/** A world direction in the frame of a wrist rotation. */
function inWrist(
  rotation: IAutoMovieQuaternion,
  direction: IAutoMovieVector3,
): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(rotation),
    direction,
  );
}

describe("motionHumanGripChoice", () => {
  const at: IAutoMovieVector3 = { x: 0.57, y: 0, z: 0 };
  const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "carton",
    carton(),
    { at: { x: 0, y: BENCH, z: 0.394 }, yaw: 1.5 },
  );

  test("takes a carried bar by its other end where the declared end cannot turn there", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { at, props: [prop] },
    );
    const axis: IAutoMovieVector3 = barAxis(prop, "left");
    // The bar's axis in the chosen right wrist's frame: a turn about the bar
    // keeps it, a tilt moves it by less than a quarter turn, and the other
    // end reverses it.
    const chosen = (rides?: readonly IAutoMovieRigidTransform[]): IAutoMovieVector3 =>
      inWrist(
        requireMotionValue(prepareHumanGripChoice(context, {
          prop: "carton",
          site: "left",
          side: "right",
          time: 0,
          ...(rides === undefined ? {} : { rides }),
        })).wrist.rotation,
        axis,
      );
    const declared: IAutoMovieVector3 = chosen();
    // No later placement is the same as an empty list of them.
    assert.deepEqual(chosen([]), declared);
    // The carton's own lift after a shared carry leaves the declared end's
    // hand turn unmade, so the bar runs through the hand the other way.
    assert.ok(AutoMovieEngineVector3.dot(chosen([carried(0)]), declared) < 0);
    // Turned a quarter turn as it lifts, the declared end makes the carry.
    assert.ok(AutoMovieEngineVector3.dot(chosen([carried(90)]), declared) > 0);
  });

  test("shows the chosen end on the performed wrist of a grip carried by its stage", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const axis: IAutoMovieVector3 = barAxis(prop, "left");
    const displayed = (ride?: IAutoMovieRigidTransform): IAutoMovieVector3 => {
      const performance: AutoMovieMotionHumanPerformance =
        new AutoMovieMotionHumanPerformance({
          seed: "grip-carried-end",
          performers: [
            {
              subject: "actor",
              body,
              at,
              yaw: 0,
              proficiency: { type: "level", level: "trained" },
            },
          ],
          props: [prop],
          composition: AutoMovieMotionHumanChain.subject("actor").play({
            name: "takeCarton",
            params: {},
            template: (action) => {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "close" | "carry"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(action, {
                phases: [
                  { name: "approach", length: 0.6, fixed: true, event: false },
                  { name: "close", length: 0.5, fixed: true, event: false },
                  { name: "carry", length: 0.4, fixed: true, event: false },
                ],
              }));
              return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(action, {
                phases,
                base: AutoMovieMotionHumanBase.entered(action, { phases }),
                parts: [
                  requireMotionValue(AutoMovieMotionHumanGrip.on(action, {
                    phases,
                    time: "close",
                    side: "right",
                    target: { type: "site", entity: "carton", site: "left" },
                    stages:
                      ride === undefined
                        ? []
                        : [
                            {
                              type: "goal",
                              start: "carry",
                              goal: {
                                effector: { type: "held", prop: "carton" },
                                target: {
                                  type: "world",
                                  transform: AutoMovieEngineRigidTransform.prepareCompose(ride)(
                                    prop.frame,
                                  ),
                                },
                              },
                            },
                          ],
                  })),
                ],
              }));
            },
          }).node,
        });
      // The wrist at the closure, before any carry moves it.
      const wrist = performance
        .preparePerformer("actor")
        .prepareBones(["rightHand"])(0.6)[AutoMovieEngineBoneIndex.rightHand]!;
      return inWrist(wrist.worldRotation, axis);
    };
    const free: IAutoMovieVector3 = displayed();
    assert.ok(AutoMovieEngineVector3.dot(free, displayed(carried(0))) < 0);
    assert.ok(AutoMovieEngineVector3.dot(free, displayed(carried(90))) > 0);
  });

  test("takes the hand the arm shows for a grasp the wrist holds only nearly", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // At 0.45 m and -30 degrees the helmet's left wall asks the left wrist
    // some two degrees past its range; at 0.6 m and -15 degrees it holds.
    for (const [x, yaw, holds] of [
      [0.45, -30, false],
      [0.6, -15, true],
    ] as const) {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          props: [
            AutoMovieMotionHumanObject.prop(
              "helmet",
              requireArchetypeFixture(AutoMovieArchetypeCyclingHelmet.create({ id: "helmet" })),
              { at: { x, y: 0.9, z: 0.0458 }, yaw },
            ),
          ],
        },
      );
      const helmet: ReturnType<typeof context.prop> = context.prop("helmet");
      const target: IAutoMovieMotionHumanGrasp.ITarget =
        requireMotionValue(prepareHumanGraspTargetModel(helmet.prop, "hold", context.offset))
          .at(helmet.frame(context.offset));
      const asked: IAutoMovieMotionHumanHand.IWrist = prepareHumanGraspHand(body, "left")(
        target,
        0,
      );
      const taken: IAutoMovieMotionHumanHand.IWrist = requireMotionValue(prepareHumanGripChoice(context, {
        prop: "helmet",
        site: "hold",
        side: "left",
        time: 0,
      })).wrist;
      const turned: number = degrees(asked.rotation, taken.rotation);
      if (holds) assert.ok(turned <= 1e-6, `held grasp turned ${turned} degrees`);
      else
        assert.ok(
          turned > 1 && turned <= AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
          `shown grasp turned ${turned} degrees`,
        );
      // Either way the grasp stays on its site.
      assert.ok(
        AutoMovieEngineVector3.distance(asked.point, taken.point) <=
          AutoMovieEngineFilmTolerance.SITE,
      );
      // The arm fitted to the taken wrist shows it to a hundredth of a degree.
      const bones = preparePoseBones(body, ["leftHand"])(
        prepareResolveHumanPosture(body)({
          ...context.entry.posture,
          limbs: {
            ...context.entry.posture.limbs,
            leftArm: {
              point: taken.point,
              rotation: taken.rotation,
              bend: AutoMovieMotionHumanBend.prepareHang(body, "left")(context.entry.posture),
              planted: true,
            },
          },
        }).pose,
      );
      const off: number = degrees(
        bones[AutoMovieEngineBoneIndex.leftHand]!.worldRotation,
        taken.rotation,
      );
      assert.ok(off <= 0.01, `the arm shows the taken grasp ${off} degrees off`);
    }
  });

  test("limits palm-cleared fixed-wrist early return to footwear heel pinches", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const wallModel = (
      siteId: string,
      wearSocket: boolean,
    ): IAutoMovieMotionHumanObject.IModel => {
      const along: IAutoMovieVector3 = { x: 0, y: -1, z: 0 };
      const out: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
      const shapes: IAutoMoviePhysicalShape[] = [
        {
          id: "upper",
          kind: "box",
          material: "leather",
          halfExtents: { x: 0.006, y: 0.0225, z: 0.182 },
          transform: { position: { x: 0.0675, y: 0.0345, z: 0 }, rotation: IDENTITY },
        },
        {
          id: "sole",
          kind: "box",
          material: "rubber",
          halfExtents: { x: 0.0735, y: 0.006, z: 0.182 },
          transform: { position: { x: 0, y: 0.006, z: 0 }, rotation: IDENTITY },
        },
        {
          id: "heel",
          kind: "box",
          material: "leather",
          halfExtents: { x: 0.0615, y: 0.0225, z: 0.006 },
          transform: { position: { x: 0, y: 0.0345, z: -0.176 }, rotation: IDENTITY },
        },
      ];
      const affordances: IAutoMovieAffordance[] = [
        {
          id: siteId,
          kind: "handle",
          symmetry: "none",
          extent: null,
          grip: "precision",
          aperture: 0.012,
          frame: {
            translation: { x: 0.0675, y: 0.057, z: -0.155 },
            rotation: AutoMovieEngineMath.quaternionFromBasis(
              along,
              out,
              AutoMovieEngineVector3.cross(along, out),
            ),
            scale: { x: 1, y: 1, z: 1 },
          },
        },
        ...(wearSocket
          ? [
              {
                id: "wear",
                kind: "socket" as const,
                symmetry: "none" as const,
                extent: null,
                frame: {
                  translation: { x: 0, y: 0.02, z: 0 },
                  rotation: IDENTITY,
                  scale: { x: 1, y: 1, z: 1 },
                },
              },
            ]
          : []),
      ];
      return { affordances, shapes: () => shapes };
    };
    const choose = (siteId: string, wearSocket: boolean) => {
      const wallProp = AutoMovieMotionHumanObject.prop(
        "item",
        wallModel(siteId, wearSocket),
        { at: { x: 0.15, y: 0.9, z: 0.35 }, yaw: 0 },
      );
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        { props: [wallProp] },
      );
      return requireMotionValue(prepareHumanGripChoice(context, {
        prop: "item",
        site: siteId,
        side: "left",
        time: 0,
      }));
    };
    assert.equal(choose("heelLeft", true).fixedWrist, true);
    assert.equal(choose("edge", false).fixedWrist, undefined);
  });
});

function degrees(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  return (AutoMovieEngineQuaternion.angle(a, b) * 180) / Math.PI;
}
