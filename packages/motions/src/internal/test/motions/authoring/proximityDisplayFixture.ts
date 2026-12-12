import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../requireMotionValue";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
} from "../../../../index";

/** A frozen pose carried by one affine world root, with no live inputs. */
export namespace proximityDisplayFixture {
  /** Place a trained performer at world X in metres, with Y, Z and yaw zero. */
  export function performer(
    body: IAutoMovieMotionHumanPerformer["body"],
    subject: string,
    x: number,
  ): IAutoMovieMotionHumanPerformer {
    return {
      subject,
      body,
      at: { x, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
  }

  /**
   * Translate the entry root along world X while holding its Y and Z.
   *
   * The one fixed phase lasts `length` seconds. `velocity` is the signed
   * X speed in metres per second.
   */
  export function travel(
    subject: string,
    length: number,
    velocity: number,
  ): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject(subject).play({
      name: "walk",
      anchor: subject,
      params: {},
      template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "travel"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "travel", length, fixed: true }],
        }));
        const entered: IAutoMovieMotionHumanPreparedPart =
          AutoMovieMotionHumanBase.entered(context, { phases });
        const { x, y, z }: IAutoMovieVector3 = context.entry.pose.root!.translation;
        const tracks = entered.tracks.map(
          (track): IAutoMovieMotionHumanPreparedTrack =>
            track.type !== "root"
              ? track
              : {
                  ...track,
                  position: {
                    times: [0, phases.end],
                    width: 3,
                    degree: 1,
                    coefficients: [x, velocity, y, 0, z, 0],
                  },
                },
        );
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: { ...entered, tracks },
          parts: [],
        }));
      },
    });
  }

  /**
   * Read a performer's world-space seat point at a film second.
   *
   * The reader places the seat surface using its displayed bone. The subject
   * must be a performer in the supplied performance.
   */
  export function seat(
    performance: AutoMovieMotionHumanPerformance,
    subject: string,
  ): (time: number) => IAutoMovieVector3 {
    const { body, prepareBones } = performance.preparePerformer(subject);
    const frame = body.surfaces.regions.seat;
    const bones = prepareBones([frame.bone]);
    const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      frame,
    );
    return (time: number): IAutoMovieVector3 =>
      place(bones(time)[AutoMovieEngineBoneIndex[frame.bone]]!).point;
  }
}
