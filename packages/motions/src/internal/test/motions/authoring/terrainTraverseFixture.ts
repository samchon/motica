import assert from "node:assert/strict";
import { qclose, vclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance, AutoMovieEngineKinematics, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { AutoMovieHumanSide, IAutoMovieHumanoidSurfaces, IAutoMovieMotionFrameTargetWorld, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanProp, IAutoMovieResolvedBone, IAutoMovieResolvedBones, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieMotionHumanTerrain } from "../../../../terrain/AutoMovieMotionHumanTerrain";
import { motionActionContext } from "../motionActionContext";

/** Author the same terrain placements for the law and the full-take audit. */
export namespace terrainTraverseFixture {
  /** Place a landing frame beside the neutral ankle. */
  export function target(
    context: IAutoMovieMotionHumanActionContext,
    socket: IAutoMovieHumanoidSurfaces.IFrame,
    patch: IPatch,
  ): IAutoMovieMotionFrameTargetWorld {
    const owner: IAutoMovieResolvedBone =
      context.body.poseResolution.resolveMap(
        context.entry.pose,
      )[AutoMovieEngineBoneIndex[socket.bone]]!;
    const point: IAutoMovieVector3 =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
        owner,
      );
    return {
      type: "world",
      transform: {
        position: AutoMovieEngineVector3.add(point, {
          x: 0,
          y: patch.rise,
          z: patch.advance,
        }),
        rotation: patch.pitch === undefined
          ? owner.worldRotation
          : AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
              patch.pitch,
            ),
      },
    };
  }

  interface IPatch {
    advance: number;
    rise: number;
    pitch?: number;
  }

  /** One named terrain crossing and its two landing frames. */
  export interface IRow {
    label: string;
    right: IPatch;
    left: IPatch;
    entryHeight?: number;
    /** Distance the entry stands back from the landing frames' datum, metres. */
    approach?: number;
    slide?: true;
  }

  const SLOPE: number = Math.tan(Math.PI / 30);

  /** The steeper of the two authored slopes, expressed as rise per metre. */
  export const RAMP: number = Math.tan(Math.PI / 18);

  const ANGLE: number =
    1 - Math.cos((AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 360);

  /** The fixed reference surface used by each crossing. */
  export const TERRAIN: IAutoMovieMotionHumanProp = {
    subject: "terrain",
    frame: {
      position: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    },
    fixed: true,
    points: {},
  };

  /** Admitted surface and footfall combinations. */
  export const ROWS: readonly IRow[] = [
    {
      label: "uphill slope",
      right: { advance: 0.1, rise: 0.1 * SLOPE, pitch: -6 },
      left: { advance: 0.15, rise: 0.15 * SLOPE, pitch: -6 },
    },
    {
      label: "downhill ramp",
      entryHeight: 0.07,
      right: { advance: 0.1, rise: -0.1 * RAMP, pitch: 10 },
      left: { advance: 0.15, rise: -0.15 * RAMP, pitch: 10 },
    },
    {
      label: "rough ground",
      right: { advance: 0.1, rise: 0.025, pitch: -4 },
      left: { advance: 0.14, rise: 0.015, pitch: 4 },
    },
    {
      label: "curb",
      // Give the raised leading foot a forward approach from the lower stance.
      approach: 0.1,
      right: { advance: 0.1, rise: 0.065 },
      left: { advance: 0.13, rise: 0.065 },
    },
    {
      label: "stepping stones",
      right: { advance: 0.08, rise: 0.03 },
      left: { advance: 0.18, rise: 0.045 },
    },
    {
      label: "authored ice slide",
      slide: true,
      right: { advance: 0.045, rise: 0 },
      left: { advance: 0.08, rise: 0 },
    },
  ];

  /** Assert the evaluated foot and its declared target coincide within film tolerance. */
  export function expectFoot(
    label: string,
    side: AutoMovieHumanSide,
    bones: IAutoMovieResolvedBones,
    socket: IAutoMovieHumanoidSurfaces.IFrame,
    goal: IAutoMovieMotionFrameTargetWorld,
  ): void {
    const foot: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
    const owner: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[socket.bone]]!;
    const point: IAutoMovieVector3 =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
        owner,
      );
    assert.ok(vclose(point, goal.transform.position, AutoMovieEngineFilmTolerance.SITE) &&
        qclose(foot.worldRotation, goal.transform.rotation, ANGLE), `${label} ${side} held contact frame`);
  }

  interface IPlacement {
    context: IAutoMovieMotionHumanActionContext;
    first: IAutoMovieMotionFrameTargetWorld;
    last: IAutoMovieMotionFrameTargetWorld;
    at: IAutoMovieVector3;
    params: AutoMovieMotionHumanTerrain.ITraverse;
  }

  /** Author the two landing targets, action inputs and opening stand. */
  export function place(body: IAutoMovieMotionHumanBody, row: IRow): IPlacement {
    const right: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.ballRight;
    const left: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.ballLeft;
    const datum: IAutoMovieVector3 = { x: 0, y: row.entryHeight ?? 0, z: 0 };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { at: datum, subject: "walker", props: [TERRAIN] },
    );
    const first: IAutoMovieMotionFrameTargetWorld = target(
      context,
      right,
      row.right,
    );
    const last: IAutoMovieMotionFrameTargetWorld = target(
      context,
      left,
      row.left,
    );
    const at: IAutoMovieVector3 = { ...datum, z: -(row.approach ?? 0) };
    const params: AutoMovieMotionHumanTerrain.ITraverse = {
      on: TERRAIN.subject,
      lift: 0.035,
      settle: 0.5,
      steps: [
        {
          side: "right",
          target: first,
          seconds: 0.5,
          ...(row.slide ? { slide: true } : {}),
        },
        { side: "left", target: last, seconds: 0.75 },
      ],
    };
    return { context, first, last, at, params };
  }
}
