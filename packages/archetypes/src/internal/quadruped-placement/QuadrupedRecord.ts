import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { IAutoMovieArchetypeRecord } from "../../core/IAutoMovieArchetypeRecord";
import { admitQuadrupedRecord } from "./admitQuadrupedRecord";

/**
 * The record a quadruped's producer published with it
 * (`AutoMovieArchetypeQuadruped.record`), from a leaf module that the readers
 * inside the package import without importing the quadruped's producers.
 * @param animal The animal, at rest or posed.
 * @returns Its record.
 * @throws {IAutoMovieArchetypeError} When the animal is no quadruped's.
 */
export function QuadrupedRecord(animal: {
  archetype: string;
  record?: IAutoMovieArchetypeRecord;
}): AutoMovieArchetypeQuadruped.IRecord {
  const result = admitQuadrupedRecord(animal);
  if (!result.success) throw result.errors[0]!;
  return result.value;
}
