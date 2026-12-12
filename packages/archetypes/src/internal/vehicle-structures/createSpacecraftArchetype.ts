import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSpacecraft } from "../../vehicles/AutoMovieArchetypeSpacecraft";
import { UP } from "../world-axes/UP";
import { SPACECRAFT_ALUMINIUM_DENSITY } from "./SPACECRAFT_ALUMINIUM_DENSITY";
import { SPACECRAFT_BANDS } from "./SPACECRAFT_BANDS";
import { SPACECRAFT_PANEL } from "./SPACECRAFT_PANEL";
import { SPACECRAFT_UNITS } from "./SPACECRAFT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A fictional civilian spacecraft set with an occupiable cabin, rear boarding
 * hatch and forward crew station.
 *
 * @param params The model id and any fixed dimensions in metres.
 * @param seed A number that draws the remaining dimensions. With no seed,
 *   dimensions take the middle of their bands.
 * @returns The set and its local boarding, handrail, seated crew and console
 *   contacts.
 * @throws {IAutoMovieArchetypeError} For a dimension outside its authored
 *   band.
 */
export function createSpacecraftArchetype(
  params: AutoMovieArchetypeSpacecraft.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSpacecraft.Affordance,
  AutoMovieArchetypeSpacecraft.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSpacecraft.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "spacecraft",
      SPACECRAFT_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeSpacecraft.DrawnDimension, number> =
    draw.dimensions(SPACECRAFT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSpacecraft.Affordance,
    AutoMovieArchetypeSpacecraft.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "spacecraft",
    material: "aluminium",
    draw,
  });
  const rear: number = -d.length / 2;
  const nose: number = d.length / 2;
  const shoulder: number = nose - 0.3 * d.length;
  const half: number = d.width / 2;
  const noseHalf: number = 0.6 * half;
  const hull: string = "#aab6bb";
  const deck: string = "#64717a";
  const hatch: string = "#d18a47";
  const glazing: string = "#284955";
  let volume: number = 0;

  /**
   * Add one rectangular scenic solid and account for its material volume.
   */
  function box(
    id: string,
    size: IAutoMovieVector3,
    at: IAutoMovieVector3,
    color: string,
  ): void {
    builder.box(id, size, at, { color });
    volume += size.x * size.y * size.z;
  }

  /**
   * Connect two cross-sectional strip bounds into a closed convex panel.
   */
  function panel(
    id: string,
    stations: readonly [number, number],
    edges: readonly [readonly [number, number], readonly [number, number]],
    low: number,
    high: number,
    color: string,
  ): void {
    const corners: IAutoMovieVector3[] = [];
    for (const index of [0, 1] as const)
      for (const x of edges[index])
        corners.push(
          AutoMovieEngineVector3.create(x, low, stations[index]),
          AutoMovieEngineVector3.create(x, high, stations[index]),
        );

    const cell: AutoMovieArchetypeConvexCell.ICell =
      AutoMovieArchetypeConvexCell.of(corners);
    builder.convex(id, cell, undefined, { color });
    volume += cell.volume;
  }

  // The deck and ceiling meet the walls without filling the interior.
  for (const [id, from, to, fromHalf, toHalf] of [
    ["cabin", rear, shoulder, half, half],
    ["nose", shoulder, nose, half, noseHalf],
  ] as const) {
    const stations: readonly [number, number] = [from, to];
    const full: readonly [
      readonly [number, number],
      readonly [number, number],
    ] = [
      [-fromHalf, fromHalf],
      [-toHalf, toHalf],
    ];
    panel(`${id}-deck`, stations, full, -SPACECRAFT_PANEL, 0, deck);
    panel(
      `${id}-roof`,
      stations,
      full,
      d.cabinHeight,
      d.cabinHeight + SPACECRAFT_PANEL,
      hull,
    );
    panel(
      `${id}-port`,
      stations,
      [
        [fromHalf - SPACECRAFT_PANEL, fromHalf],
        [toHalf - SPACECRAFT_PANEL, toHalf],
      ],
      0,
      d.cabinHeight,
      hull,
    );
    panel(
      `${id}-starboard`,
      stations,
      [
        [-fromHalf, SPACECRAFT_PANEL - fromHalf],
        [-toHalf, SPACECRAFT_PANEL - toHalf],
      ],
      0,
      d.cabinHeight,
      hull,
    );
  }

  // The windscreen closes the blunt front of the scenic cabin.
  const sill: number = d.cabinHeight * 0.48;
  const windscreenHeight: number = d.cabinHeight * 0.36;
  box(
    "nose-sill",
    AutoMovieEngineVector3.create(2 * noseHalf, sill, SPACECRAFT_PANEL),
    AutoMovieEngineVector3.create(0, sill / 2, nose - SPACECRAFT_PANEL / 2),
    hull,
  );
  box(
    "windscreen",
    AutoMovieEngineVector3.create(
      2 * noseHalf,
      windscreenHeight,
      SPACECRAFT_PANEL,
    ),
    AutoMovieEngineVector3.create(
      0,
      sill + windscreenHeight / 2,
      nose - SPACECRAFT_PANEL / 2,
    ),
    glazing,
  );
  const brow: number = d.cabinHeight - sill - windscreenHeight;
  box(
    "nose-brow",
    AutoMovieEngineVector3.create(2 * noseHalf, brow, SPACECRAFT_PANEL),
    AutoMovieEngineVector3.create(
      0,
      d.cabinHeight - brow / 2,
      nose - SPACECRAFT_PANEL / 2,
    ),
    hull,
  );

  // The rear wall is solid around the aperture. The leaf closes on its
  // exterior face so a quarter turn leaves the passage between the jambs clear.
  const openingHalf: number = d.hatchWidth / 2;
  const jamb: number = half - openingHalf - SPACECRAFT_PANEL;
  for (const side of [-1, 1] as const)
    box(
      side < 0 ? "rear-starboard" : "rear-port",
      AutoMovieEngineVector3.create(jamb, d.cabinHeight, SPACECRAFT_PANEL),
      AutoMovieEngineVector3.create(
        side * (openingHalf + jamb / 2),
        d.cabinHeight / 2,
        rear + SPACECRAFT_PANEL / 2,
      ),
      hull,
    );
  const lintel: number = d.cabinHeight - d.hatchHeight;
  box(
    "rear-lintel",
    AutoMovieEngineVector3.create(d.hatchWidth, lintel, SPACECRAFT_PANEL),
    AutoMovieEngineVector3.create(
      0,
      d.hatchHeight + lintel / 2,
      rear + SPACECRAFT_PANEL / 2,
    ),
    hull,
  );
  box(
    "hatch-leaf",
    AutoMovieEngineVector3.create(d.hatchWidth, d.hatchHeight, SPACECRAFT_PANEL),
    AutoMovieEngineVector3.create(
      0,
      d.hatchHeight / 2,
      rear - SPACECRAFT_PANEL / 2,
    ),
    hatch,
  );
  const gripRadius: number = 0.016;
  const gripLength: number = 0.18;
  const grip: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    openingHalf - 0.15,
    1.03,
    rear - SPACECRAFT_PANEL - 2 * gripRadius,
  );
  builder.rod(
    "hatch-grip",
    gripRadius,
    AutoMovieEngineVector3.create(grip.x, grip.y - gripLength / 2, grip.z),
    AutoMovieEngineVector3.create(grip.x, grip.y + gripLength / 2, grip.z),
    { color: glazing },
  );
  volume += Math.PI * gripRadius ** 2 * gripLength;
  const bracketDepth: number = rear - SPACECRAFT_PANEL - grip.z;
  for (const end of [-1, 1] as const)
    box(
      end < 0 ? "hatch-grip-bottom" : "hatch-grip-top",
      AutoMovieEngineVector3.create(
        2 * gripRadius,
        2 * gripRadius,
        bracketDepth,
      ),
      AutoMovieEngineVector3.create(
        grip.x,
        grip.y + (end * gripLength) / 2,
        grip.z + bracketDepth / 2,
      ),
      glazing,
    );
  const walkwayZ: number = rear - d.walkwayLength / 2;
  box(
    "walkway",
    AutoMovieEngineVector3.create(
      d.hatchWidth,
      SPACECRAFT_PANEL,
      d.walkwayLength,
    ),
    AutoMovieEngineVector3.create(0, -SPACECRAFT_PANEL / 2, walkwayZ),
    deck,
  );

  // Keep the centerline clear between the rear hatch and the crew station.
  const stationX: number = half - 0.6;
  const consoleZ: number = shoulder + 0.02;
  const seatEdge: number = consoleZ - 0.66;
  const seatHeight: number = 0.46;
  const seatWidth: number = 0.52;
  const seatDepth: number = 0.48;
  const seatBack: number = 0.5;
  const consoleHeight: number = 0.86;
  const consoleWidth: number = 0.72;
  const consoleDepth: number = 0.44;
  box(
    "seat-base",
    AutoMovieEngineVector3.create(0.24, seatHeight - SPACECRAFT_PANEL, 0.24),
    AutoMovieEngineVector3.create(
      stationX,
      (seatHeight - SPACECRAFT_PANEL) / 2,
      seatEdge - seatDepth / 2,
    ),
    deck,
  );
  box(
    "seat-pan",
    AutoMovieEngineVector3.create(seatWidth, SPACECRAFT_PANEL, seatDepth),
    AutoMovieEngineVector3.create(
      stationX,
      seatHeight - SPACECRAFT_PANEL / 2,
      seatEdge - seatDepth / 2,
    ),
    glazing,
  );
  box(
    "seat-back",
    AutoMovieEngineVector3.create(seatWidth, seatBack, SPACECRAFT_PANEL),
    AutoMovieEngineVector3.create(
      stationX,
      seatHeight + seatBack / 2,
      seatEdge - seatDepth + SPACECRAFT_PANEL / 2,
    ),
    glazing,
  );
  box(
    "console-base",
    AutoMovieEngineVector3.create(0.24, consoleHeight - SPACECRAFT_PANEL, 0.24),
    AutoMovieEngineVector3.create(
      stationX,
      (consoleHeight - SPACECRAFT_PANEL) / 2,
      consoleZ,
    ),
    deck,
  );
  box(
    "console-top",
    AutoMovieEngineVector3.create(consoleWidth, SPACECRAFT_PANEL, consoleDepth),
    AutoMovieEngineVector3.create(
      stationX,
      consoleHeight - SPACECRAFT_PANEL / 2,
      consoleZ,
    ),
    glazing,
  );

  // Bracket both grips off the starboard wall on the side clear of furniture.
  const wallX: number = -half + SPACECRAFT_PANEL;
  const railStandOff: number = 0.1;
  const railHeight: number = 1.63;
  const railLength: number = 0.32;
  const railColor: string = "#dfb144";
  for (const [id, setback] of [
    ["aftHandrail", 1.2],
    ["forwardHandrail", 3.6],
  ] as const) {
    const rail: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      wallX + railStandOff,
      railHeight,
      rear + setback,
    );
    const aft: number = rail.z - railLength / 2;
    const forward: number = rail.z + railLength / 2;
    builder.rod(
      id,
      gripRadius,
      AutoMovieEngineVector3.create(rail.x, rail.y, aft),
      AutoMovieEngineVector3.create(rail.x, rail.y, forward),
      { color: railColor },
    );
    volume += Math.PI * gripRadius ** 2 * railLength;
    for (const [end, z] of [
      ["aft", aft],
      ["forward", forward],
    ] as const)
      box(
        `${id}-${end}-bracket`,
        AutoMovieEngineVector3.create(
          railStandOff,
          2 * gripRadius,
          2 * gripRadius,
        ),
        AutoMovieEngineVector3.create(wallX + railStandOff / 2, rail.y, z),
        railColor,
      );

    builder.affordance({
      id,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        rail,
        AutoMovieEngineVector3.create(1, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * gripRadius,
      length: railLength,
    });
  }

  builder.affordance({
    id: "boardingWalkway",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, walkwayZ),
    ),
    extent: null,
    width: d.hatchWidth,
    depth: d.walkwayLength,
  });
  builder.affordance({
    id: "boardingOpening",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, rear),
    ),
    extent: null,
    width: d.hatchWidth,
    height: d.hatchHeight,
  });
  builder.affordance({
    id: "boardingHatch",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(-openingHalf, d.hatchHeight / 2, rear),
    ),
    extent: null,
    travel: 90,
    parts: ["hatch-leaf", "hatch-grip", "hatch-grip-bottom", "hatch-grip-top"],
  });
  builder.affordance({
    id: "boardingHandle",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      grip,
      AutoMovieEngineVector3.create(0, 0, -1),
      UP,
    ),
    extent: null,
    grip: "power",
    aperture: 2 * gripRadius,
    length: gripLength,
    rides: "boardingHatch",
  });
  builder.affordance({
    id: "cabinFloor",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, (rear + shoulder) / 2),
    ),
    extent: null,
    width: d.hatchWidth,
    depth: shoulder - rear,
  });
  builder.affordance({
    id: "crewSeat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(stationX, seatHeight, seatEdge),
    ),
    extent: null,
    width: seatWidth,
    depth: seatDepth,
    back: seatBack,
  });
  builder.affordance({
    id: "controlConsole",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(stationX, consoleHeight, consoleZ),
    ),
    extent: null,
    width: consoleWidth,
    depth: consoleDepth,
  });
  return {
    success: true,
    value: builder.build(
      draw.derive("mass", volume * SPACECRAFT_ALUMINIUM_DENSITY),
    ),
  };
}
