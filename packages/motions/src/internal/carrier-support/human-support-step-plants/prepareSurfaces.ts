import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { UP as HUMAN_SUPPORT_STEP_DATA_UP } from "../../reference-frames/UP";
import type { ISurface as IHumanSupportStepPlantsSurface } from "./ISurface";
import type { ISurfaceSite as IHumanSupportStepPlantsSurfaceSite } from "./ISurfaceSite";
import type { ISurfacesContext as IHumanSupportStepPlantsSurfacesContext } from "./ISurfacesContext";

type Surfaces = IAutoMovieResult<IHumanSupportStepPlantsSurface[], IAutoMovieMotionError>;

/**
 * A support's declared surfaces in the world at a second.
 * Parameter context: The step's context.
 * Parameter prop: The support.
 * Returns: A reader of the surfaces at a second of the step.
 */
export function prepareSurfaces(
  context: IHumanSupportStepPlantsSurfacesContext,
  prop: string,
): (t: number) => Surfaces {
  const offset: number = context.offset;
  const reader: ReturnType<IHumanSupportStepPlantsSurfacesContext["prop"]> = context.prop(
    prop,
  );
  const items: IHumanSupportStepPlantsSurfaceSite[] = (
    reader.prop.affordances ?? []
  ).flatMap((item: IAutoMovieAffordance): IHumanSupportStepPlantsSurfaceSite[] =>
    item.kind === "surface"
      ? [{ item, read: reader.prepareSite?.(item.id) }]
      : [],
  );
  return (t: number): Surfaces => {
    const seconds: number = offset + t;
    const warnings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    // The support's frame is read once, when the first surface without a
    // displayed site of its own needs it.
    const shown: (IAutoMovieRigidTransform | null | undefined)[] = items.map(
      ({ read }: IHumanSupportStepPlantsSurfaceSite): IAutoMovieRigidTransform | null | undefined => {
        if (read === undefined) return undefined;
        const result: ReturnType<typeof read> = read(seconds);
        warnings.push(...(result.warnings ?? []));
        if (!result.success) errors.push(...result.errors);
        return result.value;
      },
    );
    const frame:
      | Pick<IAutoMovieRigidTransform, "position" | "rotation">
      | undefined = shown.some(
      (site: IAutoMovieRigidTransform | null | undefined): boolean =>
        site === undefined,
    )
      ? reader.frame(seconds)
      : undefined;
    function placed(
      item: IAutoMovieAffordance,
      origin: Pick<IAutoMovieRigidTransform, "position" | "rotation">,
    ): IAutoMovieRigidTransform {
      return {
        position: AutoMovieEngineVector3.add(
          origin.position,
          AutoMovieEngineQuaternion.rotateVector(
            origin.rotation,
            item.frame.translation,
          ),
        ),
        rotation: AutoMovieEngineQuaternion.multiply(
          origin.rotation,
          item.frame.rotation,
        ),
      };
    }
    const value: IHumanSupportStepPlantsSurface[] = items
      .flatMap(({ item }: IHumanSupportStepPlantsSurfaceSite, index: number): IHumanSupportStepPlantsSurface[] => {
        const displayed: IAutoMovieRigidTransform | null | undefined = shown[index];
        if (displayed === null) return [];
        const site: IAutoMovieRigidTransform =
          displayed ?? placed(item, frame!);
        return [{
          id: item.id,
          origin: site.position,
          rotation: site.rotation,
          width: item.width ?? Infinity,
          depth: item.depth ?? Infinity,
        }];
      })
      .filter(
        (surface: IHumanSupportStepPlantsSurface): boolean =>
          AutoMovieEngineQuaternion.rotateVector(
            surface.rotation,
            HUMAN_SUPPORT_STEP_DATA_UP,
          ).y >=
          1 - 1e-8,
      );
    const notes: Pick<Surfaces, "warnings"> = warnings.length === 0 ? {} : { warnings };
    return errors.length === 0
      ? { success: true, value, ...notes }
      : { success: false, value, errors, ...notes };
  };
}
