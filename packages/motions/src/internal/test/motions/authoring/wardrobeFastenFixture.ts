import { AutoMovieEngineBoneIndex, AutoMovieEngineMath, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieMotionFrameTargetSite, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanFasten, IAutoMovieMotionHumanHand, IAutoMovieMotionHumanPhases, IAutoMovieMotionHumanPosture, IAutoMovieMotionHumanPrepared, IAutoMovieMotionHumanProp, IAutoMoviePhysicalShape, IAutoMoviePose, IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

import { requireMotionValue } from "../requireMotionValue";
import { AutoMovieMotionHumanAuthoring, AutoMovieMotionHumanBase, AutoMovieMotionHumanHandFrame, AutoMovieMotionHumanPhases, AutoMovieMotionHumanPose } from "../../../../index";
import { ZERO } from "../../../reference-frames/ZERO";
import { testAffordance } from "../testAffordance";

/** Button and zipper hardware, authored from the same ready hand in both tests. */
export namespace wardrobeFastenFixture {
  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  /** The handled hardware. */
  export const FIXTURE: string = "fastener";

  const STROKE: number = 0.026;

  const RADIUS: number = 0.004;

  /** Seconds between the pinch and release cues. */
  export const DURATION: number = 0.45;

  /** Starting and ending slider travel for one fastening. */
  export interface ICase {
    name: "button" | "zip";
    direction?: "open" | "close";
    from: number;
    to: number;
    travel?: number;
  }

  /** A bent arm gives the fixture room for the straight stroke. */
  export function readyHand(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "ready" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "ready", length: 1, fixed: true, event: false }],
      }));
    const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [
        requireMotionValue(AutoMovieMotionHumanPose.keys(context, {
          phases,
          channels: ["rightArm", "rightHand"],
          keys: [
            { time: "start", posture },
            {
              time: "end",
              posture: {
                ...posture,
                joints: {
                  ...posture.joints,
                  rightUpperArm: [35, 22, 0],
                  rightLowerArm: [75, 0, 0],
                  rightIndexProximal: [60, 0, 0],
                  rightIndexIntermediate: [70, 0, 0],
                  rightIndexDistal: [30, 0, 0],
                  rightThumbProximal: [30, 0, 0],
                  rightThumbDistal: [25, 0, 0],
                },
              },
            },
          ],
        })),
      ],
    }));
  }

  /** Stage the button or pull beside the ready hand. */
  export function fixture(
    body: IAutoMovieMotionHumanBody,
    pose: IAutoMoviePose,
    row: ICase,
  ): IAutoMovieMotionHumanProp {
    const thumb: IAutoMovieMotionHumanHand.IFrame =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "thumbPad")(
        pose,
      );
    const index: IAutoMovieMotionHumanHand.IFrame =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "indexPad")(
        pose,
      );
    const middle: IAutoMovieVector3 = {
      x: AutoMovieEngineMath.midpoint(thumb.point.x, index.point.x),
      y: AutoMovieEngineMath.midpoint(thumb.point.y, index.point.y),
      z: AutoMovieEngineMath.midpoint(thumb.point.z, index.point.z),
    };
    const centre: IAutoMovieVector3 = { ...middle, z: middle.z + 0.025 };
    const wrist: IAutoMovieVector3 = body.poseResolution.prepareBones(["rightHand"])
      .map(pose)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      row.name === "button"
        ? AutoMovieEngineVector3.subtract(wrist, centre)
        : index.normal,
    );
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const hardware: IAutoMoviePhysicalShape =
      row.name === "button"
        ? {
            id: "hardware",
            kind: "sphere",
            material: "steel",
            radius: RADIUS,
            transform: { position: centre, rotation },
          }
        : {
            id: "hardware",
            kind: "box",
            material: "steel",
            halfExtents: { x: 0.003, y: RADIUS, z: 0.003 },
            transform: {
              position: centre,
              rotation: AutoMovieEngineMath.rotationBetween(UP, normal),
            },
          };
    const affordances: readonly IAutoMovieAffordance[] = [
      testAffordance("slider", "slider", ZERO, rotation, {
        travel: STROKE,
        parts: [hardware.id],
      }),
      testAffordance(
        "thumb",
        "surface",
        AutoMovieEngineVector3.addScaled(centre, normal, RADIUS),
        AutoMovieEngineMath.rotationBetween(UP, normal),
        { rides: "slider" },
      ),
      row.name === "button"
        ? testAffordance(
            "opening",
            "circular-aperture",
            shift(centre, STROKE / 2),
            AutoMovieEngineMath.rotationBetween(UP, X),
            { radius: 0.006 },
          )
        : testAffordance(
            "index",
            "surface",
            AutoMovieEngineVector3.addScaled(centre, normal, -RADIUS),
            AutoMovieEngineMath.rotationBetween(
              UP,
              AutoMovieEngineVector3.scale(normal, -1),
            ),
            { rides: "slider" },
          ),
    ];
    return {
      subject: FIXTURE,
      frame: { position: ZERO, rotation },
      points: {},
      fixed: true,
      affordances,
      shapes: [hardware],
      tracks: [
        { articulation: "slider", start: 0, duration: 0, travel: () => row.from },
      ],
      articulate: ({ slider = 0 }): IAutoMovieMotionHumanProp.IPosed => ({
        affordances: affordances.map((affordance): IAutoMovieAffordance => {
          if (affordance.rides !== "slider") return affordance;
          return {
            ...affordance,
            frame: {
              ...affordance.frame,
              translation: shift(affordance.frame.translation, slider),
            },
          };
        }),
        shapes: [
          {
            ...hardware,
            transform: { ...hardware.transform, position: shift(centre, slider) },
          },
        ],
      }),
    };
  }

  function shift(point: IAutoMovieVector3, travel: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.addScaled(point, X, travel);
  }

  function site(id: string): IAutoMovieMotionFrameTargetSite {
    return { type: "site", entity: FIXTURE, site: id };
  }


  /** Close and open the button and zip, including an intermediate travel. */
  export const rows: readonly ICase[] = [
    { name: "button", from: 0, to: STROKE },
    { name: "button", direction: "open", from: STROKE, to: 0 },
    { name: "zip", direction: "open", from: 0, to: STROKE },
    { name: "zip", direction: "close", from: STROKE, to: 0 },
    { name: "zip", direction: "open", from: 0, to: 0.018, travel: 0.018 },
  ];

  /** Supply the selected hardware and its declared travel to the template. */
  export function parameters(row: ICase): IAutoMovieMotionHumanFasten {
    const fastener: IAutoMovieMotionHumanFasten["fastener"] =
      row.name === "button"
        ? { type: "button", button: site("thumb"), opening: site("opening") }
        : {
            type: "zip",
            pull: [site("thumb"), site("index")],
            articulation: "slider",
            ...(row.travel === undefined ? {} : { travel: row.travel }),
          };
    return {
      fastener,
      duration: DURATION,
      ...(row.direction === undefined ? {} : { direction: row.direction }),
    };
  }
}
