import assert from "node:assert/strict";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMovieRigidTransform,
  IAutoMovieSoftBodyResolvedAnchor,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionCloth } from "../../../../../index";

/** Shared pinned patch, capsule and public plan readers for exchange tests. */
export namespace ClothCapsuleExchangeFixture {
  /** Place the capsule poles through the displayed entity link and shape. */
  export function poles(plan: IPlan, t: number): readonly [IAutoMovieVector3, IAutoMovieVector3] {
    const shape = plan.prop.entity.bodies[0]!.shapes[0]!;
    if (shape.kind !== "capsule") throw new Error("Expected the capsule fixture.");
    const link: IAutoMovieRigidTransform = AutoMovieEngineEntity.prepare(plan.prop.entity).pose(
      plan.prop.pose(t),
    ).links.root;
    const place: (point: IAutoMovieVector3) => IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
      AutoMovieEngineRigidTransform.prepareCompose(link)(shape.transform),
    );
    return [
      place({ x: 0, y: -shape.halfLength, z: 0 }),
      place({ x: 0, y: shape.halfLength, z: 0 }),
    ];
  }

  /** Cloth and pin inputs for a capsule mounted on the fixture's root link. */
  export type IExchange = AutoMovieMotionCloth.ICapsuleExchange<"root">;

  /** Prepared cloth and root-link playback on the same film clock. */
  export type IPlan = AutoMovieMotionCloth.ICapsuleExchangePlan<"root">;

  /** Completed cloth state and outgoing prop velocity at a solver step. */
  export type ISample = AutoMovieMotionCloth.ICapsuleExchangeSample;

  /** A three-vertex stage patch and a translating capsule mounted on a fixed prop root. */
  export function fixture(): IExchange {
    const domain: IAutoMovieIndexedSoftCloth = {
      type: "indexed-cloth",
      version: 1,
      units: "meter",
      id: "pinned-patch",
      rest: [0, 0, 0, 1, 0, 0, 1, 0, 1],
      indices: [0, 1, 2],
      mass: [2, 1, 1],
      solver: {
        fixedStepDuration: 1 / 4,
        gravity: { x: 0, y: 0, z: 0 },
        drag: 0,
        iterations: 4,
        stretchCompliance: 1 / 64,
        referenceSpeed: 1,
        maxSteps: 3,
      },
      anchors: [],
      states: [],
      colliders: [],
      wind: null,
      selfCollision: false,
      contact: null,
    };
    const capsule: IAutoMoviePhysicalShapeCapsule = {
      id: "capsule",
      kind: "capsule",
      material: "smooth",
      radius: 1 / 4,
      halfLength: 1 / 2,
      transform: {
        position: { x: 1 / 8, y: 0, z: 0 },
        rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
    };
    const still: readonly IAutoMovieSoftBodyResolvedAnchor[] = [
      { particle: 1, position: { x: 1, y: 0, z: 0 } },
      { particle: 2, position: { x: 1, y: 0, z: 1 } },
    ];
    return {
      domain,
      start: 4 + 1 / 8,
      pins: [
        still,
        still,
        still,
        [{ particle: 1, position: { x: 9 / 8, y: 0, z: 0 } }, still[1]!],
      ],
      prop: {
        id: "capsule-prop",
        profile: null,
        rig: {
          id: "fixed-capsule",
          bones: [
            {
              bone: "root",
              parent: null,
              rest: {
                translation: { x: 1 / 8, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                scale: { x: 1, y: 1, z: 1 },
              },
              joint: { type: "fixed" },
            },
          ],
        },
        bodies: [
          {
            link: "root",
            body: { mass: 2, centerOfMass: null },
            shapes: [capsule],
            parts: [],
          },
        ],
        sites: [],
        slots: [],
        effectors: [],
      },
      from: {
        position: { x: -5 / 8, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      velocity: { x: 3 / 4, y: 0, z: 0 },
    };
  }

  /** Read the admitted stage plan through the package entry point. */
  export function prepare(props: IExchange): IPlan {
    const result: ReturnType<typeof AutoMovieMotionCloth.capsuleExchange<"root">> = AutoMovieMotionCloth.capsuleExchange(
      props,
    );
    if (!result.success) throw new Error(JSON.stringify(result.errors));
    return result.value;
  }

  /** Expect a located staging refusal. */
  export function refuses(props: IExchange, path: string, value?: string): void {
    const result: ReturnType<typeof AutoMovieMotionCloth.capsuleExchange<"root">> = AutoMovieMotionCloth.capsuleExchange(
      props,
    );
    assert.ok(
      !result.success && result.errors.some((violation): boolean => violation.path === path && (value === undefined || violation.value === value)),
      path,
    );
    assert.equal(result.value, null);
  }
}
