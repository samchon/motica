import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformancePropMaterial } from "../../human-performance-reading/IHumanPerformancePropMaterial";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { locateHumanObjectFinding } from "../../object-articulation/locateHumanObjectFinding";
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
  // A posed prop keeps its declared contact order. Some standalone readers
  // supply only a snapshot, in which case its opening supplies the slot.
  const slot: () => number = prepareFirstHumanBinding((): number =>
    reader.prop.affordances?.findIndex((item: IAutoMovieAffordance): boolean => item.id === id) ?? -1,
  );
  function prepareSite(
    named: IAutoMovieAffordance | undefined,
    index: number,
    absentAtOpening: boolean = false,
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
      const absent: boolean = snap !== undefined && absentAtOpening;
      const sampled: ReturnType<Read> | undefined = absent ? undefined : readSite()?.(t, snap?.placed, named);
      if (sampled !== undefined) {
        if (sampled.success) return { ...sampled, value: { frame: sampled.value, outline } };
        return { ...sampled, value: sampled.value === null ? null : { frame: sampled.value, outline } };
      }
      // A public snapshot may be the only source of displayed articulation.
      // Keep the prepared outline but read the site's moving local frame.
      const snapshot: IHumanMaterialContactSnapshot | undefined =
        snap ?? (reader.snapshot === undefined ? undefined : readHumanMaterialContactSnapshot(reader, t));
      const world: IAutoMovieRigidTransform = snapshot?.frame ?? reader.frame(t);
      const warnings: IAutoMovieMotionError[] = [];
      const errors: IAutoMovieMotionError[] = [];
      for (const issue of snapshot?.diagnostics ?? [])
        (issue.severity === "warning" ? warnings : errors).push(locateHumanObjectFinding(issue, t, world.position));
      let relative: IAutoMovieRigidTransform = local;
      if (snapshot?.posed !== undefined && (absent || snap === undefined)) {
        const current: IAutoMovieAffordance | undefined = absent ? undefined : snapshot.posed.affordances[index];
        if (current === undefined) {
          const missing: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
            kind: "affordance", axis: "point", value: id,
            reason: "The displayed carrier no longer declares the receiving face " + id,
            fix: "keep the receiving affordance present throughout the contact",
          }, t, world.position);
          return { ...missing, errors: [...errors, ...missing.errors], warnings };
        }
        relative = { position: current.frame.translation, rotation: current.frame.rotation };
      }
      const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(world)(relative);
      if (errors.length !== 0) return { success: false, value: { frame, outline }, errors, warnings };
      return { success: true, value: { frame, outline }, warnings };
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
          prepareSite(reader.prop.affordances?.[slot()], slot()),
        )
      : undefined;
  return (t: number, snapshot?: IHumanMaterialContactSnapshot): IHumanPreparedMaterialContactSite | undefined => {
    if (fixed !== undefined) return fixed()?.(t, snapshot);
    const sampled: IHumanMaterialContactSnapshot =
      snapshot ?? readHumanMaterialContactSnapshot(reader, t);
    const declared: number = slot();
    const contacts: readonly IAutoMovieAffordance[] =
      sampled.posed?.affordances ?? reader.prop.affordances ?? [];
    const index: number = declared >= 0 ? declared
      : contacts.findIndex((item: IAutoMovieAffordance): boolean => item.id === id);
    const observed: IAutoMovieAffordance | undefined = contacts[index];
    // A declared face may disappear at this key. Its perimeter still defines
    // the material on recovery, but its rest frame cannot certify contact.
    return prepareSite(
      observed ?? reader.prop.affordances?.[declared],
      index,
      observed === undefined,
    )?.(t, sampled);
  };
}
