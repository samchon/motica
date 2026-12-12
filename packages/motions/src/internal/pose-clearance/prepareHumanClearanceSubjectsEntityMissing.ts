import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function prepareHumanClearanceSubjectsEntityMissing(id: string, performer: string, film: number): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    performer,
    kind: "participant",
    axis: "subjects",
    value: id,
    reason: `${id} has no colliders the performance places, so no clearance to it can be measured`,
    fix: "name a performer, or a prop that declares collider shapes",
  }, film);
}
