import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../../body/AutoMovieMotionHumanBody";
import type { AutoMovieMotionHumanChain } from "../../../chain/AutoMovieMotionHumanChain";
import { preparePoseBones } from "../../../internal/body-kinematics/preparePoseBones";
import { requireCapturePerformance } from "./requireCapturePerformance";
import type { IMotionCaptureCase } from "../../internal/IMotionCaptureCase";
import type { humanPolygonMan } from "../../internal/humanPolygonMan";

/*
 * The shared readers of the everyday capture cases (`everydayCases`): a
 * performance of polygon men, a performer's figure, a segment's event, the
 * angle between two directions and a body's rest frame.
 */
export namespace everydayCaseKit {
  /*
   * One body's case context: its id, its polygon man, its body and the case
   * names' suffix.
   */
  export interface IContext {
    /*
     * The sweep body's id.
     */
    id: string;

    /*
     * The polygon man.
     */
    man: humanPolygonMan.IPolygonMan;

    /*
     * Its body.
     */
    body: IAutoMovieMotionHumanBody;

    /*
     * The case names' suffix; empty for one body.
     */
    suffix: string;
  }

  /*
   * The context's performance of a chain by its man alone at the origin.
   * Parameter c: The context.
   * Parameter chain: The chain.
   * Parameter props: The scene's props; none when absent.
   * Returns: The performance.
   */
  export function one(
    c: IContext,
    chain: AutoMovieMotionHumanChain,
    props: readonly IAutoMovieMotionHumanProp[] = [],
  ): IAutoMovieMotionHumanPerformance.IView {
    return perform([[c.man, { x: 0, y: 0, z: 0 }, 0]], chain, props);
  }

  /*
   * A performance of polygon men at places and headings, the first `a` and the
   * second `b`, among the scene's props.
   */
  export function perform(
    people: [humanPolygonMan.IPolygonMan, IAutoMovieVector3, number][],
    chain: AutoMovieMotionHumanChain,
    props: readonly IAutoMovieMotionHumanProp[] = [],
  ): IAutoMovieMotionHumanPerformance.IView {
    return requireCapturePerformance({
      seed: "everyday",
      props: [...props],
      performers: people.map(([man, at, yaw], i: number) => ({
        subject: i === 0 ? "a" : "b",
        body: AutoMovieMotionHumanBody.create(
          man.body.skeleton,
          man.body.profile,
          man.body.anthropometry,
        ),
        at,
        yaw,
        proficiency: { type: "level", level: "trained" as const },
      })),
      composition: chain.node,
    });
  }

  /*
   * A drawn performer.
   */
  export function figure(
    performance: Pick<IAutoMovieMotionHumanPerformance.IView, "pose">,
    subject: string,
    man: Pick<humanPolygonMan.IPolygonMan, "body">,
    color?: number,
  ): IMotionCaptureCase.IPerformer {
    return {
      id: subject,
      body: man.body,
      pose: performance.pose(subject),
      ...(color === undefined ? {} : { color }),
    };
  }

  /*
   * The film second of an event of a person's n-th action.
   */
  export function event(
    performance: IEventPerformance,
    subject: string,
    index: number,
    name: string,
  ): number {
    const segment = performance.segments(subject)[index]!;
    return (
      segment.offset +
      segment.motion.events.find((e) => e.name === name)!.time
    );
  }

  /*
   * Angle between two vectors, degrees.
   */
  export function angle(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return (
      (Math.acos(
        Math.max(
          -1,
          Math.min(
            1,
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.normalize(a),
              AutoMovieEngineVector3.normalize(b),
            ),
          ),
        ),
      ) *
        180) /
      Math.PI
    );
  }

  /*
   * A neutral aiming frame, for reading person targets; its own bones are the
   * body at rest.
   */
  export function frame(
    body: IAutoMovieMotionHumanBody,
  ): IAutoMovieMotionHumanPerformanceAim.IOwn {
    const neutral: IAutoMoviePose = {
      skeleton: body.skeleton.id,
      root: null,
      joints: [],
    };
    return {
      heights: { low: 0, middle: 0, high: 0 },
      range: 1,
      body,
      prepareBones(requested) {
        const bones: IAutoMovieResolvedBones = preparePoseBones(
          body,
          requested,
        )(neutral);
        return () => bones;
      },
    };
  }
}

/*
 * The part of a segment its events are read from.
 */
interface IEventSegment {
  /*
   * Its name, for a refusal.
   */
  name: IAutoMovieMotionHumanSegment["name"];

  /*
   * Film seconds it starts.
   */
  offset: IAutoMovieMotionHumanSegment["offset"];

  /*
   * Its prepared motion's events and end.
   */
  motion: Pick<IAutoMovieMotionHumanSegment["motion"], "events" | "end">;
}
/*
 * A performance's segments, all an event reader reads.
 */
interface IEventPerformance {
  /*
   * A subject's segments in order.
   */
  segments(subject: string): readonly IEventSegment[];
}
