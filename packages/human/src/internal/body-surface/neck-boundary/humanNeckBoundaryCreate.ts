import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanNeckBoundary,
  IAutoMovieHumanTrunkConnection,
  IAutoMovieResult,
  IAutoMovieViewOutline,
} from "@automovie/interface";

import { HUMAN_TRUNK_NECK_SEAT_STEP } from "../../trunk/trunk-neck-seat/HUMAN_TRUNK_NECK_SEAT_STEP";
import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * Admit the native section and prepare its neck seat at a physical Y station in millimetres.
 *
 * @evidence contracts/common.md#principled-implementation Reads the declared radius/centre laws at the original cut and constructs all four native support two-jets and the original fixed-axis frame2 directly. Native admission still evaluates that actual complete section.
 * @evidence contracts/common.md#clear-and-simple-design Publishes the boundary needed by both source consumers, without constructing a neck part, full head, loft, mesh or calibration.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move the cut, copy a reference point, fit sampled points, extrapolate a finished curve or invent absent derivatives. The old seat's finite-difference convention remains explicitly separate from qualified jets.
 * @evidence contracts/common.md#meaningful-documentation The native family and frame use physical-Y mm; the seat is the old internal overlap interpretation, not a public neck-base landmark or anatomical certificate.
 * @evidence contracts/performance.md#efficient-algorithms Prepares one radius and one centre scalar, reads three fixed physical planes and admits one fixed-size native section. The admitted native quarter support gives the same cardinal maximum without building or sampling a raw ring.
 * @evidence contracts/performance.md#reuse-equivalent-work Both adjoining original consumers receive the same boundary descriptor; required scalar/neck constraints belong to the supplied common generating controls.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Only numeric section/frame/support records return. Prepared scalars, readings and native callbacks are call-owned and no completed part or chain is retained.
 */
export function humanNeckBoundaryCreate(
  controls: IAutoMovieHumanHeadNeckCurves.IOutput,
  station: number,
): IAutoMovieResult<IAutoMovieHumanNeckBoundary.IOutput, IAutoMovieGeometryError, null> {
  const radius = AutoMovieEngineViewOutline.create(controls.radius);
  if (!radius.success) return radius;
  const centre = AutoMovieEngineViewOutline.create(controls.centre);
  if (!centre.success) return centre;
  const originAt = read(centre.value, station);
  if (!originAt.success) return originAt;
  const radiusAt = read(radius.value, station);
  if (!radiusAt.success) return radiusAt;
  const origin = originAt.value;
  const r = radiusAt.value;
  function extent(value: number): IAutoMovieHumanTrunkConnection.IDefinition["field"]["inputs"]["extents"][number] {
    return [
      (value * r.value) / controls.lateral,
      (value * r.stationJet![0]) / controls.lateral,
      (value * r.stationJet![1]) / controls.lateral,
    ];
  }
  const inputs: IAutoMovieHumanTrunkConnection.IDefinition["field"]["inputs"] =
    {
      extents: [
        extent(controls.extents.front),
        extent(controls.extents.left),
        extent(controls.extents.back),
        extent(controls.extents.right),
      ],
      shoulders: [
        [AutoMovieEngineViewSection.ELLIPSE, 0, 0],
        [AutoMovieEngineViewSection.ELLIPSE, 0, 0],
        [AutoMovieEngineViewSection.ELLIPSE, 0, 0],
        [AutoMovieEngineViewSection.ELLIPSE, 0, 0],
      ],
    };
  const native = AutoMovieEngineLoftSectionNative.jet(inputs);
  if (!native.success) return native;
  const admitted = native.value(0);
  if (!admitted.success) return admitted;
  const connection: IAutoMovieHumanTrunkConnection.IDefinition = {
    boundary: {
      y: station,
      frame: {
        origin: [origin.value, station, 0],
        u: [1, 0, 0],
        v: [0, 0, 1],
      },
      frameSlopes: {
        origin: [origin.stationJet![0], 1, 0],
        u: [0, 0, 0],
        v: [0, 0, 0],
      },
      frameCurvatures: {
        origin: [origin.stationJet![1], 0, 0],
        u: [0, 0, 0],
        v: [0, 0, 0],
      },
    },
    field: { kind: "native", inputs },
  };
  const z0: number = r.value;
  const nearby = read(radius.value, station + HUMAN_TRUNK_NECK_SEAT_STEP);
  if (!nearby.success) return nearby;
  const far = read(
    radius.value,
    station + 2 * HUMAN_TRUNK_NECK_SEAT_STEP,
  );
  if (!far.success) return far;
  const z1 = nearby.value.value;
  const z2 = far.value.value;
  const value: IAutoMovieHumanNeckBoundary.IOutput = {
    connection,
    seat: {
      y: station,
      width: z0,
      middle: origin.value,
      front: [origin.value + inputs.extents[0]![0], station, 0],
      back: [origin.value - inputs.extents[2]![0], station, 0],
      side: [origin.value, station, z0],
      lateral: {
        y: station,
        z: z0,
        slope:
          (-3 * z0 + 4 * z1 - z2) / (2 * HUMAN_TRUNK_NECK_SEAT_STEP),
        curvature:
          (z0 - 2 * z1 + z2) /
          (HUMAN_TRUNK_NECK_SEAT_STEP *
            HUMAN_TRUNK_NECK_SEAT_STEP),
      },
    },
  };
  return { success: true, value };
}

/**
 * Physical station derivatives of the original law, never fitted boundary jets.
 */
function read(
  outline: IAutoMovieViewOutline.IOutline,
  station: number,
): IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> {
  const outcome = AutoMovieEngineViewOutlineRead.at(outline, station);
  if (!outcome.success) return outcome;
  if (outcome.value.stationJet === null)
    return humanResultFailure(
      "The original neck boundary has no qualified physical second derivative.",
      "station",
      station,
      "a station with admitted physical second derivatives",
    );
  return outcome;
}
