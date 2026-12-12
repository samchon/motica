import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeScenicShip } from "../../vehicles/AutoMovieArchetypeScenicShip";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { UP } from "../world-axes/UP";
import type { IScenicShipProfile } from "./IScenicShipProfile";
import { SCENIC_SHIP_BENCH } from "./SCENIC_SHIP_BENCH";
import { SCENIC_SHIP_PASSAGE } from "./SCENIC_SHIP_PASSAGE";
import { SCENIC_SHIP_PROFILES } from "./SCENIC_SHIP_PROFILES";
import { SCENIC_SHIP_UNITS } from "./SCENIC_SHIP_UNITS";
import { bandsScenicShip } from "./bandsScenicShip";

/** A rigid, fictional ship for people on deck. */
export function createScenicShipArchetype(
  params: AutoMovieArchetypeScenicShip.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeScenicShip.Affordance,
  AutoMovieArchetypeScenicShip.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const kind: AutoMovieArchetypeScenicShip.Kind = params.kind;
  if (!Object.hasOwn(SCENIC_SHIP_PROFILES, kind))
    return refusedArchetypeConstruction([createArchetypeError({
      kind: "parameter",
      archetype: "scenic ship",
      axis: "kind",
      value: kind,
      feasible: { kind: "alternatives", values: Object.keys(SCENIC_SHIP_PROFILES) },
      reason: "no authored hull has the requested profile",
      fix: "select one of the documented ship profiles",
    })]);
  const profile: IScenicShipProfile = SCENIC_SHIP_PROFILES[kind];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeScenicShip.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "scenic ship",
      SCENIC_SHIP_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeScenicShip.Dimension, number> =
    draw.dimensions(bandsScenicShip(profile));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeScenicShip.Affordance,
    AutoMovieArchetypeScenicShip.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name:
      kind === "oared"
        ? "oared ship"
        : kind === "squareSail"
          ? "square-rigged ship"
          : "wheelhouse vessel",
    draw,
    material: kind === "wheelhouse" ? "steel" : "wood",
  });
  const halfBeam: number = d.beam / 2;
  const deckY: number = d.freeboard;
  const sections: readonly (readonly [z: number, halfWidth: number])[] = [
    [-d.length / 2, profile.stern * halfBeam],
    [-d.length / 3, halfBeam],
    [d.length / 3, halfBeam],
    [d.length / 2, halfBeam * 0.035],
  ];

  // All trajectories meet the same waterline section. The upper hull's flat top carries the performers.
  sections.reduce((aft: (typeof sections)[number], fore: (typeof sections)[number], k: number): (typeof sections)[number] => {
    const index: number = k - 1;
    for (const [
      trajectory,
      lowerY,
      lowerWidth,
      upperY,
      upperWidth,
      color,
    ] of [
      ["bottom", -d.draft, 0.44, 0, 0.87, "#8b4e35"],
      [
        "topsides",
        0,
        0.87,
        deckY,
        1,
        kind === "wheelhouse" ? "#344d62" : "#634b37",
      ],
    ] as const) {
      const points: IAutoMovieVector3[] = [];
      for (const [z, width] of [aft, fore])
        for (const side of [-1, 1])
          points.push(
            AutoMovieEngineVector3.create(
              side * width * lowerWidth,
              lowerY,
              z,
            ),
            AutoMovieEngineVector3.create(
              side * width * upperWidth,
              upperY,
              z,
            ),
          );
      builder.convex(`hull-${trajectory}-${index}`, points, undefined, {
        color,
      });
    }

    // A rail on the entry side stops at the two edges of the gap.
    const railY: number = deckY + SCENIC_SHIP_PASSAGE.rail;
    for (const side of [-1, 1]) {
      const byGap: boolean = side === 1 && aft[0] < 0 && fore[0] > 0;
      const runs: readonly (readonly [
        IAutoMovieVector3,
        IAutoMovieVector3,
      ])[] = byGap
        ? [
            [
              AutoMovieEngineVector3.create(aft[1], railY, aft[0]),
              AutoMovieEngineVector3.create(
                halfBeam,
                railY,
                -SCENIC_SHIP_PASSAGE.gap / 2,
              ),
            ],
            [
              AutoMovieEngineVector3.create(halfBeam, railY, SCENIC_SHIP_PASSAGE.gap / 2),
              AutoMovieEngineVector3.create(fore[1], railY, fore[0]),
            ],
          ]
        : [
            [
              AutoMovieEngineVector3.create(side * aft[1], railY, aft[0]),
              AutoMovieEngineVector3.create(side * fore[1], railY, fore[0]),
            ],
          ];
      for (const [run, [from, to]] of runs.entries()) {
        const key: string = `${index}-${side}-${run}`;
        builder.rod(`rail-${key}`, SCENIC_SHIP_PASSAGE.radius, from, to, {
          color: "#beac8d",
        });
        builder.rod(
          `post-${key}-aft`,
          SCENIC_SHIP_PASSAGE.radius,
          AutoMovieEngineVector3.create(from.x, deckY, from.z),
          from,
          { color: "#beac8d" },
        );
        if ((byGap && to.z < 0) || index === sections.length - 2)
          builder.rod(
            `post-${key}-fore`,
            SCENIC_SHIP_PASSAGE.radius,
            AutoMovieEngineVector3.create(to.x, deckY, to.z),
            to,
            { color: "#beac8d" },
          );
      }
    }
    return fore;
  });

  const walkwayX: number = halfBeam - SCENIC_SHIP_PASSAGE.width / 2;
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(walkwayX, deckY, 0),
    ),
    extent: null,
    width: SCENIC_SHIP_PASSAGE.width,
    depth: (2 * d.length) / 3,
  });
  builder.affordance({
    id: "boarding",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(walkwayX, deckY, 0),
      UP,
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    width: SCENIC_SHIP_PASSAGE.gap - 2 * SCENIC_SHIP_PASSAGE.radius,
    depth: SCENIC_SHIP_PASSAGE.width,
  });

  const aftZ: number = -d.length * 0.24;
  const helmZ: number =
    kind === "wheelhouse" ? d.length * 0.16 : -d.length * 0.322;
  for (const [id, z, depth] of [
    ["aftDeck", aftZ, d.length * 0.07],
    ["helm", helmZ, 0.75],
  ] as const)
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, deckY, z),
      ),
      extent: null,
      width: id === "helm" ? 0.85 : d.beam * 0.38,
      depth,
    });

  if (kind === "oared") {
    const seatX: number = halfBeam - SCENIC_SHIP_PASSAGE.width - SCENIC_SHIP_BENCH.width / 2;
    const seatY: number = deckY + SCENIC_SHIP_BENCH.height;
    for (const [index, fraction] of [
      [0, -0.19],
      [1, -0.09],
      [2, 0.09],
      [3, 0.19],
    ] as const)
      for (const [label, side] of [
        ["port", 1],
        ["starboard", -1],
      ] as const) {
        const id: AutoMovieArchetypeScenicShip.Affordance = `rower-${label}-${index}`;
        const x: number = side * seatX;
        const z: number = fraction * d.length;
        builder.box(
          `bench-${id}`,
          AutoMovieEngineVector3.create(
            SCENIC_SHIP_BENCH.width,
            SCENIC_SHIP_BENCH.thickness,
            SCENIC_SHIP_BENCH.depth,
          ),
          AutoMovieEngineVector3.create(
            x,
            seatY - SCENIC_SHIP_BENCH.thickness / 2,
            z,
          ),
          { color: "#ad7d4e", surface: "wood" },
        );
        builder.box(
          `bench-support-${id}`,
          AutoMovieEngineVector3.create(
            SCENIC_SHIP_BENCH.width * 0.55,
            SCENIC_SHIP_BENCH.height - SCENIC_SHIP_BENCH.thickness,
            SCENIC_SHIP_BENCH.depth * 0.5,
          ),
          AutoMovieEngineVector3.create(
            x,
            deckY + (SCENIC_SHIP_BENCH.height - SCENIC_SHIP_BENCH.thickness) / 2,
            z,
          ),
          { color: "#715338" },
        );
        builder.affordance({
          id,
          kind: "seat",
          frame: AutoMovieArchetypeFrame.facing(
            AutoMovieEngineVector3.create(
              x,
              seatY,
              z - SCENIC_SHIP_BENCH.depth / 2,
            ),
            UP,
            AutoMovieEngineVector3.create(0, 0, -1),
          ),
          extent: null,
          width: SCENIC_SHIP_BENCH.width,
          depth: SCENIC_SHIP_BENCH.depth,
        });

        // Fixed oars begin outside the walking lane and hang clear of the water.
        const bladeX: number = side * (halfBeam + 1.2);
        const bladeY: number = 0.16;
        builder.rod(
          `oar-${id}`,
          0.025,
          AutoMovieEngineVector3.create(
            side * halfBeam,
            deckY + SCENIC_SHIP_PASSAGE.rail * 0.5,
            z,
          ),
          AutoMovieEngineVector3.create(bladeX, bladeY, z - 0.25),
          { color: "#ad7d4e" },
        );
        builder.box(
          `blade-${id}`,
          AutoMovieEngineVector3.create(0.38, 0.07, 0.17),
          AutoMovieEngineVector3.create(bladeX, bladeY, z - 0.25),
          { color: "#ad7d4e" },
        );
        builder.rod(
          `oar-stanchion-${id}`,
          SCENIC_SHIP_PASSAGE.radius,
          AutoMovieEngineVector3.create(side * halfBeam, deckY, z),
          AutoMovieEngineVector3.create(
            side * halfBeam,
            deckY + SCENIC_SHIP_PASSAGE.rail,
            z,
          ),
          { color: "#beac8d" },
        );
      }
  } else if (kind === "squareSail") {
    for (const [index, fraction, heightFactor] of [
      [0, -0.17, 1.25],
      [1, 0.035, 1.65],
      [2, 0.25, 1.45],
    ] as const) {
      const z: number = fraction * d.length;
      const height: number = d.beam * heightFactor;
      builder.rod(
        `mast-${index}`,
        0.12,
        AutoMovieEngineVector3.create(0, deckY, z),
        AutoMovieEngineVector3.create(0, deckY + height, z),
        { color: "#604331" },
      );
      for (const tier of [0, 1]) {
        const y: number = deckY + height * (0.57 + tier * 0.31);
        const width: number = d.beam * (0.95 - tier * 0.26);
        builder.rod(
          `yard-${index}-${tier}`,
          0.055,
          AutoMovieEngineVector3.create(-width / 2, y, z),
          AutoMovieEngineVector3.create(width / 2, y, z),
          { color: "#604331" },
        );
        const sail: IAutoMovieVector3[] = [];
        for (const side of [-1, 1])
          for (const thickness of [-0.035, 0.035])
            sail.push(
              AutoMovieEngineVector3.create(
                (side * width) / 2,
                y,
                z + thickness,
              ),
              AutoMovieEngineVector3.create(
                side * width * 0.43,
                y - height * 0.24,
                z + 0.38 + thickness,
              ),
            );
        builder.convex(`sail-${index}-${tier}`, sail, undefined, {
          color: "#e5d5b7",
        });
      }
    }
  } else {
    const roofY: number = deckY + 2.15;
    const houseWidth: number = d.beam * 0.49;
    const houseLength: number = d.length * 0.23;
    const houseFront: number = helmZ + houseLength / 2;
    const houseBack: number = helmZ - houseLength / 2;
    builder.box(
      "wheelhouse-roof",
      AutoMovieEngineVector3.create(houseWidth, 0.14, houseLength),
      AutoMovieEngineVector3.create(0, roofY, helmZ),
      { color: "#d8dadd" },
    );
    builder.box(
      "wheelhouse-front",
      AutoMovieEngineVector3.create(houseWidth, 1.05, 0.12),
      AutoMovieEngineVector3.create(0, deckY + 0.525, houseFront - 0.06),
      { color: "#d8dadd" },
    );
    builder.box(
      "wheelhouse-window",
      AutoMovieEngineVector3.create(houseWidth, roofY - deckY - 1.05, 0.065),
      AutoMovieEngineVector3.create(
        0,
        (roofY + deckY + 1.05) / 2,
        houseFront - 0.045,
      ),
      { color: "#557485" },
    );
    for (const side of [-1, 1]) {
      const x: number = side * (houseWidth / 2 - 0.06);
      builder.box(
        `wheelhouse-side-${side}`,
        AutoMovieEngineVector3.create(0.12, 1.05, houseLength),
        AutoMovieEngineVector3.create(x, deckY + 0.525, helmZ),
        { color: "#d8dadd" },
      );
      for (const [end, z] of [
        ["aft", houseBack + 0.06],
        ["fore", houseFront - 0.06],
      ] as const)
        builder.box(
          `wheelhouse-pillar-${side}-${end}`,
          AutoMovieEngineVector3.create(0.12, roofY - deckY - 1.05, 0.12),
          AutoMovieEngineVector3.create(x, (roofY + deckY + 1.05) / 2, z),
          { color: "#d8dadd" },
        );
    }
  }

  // A plain pedestal gives the performer a screen-facing direction marker.
  builder.box(
    "helm-pedestal",
    AutoMovieEngineVector3.create(0.36, 0.9, 0.24),
    AutoMovieEngineVector3.create(0, deckY + 0.45, helmZ + 0.6),
    { color: "#695442" },
  );
  return { success: true, value: builder.build(d.mass) };
}
