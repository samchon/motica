import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieBuiltElement,
  IAutoMovieBuiltOpening,
  IAutoMovieBuiltSpace,
  IAutoMovieBuiltSurface,
  IAutoMovieGeometryError,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMoviePropSpec,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { IBuildLiftEnvironmentProps } from "./IBuildLiftEnvironmentProps";
import type { IBuildLiftEnvironmentResult } from "./IBuildLiftEnvironmentResult";
import type { ILiftStopHeightsStop } from "./ILiftStopHeightsStop";
import { LIFT_LEAVES as LEAVES } from "./LIFT_LEAVES";
import { boxLiftShaftParts } from "./boxLiftShaftParts";
import { isolatedLiftModel as isolated } from "./isolatedLiftModel";
import { liftBoxPart as boxPart } from "./liftBoxPart";
import { liftElement as element } from "./liftElement";
import { liftLandingOperation as landingOperation } from "./liftLandingOperation";
import { liftLandingSpace } from "./liftLandingSpace";
import { liftLeafCorner as leafCorner } from "./liftLeafCorner";
import { liftProp as asProp } from "./liftProp";
import { liftRectangle as rectangle } from "./liftRectangle";
import { liftShaftParts } from "./liftShaftParts";

/**
 * Assemble the cab, hoistway and declared landings on a single lift axis. The
 * stock cab sets both door layers and the width of the boarding strips. Each
 * landing has a fixed call plate and a full bearing surface. The lift unit's
 * connector records each stopped location for admission by the building engine.
 * All transforms inside the model are in metres.
 */
export function buildLiftEnvironment(
  props: IBuildLiftEnvironmentProps,
): IAutoMovieResult<IBuildLiftEnvironmentResult, IAutoMovieArchetypeError | IAutoMovieGeometryError, null> {
  const { context, car, gap, landingDepth, stops, first } = props;
  const root: string = "shaft";
  const minimum: number = stops[0]!.height;
  const maximum: number = stops[stops.length - 1]!.height;
  const aperture: number = car.affordance("entrance").width!;
  const doorHeight: number = car.affordance("entrance").height!;
  const width: number = car.affordance("floor").width!;
  const depth: number = car.affordance("floor").depth!;
  const leafThickness: number = boxPart(car, "leftDoor-leaf").geometry.shape
    .depth;
  const side: ReturnType<typeof boxPart> = boxPart(car, "side-left");
  const wallThickness: number = side.geometry.shape.width;
  if (gap <= leafThickness)
    return refuseArchetypeOperation({
      archetype: "lift",
      axis: "gap",
      kind: "parameter",
      value: gap,
      reason: `Lift ${context.id} gap must exceed the cab leaf thickness of ${leafThickness} metres.`,
      fix: "Increase the gap beyond the cab leaf thickness.",
      feasible: { kind: "range", minimum: leafThickness, maximum: null, open: "minimum", unit: "m" },
    });
  const shaftWidth: number =
    2 * (Math.max(width / 2 + wallThickness, aperture) + gap + wallThickness);
  const back: number = -depth - 2 * wallThickness - gap;
  const front: number = gap + leafThickness + wallThickness;
  const bottom: number = minimum - wallThickness;
  const top: number = maximum + car.dimensions.height! + 2 * wallThickness;
  const shaftHeight: number = top - bottom;
  const floorMaterial: string | null = boxPart(car, "floor").material;
  const shaft = liftShaftParts({
    width: shaftWidth,
    height: shaftHeight,
    thickness: wallThickness,
    openings: stops.map((sill) => ({
      id: sill.id,
      x: (shaftWidth - aperture) / 2,
      y: sill.height - bottom,
      width: aperture,
      height: doorHeight,
    })),
    centerY: (top + bottom) / 2,
    front,
    back,
    material: side.material,
  });
  if (!shaft.success) return shaft;
  const walls: IAutoMovieModel = isolated(car, `${context.id}/walls`, shaft.value);
  const cab: IAutoMovieModel = isolated(
    car,
    `${context.id}/cab`,
    car.parts.filter(
      (part: IAutoMovieModelPart): boolean =>
        part.id !== "call-station" &&
        !LEAVES.some((leaf): boolean => part.id === `${leaf}-leaf`),
    ),
    [
      car.affordance("entrance"),
      car.affordance("floor"),
      { ...car.affordance("floor"), id: "sill", width: aperture },
    ],
  );
  const callPart: ReturnType<typeof boxPart> = boxPart(car, "call-station");
  const callShift: number =
    front -
    (callPart.transform.translation.z - callPart.geometry.shape.depth / 2);
  const models: IAutoMovieModel[] = [walls, cab];
  const runtimeProps: IAutoMoviePropSpec[] = [asProp(cab)];
  const elements: IAutoMovieBuiltElement[] = [
    {
      id: root,
      kind: "shaft",
      parent: null,
      transform: context.frame,
      space: root,
      model: null,
    },
    element(
      "walls",
      "shaft-walls",
      root,
      root,
      AutoMovieEngineVector3.create(0, 0, 0),
      walls.id,
    ),
    element(
      "cab",
      "cab",
      root,
      root,
      AutoMovieEngineVector3.create(0, minimum, 0),
      cab.id,
    ),
  ];
  const spaces: IAutoMovieBuiltSpace[] = [
    { id: root, kind: "shaft", parent: null, cells: [] },
  ];
  const surfaces: IAutoMovieBuiltSurface[] = [];
  const anchors: Record<string, IAutoMovieTransform> = Object.create(null);
  function world(x: number, y: number, z: number): IAutoMovieVector3 {
    return AutoMovieArchetypeFrame.point(
      context.frame,
      AutoMovieEngineVector3.create(x, y, z),
    );
  }
  function anchorFrame(x: number, y: number, z: number): IAutoMovieTransform {
    return AutoMovieArchetypeFrame.compose(
      context.frame,
      AutoMovieArchetypeFrame.upright(AutoMovieEngineVector3.create(x, y, z)),
    );
  }
  function leafOffset(
    leaf: "leftDoor" | "rightDoor",
    opened: boolean,
  ): IAutoMovieVector3 {
    const slider: IAutoMovieAffordance = car.affordance(leaf);
    return AutoMovieEngineVector3.scale(
      AutoMovieArchetypeFrame.axis(slider.frame, "x"),
      opened ? slider.travel! : 0,
    );
  }
  for (const leaf of LEAVES) {
    const part: IAutoMovieModelPart = boxPart(car, `${leaf}-leaf`);
    const id: string = `cab/${leaf}`;
    const model: IAutoMovieModel = isolated(car, `${context.id}/${id}`, [part]);
    models.push(model);
    elements.push(
      element(
        id,
        "cab-door",
        "cab",
        root,
        leafOffset(leaf, first.doors === "open"),
        model.id,
      ),
    );
  }

  for (const { id, height } of stops) {
    const local: string = `stops/${id}`;
    const landing: string = `${local}/landing`;
    const call: string = `${local}/call`;
    const doors: string = `${local}/doors`;
    const landingFloor: IAutoMovieAffordance = {
      id: "floor",
      kind: "surface",
      extent: null,
      width: shaftWidth,
      depth: landingDepth,
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, 0, landingDepth / 2),
      ),
    };
    const landingModel: IAutoMovieModel = isolated(
      car,
      `${context.id}/${landing}`,
      [
        boxLiftShaftParts(
          "slab",
          floorMaterial,
          shaftWidth,
          wallThickness,
          landingDepth,
          AutoMovieEngineVector3.create(
            0,
            -wallThickness / 2,
            landingDepth / 2,
          ),
        ),
      ],
      [landingFloor, { ...landingFloor, id: "sill", width: aperture }],
    );
    const callModel: IAutoMovieModel = isolated(
      car,
      `${context.id}/${call}`,
      [callPart],
      [car.affordance("call")],
    );
    models.push(landingModel, callModel);
    runtimeProps.push(asProp(landingModel), asProp(callModel));
    elements.push(
      element(
        landing,
        "landing-floor",
        root,
        local,
        AutoMovieEngineVector3.create(0, height, gap),
        landingModel.id,
      ),
      element(
        call,
        "call-button",
        root,
        local,
        AutoMovieEngineVector3.create(0, height, callShift),
        callModel.id,
      ),
      element(
        doors,
        "landing-doors",
        root,
        local,
        AutoMovieEngineVector3.create(0, height, gap),
        null,
      ),
    );
    // A landing leaf's element stands at its closed leaf's least corner, so
    // the opening panel's `width` by `height` rectangle from that origin is
    // the leaf for either side; the opening's state slides it open.
    for (const leaf of LEAVES) {
      const leafId: string = `${doors}/${leaf}`;
      const part: ReturnType<typeof boxPart> = boxPart(car, `${leaf}-leaf`);
      const corner: IAutoMovieVector3 = leafCorner(part);
      const model: IAutoMovieModel = isolated(car, `${context.id}/${leafId}`, [
        {
          ...part,
          transform: {
            ...part.transform,
            translation: AutoMovieEngineVector3.subtract(
              part.transform.translation,
              corner,
            ),
          },
        },
      ]);
      models.push(model);
      elements.push(
        element(leafId, "landing-door", doors, local, corner, model.id),
      );
    }
    const sill: IAutoMovieTransform = anchorFrame(0, height, 0);
    const { space, support }: ReturnType<typeof liftLandingSpace> =
      liftLandingSpace(
        local,
        context.id,
        root,
        sill,
        shaftWidth,
        doorHeight,
        gap,
        landingDepth,
      );
    spaces.push(space);
    surfaces.push(support);
    anchors[id] = sill;
    anchors[`${id}/approach`] = anchorFrame(0, height, gap + landingDepth);
    anchors[`${id}/call`] = AutoMovieArchetypeFrame.compose(
      anchorFrame(0, height, callShift),
      car.affordance("call").frame,
    );
  }
  const rise: number = maximum - minimum;
  const value: IBuildLiftEnvironmentResult = {
    anchors,
    props: runtimeProps,
    environment: {
      id: context.id,
      version: 1,
      units: "meter",
      buildings: [{ id: "lift", element: root, space: root }],
      models,
      modelReferences: [],
      elements,
      spaces,
      boundaries: [
        {
          id: "front",
          kind: "wall",
          spaces: [root],
          elements: ["walls"],
          face: {
            origin: world(0, bottom, front - wallThickness / 2),
            rotation: context.frame.rotation,
            outline: rectangle(-shaftWidth / 2, 0, shaftWidth / 2, shaftHeight),
            thickness: wallThickness,
          },
        },
      ],
      openings: stops.map(
        ({ id, height }: ILiftStopHeightsStop): IAutoMovieBuiltOpening => ({
          id: `stops/${id}/opening`,
          kind: "lift-door",
          boundary: "front",
          fill: `stops/${id}/doors`,
          profile: {
            outline: rectangle(
              -aperture / 2,
              height - bottom,
              aperture / 2,
              height - bottom + doorHeight,
            ),
          },
          operation: landingOperation(
            car,
            `stops/${id}/doors`,
            first.stop === id && first.doors === "open",
          ),
        }),
      ),
      connectors: [
        {
          id: "travel",
          kind: "lift",
          from: `stops/${stops[0]!.id}`,
          to: `stops/${stops[stops.length - 1]!.id}`,
          bidirectional: true,
          route: [world(0, minimum, 0), world(0, maximum, 0)],
          width: aperture,
          clearHeight: doorHeight,
          elements: ["cab"],
          landings: stops
            .slice(1, -1)
            .map(({ id, height }: ILiftStopHeightsStop) => ({
              space: `stops/${id}`,
              at: (height - minimum) / rise,
            })),
          operation: {
            carriages: [
              {
                id: "cab",
                element: "cab",
                motion: {
                  kind: "prismatic",
                  axis: AutoMovieEngineVector3.create(0, 1, 0),
                  min: 0,
                  max: rise,
                },
              },
            ],
            states: stops.map(({ id, height }: ILiftStopHeightsStop) => ({
              id,
              drive: "still",
              carriages: [
                {
                  carriage: "cab",
                  value: height - minimum,
                  serves: `stops/${id}`,
                },
              ],
            })),
            state: first.stop,
          },
        },
      ],
      surfaces,
      walkable: surfaces.map(
        (entry: IAutoMovieBuiltSurface): string => entry.surface.id,
      ),
    },
  };
  return { success: true, value, warnings: shaft.warnings };
}
