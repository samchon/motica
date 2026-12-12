import type {
  IAutoMovieBuiltElement,
  IAutoMovieBuiltEnvironmentPlacementOverlapSweep,
  IAutoMovieBuiltPlacementBodyLocator,
  IAutoMovieBuiltPlacementOverlapPair,
  IAutoMovieBuiltPlacementOverlapReport,
  IAutoMovieBuiltPopulation,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { AutoMovieEngineProp } from "../../film/AutoMovieEngineProp";
import type { ISweptBody } from "./ISweptBody";
import { environmentPartBoxes } from "./environmentPartBoxes";
import { resolvePlacementBody } from "./resolvePlacementBody";
import { sharedVolume } from "./sharedVolume";
import { solidVolume } from "./solidVolume";

export function environmentPlacementOverlapSweep(
  props: IAutoMovieBuiltEnvironmentPlacementOverlapSweep.IProps,
): IAutoMovieResult<IAutoMovieBuiltPlacementOverlapReport, IAutoMovieConstraintError> {
  const boxes: (IAutoMovieSubjectBox[] | undefined)[] =
    environmentPartBoxes(props.environment);
  const locators: IAutoMovieBuiltPlacementBodyLocator[] = [
    ...props.environment.elements.map(
      (
        element: IAutoMovieBuiltElement,
      ): IAutoMovieBuiltPlacementBodyLocator => ({
        kind: "element",
        id: element.id,
      }),
    ),
    ...(props.environment.populations ?? []).map(
      (
        population: IAutoMovieBuiltPopulation,
      ): IAutoMovieBuiltPlacementBodyLocator => ({
        kind: "population",
        id: population.set.id,
      }),
    ),
  ];
  const resolved: ISweptBody[] = [];
  const unresolved: IAutoMovieBuiltPlacementBodyLocator[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  const warnings: IAutoMovieConstraintError[] = [];
  for (const locator of locators) {
    const result = resolvePlacementBody(
      {
        environment: props.environment,
        target: locator,
        parts: (elementId: string): IAutoMovieSubjectBox[] | undefined =>
          boxes[
            props.environment.elements.findIndex(
              (element: IAutoMovieBuiltElement): boolean =>
                element.id === elementId,
            )
          ],
      },
    );
    if (!result.success) errors.push(...result.errors);
    warnings.push(...(result.warnings ?? []));
    const body = result.value;
    if (body === null) unresolved.push(locator);
    else resolved.push({ ...body, locator, index: resolved.length });
  }
  const order: ISweptBody[] = resolved
    .slice()
    .sort((left: ISweptBody, right: ISweptBody): number =>
      left.bounds.min.x === right.bounds.min.x
        ? left.index - right.index
        : left.bounds.min.x - right.bounds.min.x,
    );
  const pairs: IAutoMovieBuiltPlacementOverlapPair[] = [];
  const active: ISweptBody[] = [];
  let compared: number = 0;
  for (const subject of order) {
    // Anything whose right edge is behind this body's left edge can meet neither
    // it nor anything after it, because the sweep only ever moves right.
    for (let index: number = active.length - 1; index >= 0; --index)
      if (active[index]!.bounds.max.x <= subject.bounds.min.x)
        active.splice(index, 1);
    for (const candidate of active) {
      ++compared;
      if (AutoMovieEngineProp.propBoundsOverlap(candidate.bounds, subject.bounds) === false)
        continue;
      const first: ISweptBody =
        candidate.index < subject.index ? candidate : subject;
      const second: ISweptBody =
        candidate.index < subject.index ? subject : candidate;
      let volume: number = 0;
      for (const left of first.solids)
        for (const right of second.solids) volume += sharedVolume(left, right);
      if (volume <= 0) continue;
      const smaller: number = Math.min(
        solidVolume(first.solids),
        solidVolume(second.solids),
      );
      pairs.push({
        left: first.locator,
        right: second.locator,
        leftBasis: first.bounds.basis,
        rightBasis: second.bounds.basis,
        volume,
        fraction: smaller === 0 ? 0 : Math.min(1, volume / smaller),
      });
    }
    active.push(subject);
  }
  const value: IAutoMovieBuiltPlacementOverlapReport = {
    measured: resolved.length,
    compared,
    pairs: pairs.sort(
      (
        left: IAutoMovieBuiltPlacementOverlapPair,
        right: IAutoMovieBuiltPlacementOverlapPair,
      ): number =>
        right.fraction === left.fraction
          ? right.volume - left.volume
          : right.fraction - left.fraction,
    ),
    unresolved,
  };
  const findings = warnings.length > 0 ? { warnings } : {};
  return errors.length === 0
    ? { success: true, value, ...findings }
    : { success: false, value, errors, ...findings };
}
