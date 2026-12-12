import {
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import { HUMAN_FRAME_BEYOND_GAP } from "./HUMAN_FRAME_BEYOND_GAP";
import { HUMAN_FRAME_BEYOND_LANE_MARGIN } from "./HUMAN_FRAME_BEYOND_LANE_MARGIN";
import { badHumanFrameBeyondClearance } from "./badHumanFrameBeyondClearance";
import { humanFrameTurn } from "./humanFrameTurn";
import { missingHumanFrameBeyond } from "./missingHumanFrameBeyond";
import { readHumanFrameBeyondDeck } from "./readHumanFrameBeyondDeck";
import { readHumanFrameProp } from "./readHumanFrameProp";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Read a level heel placement beyond a solid or on a destination deck. */
export function readHumanFrameBeyond(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFrame.IBeyondProps,
): IAutoMovieMotionHumanFrame.IPlaceResult {
  const { obstacle, landing } = props;
  const clearance: number = props.clearance ?? 0.1;
  const departure: IAutoMovieMotionHumanPropReader | undefined =
    readHumanFrameProp(context, obstacle);
  const { root, yaw } = context.entry.posture;
  const frame: IHumanFramePrepared = prepareHumanFrame({
    origin: { ...root, y: 0 },
    yaw,
  });
  const rotation = humanFrameTurn(yaw);
  if (landing === undefined) {
    const findings: IHumanMotionAbortProps[] = [];
    if (departure === undefined)
      findings.push(missingHumanFrameBeyond("obstacle", obstacle));
    if (clearance < 0) findings.push(badHumanFrameBeyondClearance(clearance, null));
    if (departure === undefined) return humanValidationFailure(context, findings);
    const placed: IAutoMovieRigidTransform = departure.frame(context.offset);
    const local: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative({
        position: { ...root, y: 0 },
        rotation,
      })(placed);
    // planNamedCrossing.prepareObstacleLanding bounds all solid colliders in
    // entry axes before requiring them to straddle the path ahead.
    let near: number = Infinity;
    let far: number = -Infinity;
    let left: number = Infinity;
    let right: number = -Infinity;
    for (const shape of departure.prop.shapes ?? []) {
      const extent: IAutoMoviePhysicalShapeBounds.IResult =
        AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(local);
      near = Math.min(near, extent.min.z);
      far = Math.max(far, extent.max.z);
      left = Math.min(left, extent.min.x);
      right = Math.max(right, extent.max.x);
    }
    if (near <= 0 || far <= near || left >= 0 || right <= 0)
      findings.unshift({
        kind: "affordance",
        axis: "obstacle",
        value: obstacle,
        feasible: null,
        reason: "the obstacle's solid bounds must span the path ahead",
        fix: "name an obstacle with colliders that straddle the approach",
      });
    if (findings.length !== 0) return humanValidationFailure(context, findings);
    return {
      success: true,
      value: {
        position: frame.point({ x: 0, y: 0, z: far + clearance }),
        rotation,
      },
    };
  }

  const destination: IAutoMovieMotionHumanPropReader | undefined =
    readHumanFrameProp(context, landing);
  const from = departure === undefined
    ? humanValidationFailure(context, [missingHumanFrameBeyond("obstacle", obstacle)])
    : readHumanFrameBeyondDeck(context, frame, departure, "obstacle");
  const to = destination === undefined
    ? humanValidationFailure(context, [missingHumanFrameBeyond("landing", landing)])
    : readHumanFrameBeyondDeck(context, frame, destination, "landing");
  const errors: IAutoMovieMotionError[] = [];
  if (!from.success) errors.push(...from.errors);
  if (!to.success) errors.push(...to.errors);
  const departureDeck = from.value;
  const landingDeck = to.value;
  const foot: number = context.body.measure.footLength;
  const maximum: number | null = landingDeck === null ? null : landingDeck.far - landingDeck.near - foot;
  const findings: IHumanMotionAbortProps[] = [];
  if (departureDeck !== null && landingDeck !== null &&
    (departureDeck.far >= landingDeck.near - HUMAN_FRAME_BEYOND_GAP || landingDeck.near <= 0))
    findings.push({
      kind: "reach",
      axis: "landing",
      value: landing,
      feasible: null,
      reason: "the landing must begin ahead with more than 0.02 m of clear gap",
      fix: "place the landing deck ahead and clear of the departure deck",
    });
  if (clearance < 0 || (maximum !== null && clearance > maximum))
    findings.push(badHumanFrameBeyondClearance(clearance, maximum));
  const margin: number = HUMAN_FRAME_BEYOND_LANE_MARGIN * foot;
  if (landingDeck !== null && landingDeck.right - landingDeck.left < 2 * margin)
    findings.push({
      kind: "reach",
      axis: "landing",
      value: landing,
      feasible: null,
      reason: `the landing is narrower than the ${2 * margin} m stance margin`,
      fix: "use a wider landing deck",
    });
  if (findings.length !== 0) errors.push(...humanValidationFailure(context, findings).errors);
  if (!from.success || !to.success || errors.length !== 0) return { success: false, value: null, errors };
  if (landingDeck === null || departureDeck === null)
    throw new Error("Admitted crossing decks must provide their surface extents.");
  const lane: number = Math.max(
    landingDeck.left + margin,
    Math.min(0, landingDeck.right - margin),
  );
  return {
    success: true,
    value: {
      position: frame.point({ x: lane, y: landingDeck.height, z: landingDeck.near + clearance }),
      rotation,
    },
  };
}
