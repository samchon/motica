import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformancePropMaterial } from "../../human-performance-reading/IHumanPerformancePropMaterial";
import { prepareFirstHumanBinding } from "../../reference-frames/prepareFirstHumanBinding";
import { humanMaterialContactPerimeter } from "../geometry/humanMaterialContactPerimeter";
import { HUMAN_PERFORMANCE_PROP_MATERIAL } from "./HUMAN_PERFORMANCE_PROP_MATERIAL";
import type { IHumanMaterialContactSnapshot } from "./IHumanMaterialContactSnapshot";
import type { IHumanPerformancePropMaterialReader } from "./IHumanPerformancePropMaterialReader";
import type { IHumanPreparedMaterialContactSite } from "./IHumanPreparedMaterialContactSite";
import type { MaterialSite } from "./MaterialSite";
import { readHumanMaterialContactSnapshot } from "./readHumanMaterialContactSnapshot";

/**
 * Snapshot a named face's perimeter at the plan's chosen key. Later site
 * reads follow the displayed articulation with that same perimeter.
 */
export function prepareHumanMaterialContact(
  reader: IHumanPerformancePropMaterialReader,
  id: string,
): (
  t: number,
  snapshot?: IHumanMaterialContactSnapshot,
) => IHumanPreparedMaterialContactSite | undefined {
  const performance: IHumanPerformancePropMaterial | undefined =
    reader[HUMAN_PERFORMANCE_PROP_MATERIAL];
  type Read = ReturnType<IHumanPerformancePropMaterial["prepareSite"]>;
  const readSite: () => Read | undefined = prepareFirstHumanBinding((): Read | undefined => {
    return reader.prepareSite?.(id) ?? performance?.prepareSite(id);
  });
  function selected(
    declarations: readonly IAutoMovieAffordance[],
  ): IAutoMovieAffordance | undefined {
    return declarations.find((item: IAutoMovieAffordance): boolean => item.id === id);
  }
  function prepareSite(
    named: IAutoMovieAffordance | undefined,
  ): MaterialSite | null {
    if (named === undefined) return null;
    const perimeter: readonly IAutoMovieVector3[] | undefined =
      humanMaterialContactPerimeter(named);
    if (perimeter === undefined) return null;
    const outline: readonly IAutoMovieVector3[] = perimeter;
    const local: IAutoMovieRigidTransform = {
      position: named.frame.translation,
      rotation: named.frame.rotation,
    };
    function face(
      t: number,
      snap?: IHumanMaterialContactSnapshot,
    ): ReturnType<IHumanPreparedMaterialContactSite["opening"]> {
      const sampled: ReturnType<Read> | undefined = readSite()?.(t, snap?.placed, named);
      if (sampled !== undefined) {
        if (sampled.success) return { ...sampled, value: { frame: sampled.value, outline } };
        return { ...sampled, value: sampled.value === null ? null : { frame: sampled.value, outline } };
      }
      const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
        snap?.frame ?? reader.frame(t),
      )(local);
      return { success: true, value: { frame, outline } };
    }
    return (opening: number, sampled?: IHumanMaterialContactSnapshot): IHumanPreparedMaterialContactSite => ({
      support: { kind: "prop", subject: reader.prop.subject, point: id },
      prepareContact: (): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeFaceContact> =>
        AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
          {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          outline,
        ),
      opening: (): ReturnType<typeof face> => face(opening, sampled),
      at: (t: number): ReturnType<typeof face> => face(t),
    });
  }
  const fixed: (() => MaterialSite | null) | undefined =
    reader.snapshot === undefined || performance?.fixed === true
      ? prepareFirstHumanBinding((): MaterialSite | null =>
          prepareSite(selected(reader.prop.affordances ?? [])),
        )
      : undefined;
  return (t: number, snapshot?: IHumanMaterialContactSnapshot): IHumanPreparedMaterialContactSite | undefined => {
    if (fixed !== undefined) return fixed()?.(t, snapshot);
    const sampled: IHumanMaterialContactSnapshot =
      snapshot ?? readHumanMaterialContactSnapshot(reader, t);
    return prepareSite(
      selected(sampled.posed?.affordances ?? reader.prop.affordances ?? []),
    )?.(t, sampled);
  };
}
