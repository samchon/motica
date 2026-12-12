import type {
  IAutoMovieBuiltConnector,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltSpace,
  IAutoMovieConstraintError,
  IAutoMovieDrawingScheduleBox,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { environmentBuildingOfSpace } from "../built-envelope/environmentBuildingOfSpace";
import { environmentSpacesContentBounds } from "../built-placement/environmentSpacesContentBounds";
import { environmentAdjacentSpaces } from "../built-topology/environmentAdjacentSpaces";
import { environmentSpaceConnectors } from "../built-topology/environmentSpaceConnectors";
import { environmentSpaceFidelity } from "../built-topology/environmentSpaceFidelity";
import { environmentSpaceNodes } from "../built-topology/environmentSpaceNodes";
import { drawingSpaceBox } from "../drawing-cells/drawingSpaceBox";
import { roundDrawingVector } from "../drawing-rounding/roundDrawingVector";
import { openingFillExtent } from "../opening-profile/openingFillExtent";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { DRAWING_SCHEDULE_MAX_MEMBERS } from "./DRAWING_SCHEDULE_MAX_MEMBERS";
import type { IOccurrence } from "./IOccurrence";
import type { ISpaceOccurrencesExtent } from "./ISpaceOccurrencesExtent";

/*
 * Build one occurrence per declared space using its shell/axis-cell box, world
 * Y height and wider X/Z width; unboxable volumes remain null while content
 * bounds and graph relations still resolve. Semantic containers remain schedule
 * members.
 *
 * The content boxes share one placement of the design. Only named contents
 * are capped.
 */
export function spaceOccurrences(
  environment: IAutoMovieBuiltEnvironment,
): IAutoMovieResult<IOccurrence[], IAutoMovieConstraintError | IAutoMovieGeometryError> {
  const bounds = environmentSpacesContentBounds(
    environment,
    environment.spaces.map((space) => space.id),
  );
  const value = environment.spaces.map((space: IAutoMovieBuiltSpace): IOccurrence => {
    const declared: IAutoMovieDrawingScheduleBox | null =
      drawingSpaceBox(space);
    const nodes: string[] = environmentSpaceNodes(
      environment,
      space.id,
    ).sort(compareCodeUnits);
    const content: IAutoMovieSubjectBox | null = bounds.value.get(space.id) ?? null;
    const extent: ISpaceOccurrencesExtent =
      declared === null
        ? { width: null, height: null }
        : openingFillExtent([declared.min, declared.max]);
    return {
      id: space.id,
      kind: space.kind,
      model: null,
      width: extent.width,
      height: extent.height,
      basis: declared === null ? "unmeasured" : "profile",
      place: {
        kind: "space",
        building: environmentBuildingOfSpace(environment, space.id),
        parent: space.parent,
        declared,
        content:
          content === null
            ? null
            : {
                min: roundDrawingVector(content.min),
                max: roundDrawingVector(content.max),
              },
        fidelity: environmentSpaceFidelity(environment, space.id),
        contents: nodes.slice(0, DRAWING_SCHEDULE_MAX_MEMBERS),
        omittedContents: Math.max(
          0,
          nodes.length - DRAWING_SCHEDULE_MAX_MEMBERS,
        ),
        adjacent: environmentAdjacentSpaces(environment, space.id).sort(
          compareCodeUnits,
        ),
        connectors: environmentSpaceConnectors(environment, space.id)
          .map((connector: IAutoMovieBuiltConnector): string => connector.id)
          .sort(compareCodeUnits),
      },
    };
  });
  return { ...bounds, value };
}
