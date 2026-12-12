import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCyclingHelmet } from "../../props/AutoMovieArchetypeCyclingHelmet";
import { CYCLING_HELMET_COLOR } from "./CYCLING_HELMET_COLOR";
import { CYCLING_HELMET_LOWER_RISE } from "./CYCLING_HELMET_LOWER_RISE";
import { CYCLING_HELMET_LOWER_SCALE } from "./CYCLING_HELMET_LOWER_SCALE";
import { CYCLING_HELMET_SECTORS } from "./CYCLING_HELMET_SECTORS";
import { CYCLING_HELMET_SIDE_RISE } from "./CYCLING_HELMET_SIDE_RISE";
import { CYCLING_HELMET_TOP_SCALE } from "./CYCLING_HELMET_TOP_SCALE";
import { CYCLING_HELMET_UPPER_RISE } from "./CYCLING_HELMET_UPPER_RISE";
import { CYCLING_HELMET_UPPER_SCALE } from "./CYCLING_HELMET_UPPER_SCALE";
import type { ICyclingHelmetScaleSection } from "./ICyclingHelmetScaleSection";
import { WORN_PROP_DRAW_SHELL } from "./WORN_PROP_DRAW_SHELL";
import { cyclingHelmetRing } from "./cyclingHelmetRing";
import { prepareWornPropDraw } from "./prepareWornPropDraw";

/** Build a cycling helmet with its rim at model Y zero and front along `+Z`. */
export function createCyclingHelmetArchetype(
  params: AutoMovieArchetypeCyclingHelmet.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeCyclingHelmet.Affordance, AutoMovieArchetypeCyclingHelmet.Dimension> {
  const admitted = prepareWornPropDraw<AutoMovieArchetypeCyclingHelmet.Affordance>(
    "helmet",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const halfWidth: number = d.width / 2;
  const halfDepth: number = d.depth / 2;
  const crown: number = d.height - WORN_PROP_DRAW_SHELL;
  const capScale: number =
    CYCLING_HELMET_UPPER_SCALE +
    ((CYCLING_HELMET_TOP_SCALE - CYCLING_HELMET_UPPER_SCALE) * (crown / d.height - CYCLING_HELMET_UPPER_RISE)) /
      (1 - CYCLING_HELMET_UPPER_RISE);
  const sections: readonly ICyclingHelmetScaleSection[] = [
    { height: 0, scale: 1 },
    {
      height: CYCLING_HELMET_LOWER_RISE * d.height,
      scale: CYCLING_HELMET_LOWER_SCALE,
    },
    {
      height: CYCLING_HELMET_UPPER_RISE * d.height,
      scale: CYCLING_HELMET_UPPER_SCALE,
    },
    { height: crown, scale: capScale },
  ];
  const outer: readonly IAutoMovieVector3[][] = sections.map(outerRing);
  const inner: readonly IAutoMovieVector3[][] = sections.map(innerRing);

  // The cap seam lies on the original outer slope. Its lower face makes the
  // actual underside the wear socket touches, above the open rim and walls.
  builder.convex(
    "shell",
    [
      ...outer[outer.length - 1]!,
      ...cyclingHelmetRing(d.height, CYCLING_HELMET_TOP_SCALE, halfWidth, halfDepth),
    ],
    undefined,
    { color: CYCLING_HELMET_COLOR },
  );
  for (let band: number = 0; band < sections.length - 1; ++band) {
    for (let sector: number = 0; sector < CYCLING_HELMET_SECTORS; ++sector) {
      const next: number = (sector + 1) % CYCLING_HELMET_SECTORS;
      const corners: readonly IAutoMovieVector3[] = [
        outer[band]![sector]!,
        outer[band]![next]!,
        inner[band]![sector]!,
        inner[band]![next]!,
        outer[band + 1]![sector]!,
        outer[band + 1]![next]!,
        inner[band + 1]![sector]!,
        inner[band + 1]![next]!,
      ];
      const centre: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
        corners.reduce(
          AutoMovieEngineVector3.add,
          AutoMovieEngineVector3.create(0, 0, 0),
        ),
        1 / corners.length,
      );
      builder.convex(
        `shell-wall-${band}-${sector}`,
        corners.map(local),
        centre,
        { color: CYCLING_HELMET_COLOR },
      );

      function local(point: IAutoMovieVector3): IAutoMovieVector3 {
        return AutoMovieEngineVector3.subtract(point, centre);
      }
    }
  }

  // A helmet is held by its sides: a hand takes one side wall with its palm
  // on the shell's outside, the fingers up over the dome and closing on it,
  // and the other hand takes the opposite wall to put it on, the shell held
  // between both palms (motorcycle and bicycle helmet manuals: LS2's, the
  // shell spread by both hands at its sides and seated on the head; an AS/NZ
  // bicycle helmet's, both hands at its sides). The `hold` is the right side
  // (-X), the one a hand takes to lift or carry it; the `brace` mirrors it on
  // the left (+X). Each sits on the outer wall `SIDE_RISE` of the height up,
  // on the band between the two rings around that height, facing out of the
  // wall, the fingers along the wall toward the crown.
  // The band the hold lies on, its rings' rises and scales.
  const [below, above]: readonly [ICyclingHelmetScaleSection, ICyclingHelmetScaleSection] =
    CYCLING_HELMET_SIDE_RISE <= CYCLING_HELMET_LOWER_RISE
      ? [
          { height: 0, scale: 1 },
          {
            height: CYCLING_HELMET_LOWER_RISE,
            scale: CYCLING_HELMET_LOWER_SCALE,
          },
        ]
      : [
          {
            height: CYCLING_HELMET_LOWER_RISE,
            scale: CYCLING_HELMET_LOWER_SCALE,
          },
          {
            height: CYCLING_HELMET_UPPER_RISE,
            scale: CYCLING_HELMET_UPPER_SCALE,
          },
        ];
  for (const [id, sign] of [
    ["hold", -1],
    ["brace", 1],
  ] as const) {
    const rise: number = CYCLING_HELMET_SIDE_RISE * d.height;
    const scale: number =
      below.scale +
      ((above.scale - below.scale) * (CYCLING_HELMET_SIDE_RISE - below.height)) /
        (above.height - below.height);
    // Up the wall along its band, toward the crown.
    const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: -sign * (below.scale - above.scale) * halfWidth,
      y: (above.height - below.height) * d.height,
      z: 0,
    });
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        { x: sign * scale * halfWidth, y: rise, z: 0 },
        // Out of the wall: the along direction turned a quarter outward.
        { x: sign * along.y, y: -sign * along.x, z: 0 },
        along,
      ),
      extent: null,
      grip: "power",
      aperture: WORN_PROP_DRAW_SHELL,
    });
  }
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      { x: 0, y: crown, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };

  function outerRing(section: ICyclingHelmetScaleSection): IAutoMovieVector3[] {
    return cyclingHelmetRing(
      section.height,
      section.scale,
      halfWidth,
      halfDepth,
    );
  }

  // Both rings at a section follow the same rays. Adjacent wall cells then
  // share faces, keeping the cavity open without overlapping solid volumes.
  function innerRing(section: ICyclingHelmetScaleSection): IAutoMovieVector3[] {
    return cyclingHelmetRing(
      section.height,
      section.scale - WORN_PROP_DRAW_SHELL / halfWidth,
      halfWidth,
      halfDepth,
    );
  }
}
