import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGaze,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_GAZE_EYES } from "./HUMAN_GAZE_EYES";
import { HUMAN_GAZE_HEAD } from "./HUMAN_GAZE_HEAD";
import { HUMAN_GAZE_TRUNK } from "./HUMAN_GAZE_TRUNK";
import type { IGazeLayerAim } from "./IGazeLayerAim";
import type { IGazeLayerBound } from "./IGazeLayerBound";
import type { IGazeLayerRequest } from "./IGazeLayerRequest";
import type { IGazeLayerStage } from "./IGazeLayerStage";
import type { IHumanGazeContext } from "./IHumanGazeContext";
import type { IHumanGazeModifier } from "./IHumanGazeModifier";
import { prepareGazeLayerTransition } from "./prepareGazeLayerTransition";
import { prepareHumanGazeAim } from "./prepareHumanGazeAim";
import { prepareHumanGazeDirection } from "./prepareHumanGazeDirection";
import { prepareHumanGazeSaccade } from "./prepareHumanGazeSaccade";
import { prepareHumanGazeTurn } from "./prepareHumanGazeTurn";
import { prepareSplitHumanGaze } from "./prepareSplitHumanGaze";

/**
 * A gaze modifier that receives the current posture before limb fitting.
 * At `start` the eyes, head and trunk turn toward the target on their own
 * timings and track it. At `end` they return. A new request begins from where
 * an earlier one still holds the eyes, head and trunk, so gaze moves from target to target
 * without passing through rest.
 * Parameter requests: The gazes in order of their starting film seconds.
 * Parameter name: The modifier's name, `gaze` when absent.
 * Returns: The gaze posture modifier.
 */
export function prepareHumanGazeLayer(
  requests: readonly IAutoMovieMotionHumanGaze.ILayer[],
  name: string = "gaze",
): IHumanGazeModifier {
  const readers: readonly IGazeLayerRequest[] = requests.map(
    (request: IAutoMovieMotionHumanGaze.ILayer): IGazeLayerRequest => ({
      request,
      start: request.start,
      end: request.end,
      recruit: request.with ?? "auto",
      split: prepareSplitHumanGaze(request.with ?? "auto"),
      turned: prepareGazeLayerTransition(request.start, request.end),
    }),
  );
  // The largest eye movement a gaze shift times as a saccade, degrees: twice
  // the eyes' own share, `EYES`, since in large head-free gaze shifts the
  // eye's own saccade saturates near 30 degrees while the head carries the
  // rest (Freedman and Sparks 1997, J Neurophysiol 77:2328; Freedman 2008).
  const most: number = 2 * HUMAN_GAZE_EYES;
  const saccade: ReturnType<typeof prepareHumanGazeSaccade> =
    prepareHumanGazeSaccade();
  const turn: ReturnType<typeof prepareHumanGazeTurn> = prepareHumanGazeTurn();

  // The longest any part takes to turn onto a target or back, seconds: the
  // saccade of `most`, the head's turn over its whole share `HEAD` and the
  // trunk's over `TRUNK`, so a request this long past its start or its return
  // has finished turning.
  const longest: number = Math.max(
    saccade(most),
    turn(
      Math.hypot(
        HUMAN_GAZE_HEAD.yaw,
        Math.max(HUMAN_GAZE_HEAD.down, HUMAN_GAZE_HEAD.up),
      ),
    ),
    turn(HUMAN_GAZE_TRUNK),
  );
  // The start of the request at an index.
  function startAt(index: number): number {
    return readers[index]!.start;
  }
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(readers.length, startAt);
  return {
    name,

    // The eyes, the neck and the head, and the chest and lumbar spine
    // unless every gaze keeps the trunk out of the turn.
    channels: requests.every(
      (request: IAutoMovieMotionHumanGaze.ILayer): boolean =>
        request.with === "eyes" || request.with === "head",
    )
      ? ["head"]
      : ["head", "trunk"],
    apply: (context: IHumanGazeContext): ReturnType<IHumanGazeModifier["apply"]> => {
      // What the person fixes, held once for each request and for the body.
      const direction: ReturnType<typeof prepareHumanGazeDirection> =
        prepareHumanGazeDirection(context.body);
      const bound: readonly IGazeLayerBound[] = readers.map(
        (reader: IGazeLayerRequest): IGazeLayerBound => ({
          ...reader,
          aimAt: context.prepareAim(reader.request.target),
          aim: prepareHumanGazeAim(context.body, reader.recruit),
        }),
      );
      return (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError> => {
        const last: number = after(t) - 1;
        if (last < 0) return { success: true, value: posture };

        // The requests still showing: the latest, and each earlier one while
        // the one after it may not yet have finished turning onto its own
        // target, so a new gaze starts from where the last one has the eyes,
        // head and trunk instead of from rest. A request whose return is
        // over shows nothing.
        // The earliest of them is the one before the first that started less
        // than `longest` before the instant.
        const first: number =
          last > 0 && t - startAt(last) < longest
            ? Math.max(0, after(t - longest) - 1)
            : last;
        const errors: IAutoMovieMotionError[] = [];
        const warnings: IAutoMovieMotionError[] = [];
        const stages: IGazeLayerStage[] = [];
        for (let k: number = first; k <= last; k++) {
          const { end, aim, aimAt, split, turned }: IGazeLayerBound = bound[k]!;
          if (end !== undefined && t - end >= longest) continue;
          const read: ReturnType<typeof aimAt> = aimAt(t);
          if (read.warnings !== undefined) warnings.push(...read.warnings);
          if (!read.success) {
            errors.push(...read.errors);
            continue;
          }
          const point: IAutoMovieVector3 = read.value.point;
          const towards: IAutoMovieMotionHumanGaze.IDirectionResult = direction(
            posture,
            point,
          );
          const parts: IAutoMovieMotionHumanGaze.ISplit = split(
            towards.yaw,
            towards.pitch,
          );
          stages.push({
            point,
            towards,
            aim,
            eyes: turned(
              t,
              saccade(Math.min(Math.hypot(towards.yaw, towards.pitch), most)),
            ),
            head: turned(
              t,
              turn(Math.hypot(parts.head.yaw, parts.head.pitch)),
            ),
            trunk: turned(t, turn(parts.trunk)),
          });
        }

        // Each stage is faded by every later onset: the products of what the
        // later ones leave, by part, then the aims applied in authored order.
        let remaining: IAutoMovieMotionHumanGaze.IAimWeights = {
          eyes: 1,
          head: 1,
          trunk: 1,
        };
        const aims: IGazeLayerAim[] = [];
        for (const stage of [...stages].reverse()) {
          const { eyes, head, trunk }: IGazeLayerStage = stage;
          aims.push({
            stage,
            weights: {
              eyes: eyes.onset * (1 - eyes.release) * remaining.eyes,
              head: head.onset * (1 - head.release) * remaining.head,
              trunk: trunk.onset * (1 - trunk.release) * remaining.trunk,
            },
          });
          remaining = {
            eyes: remaining.eyes * (1 - eyes.onset),
            head: remaining.head * (1 - head.onset),
            trunk: remaining.trunk * (1 - trunk.onset),
          };
        }
        const value: IAutoMovieMotionHumanPosture = aims.reduceRight(
          (
            out: IAutoMovieMotionHumanPosture,
            { stage, weights }: IGazeLayerAim,
          ): IAutoMovieMotionHumanPosture =>
            stage.aim(
              out,
              stage.point,
              weights,
              stage === stages[0] ? stage.towards : undefined,
            ),
          posture,
        );
        return errors.length === 0
          ? { success: true, value, warnings }
          : { success: false, value, warnings, errors };
      };
    },
  };
}
