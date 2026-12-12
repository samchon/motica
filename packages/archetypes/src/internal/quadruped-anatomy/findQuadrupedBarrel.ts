import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { QuadrupedRecord } from "../quadruped-placement/QuadrupedRecord";
import type { IQuadrupedBarrelAnimal } from "./IQuadrupedBarrelAnimal";
import type { IQuadrupedBarrelBar } from "./IQuadrupedBarrelBar";
import { posedQuadrupedBarrel } from "./posedQuadrupedBarrel";
import { publishedQuadrupedBarrel } from "./publishedQuadrupedBarrel";

/**
 * A part's barrel as posed, when the producer published that part as one of
 * its barrel's (`AutoMovieArchetypeQuadruped.IRecord.barrel`).
 *
 * @param animal A quadruped, at rest or posed.
 * @param id Any part's id.
 * @returns The barrel, or undefined for a part the record publishes no barrel
 *   of.
 * @throws {IAutoMovieArchetypeError} When the animal is no quadruped's.
 * @throws {RangeError} When the barrel's part is not transformed.
 */
export function findQuadrupedBarrel(animal: IQuadrupedBarrelAnimal, id: string): IQuadrupedBarrelBar | undefined {
  const barrel: AutoMovieArchetypeQuadrupedBody.IBarrel =
    QuadrupedRecord(animal).barrel;
  return publishedQuadrupedBarrel(barrel, id)
    ? posedQuadrupedBarrel(animal, id)
    : undefined;
}
