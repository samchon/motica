import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSheath,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AXIS } from "./sheatheProp-operations/AXIS";
import { ENTRY } from "./sheatheProp-operations/ENTRY";
import { SEAT } from "./sheatheProp-operations/SEAT";
import { SLIDE } from "./sheatheProp-operations/SLIDE";
import { SLIDER } from "./sheatheProp-operations/SLIDER";
import { find } from "./sheatheProp-operations/find";
import { prepareSockets } from "./sheatheProp-operations/prepareSockets";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanObjectArticulation } from "../object-articulation/readHumanObjectArticulation";

/**
 * Seat a blade in a carrier and derive, on the carrier's mouth axis, the seat
 * where the blade's frame sits, the entry where it sits once drawn, a slider
 * from the seat toward the entry and a socket riding it, the carrier's guide.
 * The line is the carrier's own, so it holds for a canted or a worn one alike.
 */
export function sheatheProp(
  carrier: IAutoMovieMotionHumanProp,
  blade: IAutoMovieMotionHumanProp,
  params: IAutoMovieMotionHumanSheath.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanSheath.IStaging, IAutoMovieMotionError, null> {
  const mouthFound = find(carrier, params.mouth, "mouth");
  if (!mouthFound.success) return mouthFound;
  const tipFound = find(blade, params.tip, "tip");
  if (!tipFound.success) return tipFound;
  const handleFound = find(blade, params.handle, "handle");
  if (!handleFound.success) return handleFound;
  const mouth: IAutoMovieAffordance = mouthFound.value;
  const tip: IAutoMovieAffordance = tipFound.value;
  if (params.clearance <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "clearance",
      value: params.clearance,
      feasible: {
        kind: "range",
        unit: "m",
        minimum: 0,
        maximum: null,
        open: "minimum",
      },
      reason: "the drawn tip must clear the mouth by a positive distance",
      fix: "give a positive clearance in metres",
    });
  if (
    blade.worn !== undefined ||
    blade.mounted !== undefined ||
    blade.motion !== undefined ||
    blade.fixed === true
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "blade",
      value: blade.subject,
      feasible: { kind: "alternatives", values: ["a free rigid prop"] },
      reason: "a sheathed blade rides its carrier from the start",
      fix: "stage the blade without worn, mounted, motion or fixed",
    });

  // The tip must lie on the blade's own +Y for the seat's turn to aim it.
  const reach: number = AutoMovieEngineVector3.length(tip.frame.translation);
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    tip.frame.translation,
    1 / reach,
  );
  if (reach <= 0 || Math.acos(Math.min(1, along.y)) > AXIS)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "tip",
      value: params.tip,
      feasible: { kind: "alternatives", values: ["a tip on the blade's +Y"] },
      reason:
        "the blade slides along the mouth's axis only when its tip lies on its own +Y",
      fix: "stage a blade modelled along +Y from its shoulder",
    });

  const withdrawal: number = reach + params.clearance;
  const socketsAt: ReturnType<typeof prepareSockets> =
    prepareSockets(withdrawal);
  // The sockets of the mouth at rest, fixed whole: a carrier that is not
  // articulated keeps its mouth at rest in every pose.
  const socketsOf: (travel: number) => IAutoMovieAffordance[] =
    socketsAt(mouth);
  const rest: IAutoMovieAffordance[] = socketsOf(0);
  const down: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    mouth.frame.rotation,
    { x: 0, y: -1, z: 0 },
  );

  // The slide socket rides the slider's travel, and a carrier whose own
  // parts move is read posed, so the derived sockets are derived again
  // from each pose of its mouth.
  function posed(
    state: Readonly<Record<string, number>>,
  ): IAutoMovieMotionHumanProp.ArticulationResult {
    // The carrier's own model poses only its own articulations, not the
    // slider's travel.
    const { [SLIDER]: slid, ...own } = state;
    const prepared: IAutoMovieMotionHumanProp.ArticulationResult =
      carrier.articulate === undefined
        ? { success: true, value: { affordances: carrier.affordances ?? [] } }
        : readHumanObjectArticulation(carrier, own);
    const shown: IAutoMovieMotionHumanProp.IPosed = prepared.value;
    // An articulated carrier moves its mouth, so its sockets are derived from
    // the mouth it shows.
    const sockets: (travel: number) => IAutoMovieAffordance[] =
      carrier.articulate === undefined
        ? socketsOf
        : socketsAt(
            shown.affordances.find(
              (affordance: IAutoMovieAffordance): boolean =>
                affordance.id === params.mouth,
            ) ?? mouth,
          );
    const travel: number = Math.min(withdrawal, Math.max(0, slid ?? 0));
    return { ...prepared, value: { ...shown, affordances: [...shown.affordances, ...sockets(travel)] } };
  }
  // The carrier's points are keyed by id, as its contract states them.
  const points: Record<string, IAutoMovieMotionHumanProp.IPointsEntry> = {
    ...carrier.points,
  };
  for (const affordance of rest)
    points[affordance.id] = {
      point: affordance.frame.translation,
      normal: down,
    };
  const value: IAutoMovieMotionHumanSheath.IStaging = {
    carrier: {
      ...carrier,
      points,
      affordances: [...(carrier.affordances ?? []), ...rest],
      hasArticulations: true,
      articulate: posed,
    },
    blade: {
      ...blade,
      mounted: {
        prop: carrier.subject,
        point: SEAT,
        offset: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
    },
    sheath: {
      blade: blade.subject,
      carrier: carrier.subject,
      handle: params.handle,
      seat: SEAT,
      entry: ENTRY,
      slider: SLIDER,
      slide: SLIDE,
    },
  };
  return { success: true, value };
}
