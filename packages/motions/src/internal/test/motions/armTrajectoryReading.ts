import {
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematicsJointRotation,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanBody,
  IAutoMoviePhysicalShape,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { prepareFixedArmCollisionSolid } from "../../arm-shape/HumanArmShapes";
import type { IContext as IHumanArmTrajectoryModelContext } from "../../arm-trajectory/human-arm-trajectory-model/IContext";
import { prepareHumanArmSetup } from "../../arm-trajectory/kinematics/prepareHumanArmSetup";

/** Straight, axis-aligned arms and spherical colliders with dyadic lengths. */
export namespace armTrajectoryReading {
  /** A point on the common axis. */
  export function point(x: number): IAutoMovieVector3 {
    return { x, y: 0, z: 0 };
  }

  /** A sphere carried by the origin of its part. */
  export function sphere(radius: number): IAutoMoviePhysicalShape {
    return {
      id: "reading-sphere",
      kind: "sphere",
      radius,
      material: "rubber",
      transform: {
        position: point(0),
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
  }

  /** One arm's bind pose, with its wrist 3/8 m beyond the frame's parent. */
  export function setup(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanArmGeometry.ISetup {
    const setup: IAutoMovieMotionHumanArmGeometry.ISetup =
      prepareHumanArmSetup(body, side);
    function rest(
      x: number,
    ): IAutoMovieMotionHumanArmGeometry.ISetup["rest"]["upper"] {
      return {
        translation: point(x),
        rotation: AutoMovieEngineQuaternion.identity(),
        scale: { x: 1, y: 1, z: 1 },
      };
    }
    return {
      ...setup,
      rest: { upper: rest(0), lower: rest(1 / 4), hand: rest(1 / 8) },
    };
  }

  /** Hand part index in the setup's borrowed audit model. */
  export function hand(setup: IAutoMovieMotionHumanArmGeometry.ISetup): number {
    return setup.body.tangle.parts.findIndex(
      (part) => part.bone === setup.bones.hand,
    );
  }

  /** A frame with zero or more hand probes and no other moving part. */
  export function frame(
    setup: IAutoMovieMotionHumanArmGeometry.ISetup,
    wrist: number,
    offsets: readonly number[],
    radius?: number,
  ): IAutoMovieMotionHumanArmGeometry.IFrame {
    const part: number = hand(setup);
    const empty = { centre: point(0), radius: 0 };
    const centre: number =
      offsets.reduce((sum, x) => sum + x, 0) / Math.max(1, offsets.length);
    return {
      reach: {
        upper: 0,
        lower: 0,
        hand: Math.max(radius ?? 0, ...offsets.map((x) => Math.abs(x))),
      },
      parent: {
        position: point(wrist - 3 / 8),
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      tip: point(0),
      surface: offsets.map(
        (x, corner): IAutoMovieMotionHumanArmGeometry.IFrameProbe => ({
          point: point(x),
          owner: "hand",
          bone: setup.bones.hand,
          segment: part,
          corner,
        }),
      ),
      bounds: {
        upper: empty,
        lower: empty,
        hand: {
          centre: point(centre),
          radius: Math.max(0, ...offsets.map((x) => Math.abs(x - centre))),
        },
      },
      related: [],
      resting: [],
      colliders:
        radius === undefined
          ? []
          : [
              {
                owner: "hand",
                bone: setup.bones.hand,
                part,
                pose: {
                  position: point(0),
                  rotation: AutoMovieEngineQuaternion.identity(),
                },
                shapes: [sphere(radius)],
              },
            ],
      shapes: [],
      body: [],
    };
  }

  /** A stationary or timed reading without task or collision exemptions. */
  export function context(
    setups: IAutoMovieMotionHumanArmGeometry.ISetup[],
    frames: IAutoMovieMotionHumanArmGeometry.IFrame[][],
    times: readonly number[],
    still: boolean,
  ): IHumanArmTrajectoryModelContext {
    const free: number[][] = setups.map((setup) =>
      setup.free.flatMap((free, index) => (free ? [index] : [])),
    );
    const offset: number[] = [];
    let width: number = 0;
    for (const coordinates of free) {
      offset.push(width);
      width += coordinates.length;
    }
    return {
      n: times.length,
      still,
      open: true,
      times,
      speed: () => Infinity,
      setups,
      frames,
      fixedSolid: prepareFixedArmCollisionSolid(),
      sites: frames.map((arm) => arm.map(() => undefined)),
      rest: setups.map(rest),
      back: setups.map(rest),
      free,
      offset,
      width,
      bounds: setups.map(() => zero().map(() => null)),
      allowed: () => 0,
      between: () => 0,
      grasped: () => undefined,
      inside: () => 0,
      lying: () => false,
      normals: frames.map((arm) => arm.map(() => undefined)),
      rested: () => false,
      touched: frames.map((arm) => arm.map(() => -1)),
      siteHeights: frames.map((arm) => arm.map(() => undefined)),
      reachable: frames.map((arm) =>
        arm.map((frame) => frame.shapes.map((_, i) => i)),
      ),
    };
  }

  /**
   * The straight arm's coordinates, every joint at its bind rotation (the
   * identity), in the planner's chart. Neither the chart's zero, centred
   * forward (`prepareHumanArmChart`), nor the clinical zero, the upper arm
   * hanging where the T-pose bind abducts it 90 degrees
   * (`AutoMovieEngineHumanoidRestFrame`), is that pose.
   */
  export function rest(setup: IAutoMovieMotionHumanArmGeometry.ISetup): number[] {
    function bind(bone: AutoMovieHumanoidBone): [number, number, number] {
      const angles = AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation(
        setup.basis(bone, "armTrajectoryReading.rest"),
        AutoMovieEngineHumanoidRestFrame[bone],
      )(AutoMovieEngineQuaternion.identity());
      return [angles.flexion, angles.abduction, angles.twist];
    }
    return prepareEncodeHumanArm(setup)({
      upper: bind(setup.bones.upper),
      lower: bind(setup.bones.lower),
      hand: bind(setup.bones.hand),
    });
  }

  /** Zero in every coordinate: a still rate, not a place. */
  export function zero(): number[] {
    return [0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
}
