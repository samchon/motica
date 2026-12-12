import type {
  IAutoMovieLowerPlantingInstallation,
  IAutoMoviePlantingArrangement,
  IAutoMoviePlantingBranch,
  IAutoMoviePlantingBudget,
  IAutoMoviePlantingBudgetInput,
  IAutoMoviePlantingCluster,
  IAutoMoviePlantingDomain,
  IAutoMoviePlantingFrame,
  IAutoMoviePlantingLeaf,
  IAutoMoviePlantingState,
  IAutoMoviePruningEnvelope,
  IAutoMovieQuaternion,
  IAutoMovieSoftBounds,
  IAutoMovieValidatePlantingCluster,
  IAutoMovieValidatePlantingDomain,
  IAutoMovieValidatePlantingInstallations,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { arrangePlantingCluster as arrangePlantingClusterInternal } from "../internal/planting-arrangement/arrangePlantingCluster";
import { plantingYaw as plantingYawInternal } from "../internal/planting-arrangement/plantingYaw";
import { plantingCanopyBounds as plantingCanopyBoundsInternal } from "../internal/planting-bounds/plantingCanopyBounds";
import { plantingBudget as plantingBudgetInternal } from "../internal/planting-budget/plantingBudget";
import { growPlanting as growPlantingInternal } from "../internal/planting-growth/growPlanting";
import { plantingStateDigest as plantingStateDigestInternal } from "../internal/planting-growth/plantingStateDigest";
import { lowerPlantingInstallation as lowerPlantingInstallationInternal } from "../internal/planting-installation/lowerPlantingInstallation";
import { preparePlantingContainsPoint } from "../internal/planting-pruning/preparePlantingContainsPoint";
import { preparePlantingPruningDistance } from "../internal/planting-pruning/preparePlantingPruningDistance";
import { validatePlantingCluster as validatePlantingClusterInternal } from "../internal/planting-validation/validatePlantingCluster";
import { validatePlantingDomain as validatePlantingDomainInternal } from "../internal/planting-validation/validatePlantingDomain";
import { validatePlantingInstallations as validatePlantingInstallationsInternal } from "../internal/planting-validation/validatePlantingInstallations";

/** Public operations for Auto Movie Engine Planting. */
export namespace AutoMovieEnginePlanting {
  /**
   * Generate seeded full-TRS members in authored slot order, counting slots
   * rejected after their attempt limit. A minSpacing grid tests nearby accepted
   * positions; returned bounds enclose placement origins, not scaled plant
   * geometry. Production planting validation consumes the arrangement.
   */
  export function arrangePlantingCluster(
    cluster: IAutoMoviePlantingCluster,
  ): IAutoMoviePlantingArrangement {
    return arrangePlantingClusterInternal(cluster);
  }

  /**
   * Derive recipe-local depth-first branches and leaves at one normalized
   * growth stage. Level extension is
   * clamp((stage-onset_level)/(1-onset_(levels-1)),0,1); child-path seeds fix
   * jitter independently of traversal count. Analytic pruning cuts emitted
   * branches, and declared branch/leaf caps throw during emission. Production
   * planting validation consumes this geometry.
   */
  export function growPlanting(
    domain: IAutoMoviePlantingDomain,
  ): IAutoMoviePlantingState {
    return growPlantingInternal(domain);
  }

  /**
   * Join one typed installation, cluster and recipe into a derived plant,
   * arrangement and explicit analysis. Invalid records or mismatched ids return
   * not-run with null geometry; derivation cap/numeric failures may propagate.
   * This public lowering API currently has test-only runtime reach.
   */
  export function lowerPlantingInstallation(
    props: IAutoMovieLowerPlantingInstallation.IProps,
  ): IAutoMoviePlantingFrame {
    return lowerPlantingInstallationInternal(props);
  }

  /**
   * Measure a planting recipe's complete-tree branch/leaf upper counts and
   * optional requested member products without deriving geometry. Callers admit
   * bounded depth first; numeric products can overflow for unsupported huge
   * ungated values.
   */
  export function plantingBudget(
    props: IAutoMoviePlantingBudgetInput,
  ): IAutoMoviePlantingBudget {
    return plantingBudgetInternal(props);
  }

  /**
   * Enclose emitted recipe-local stems and leaf cards for installation
   * containment.
   *
   * Stem endpoints carry radial support perpendicular to their axis. The larger
   * authored end radius covers both the declared taper and the viewer's
   * averaged cylinder.
   *
   * Leaves use the viewer's unit XY card transformed by their emitted scale,
   * rotation and translation; local Z scale does not thicken that card.
   */
  export function plantingCanopyBounds(
    branches: readonly IAutoMoviePlantingBranch[],
    leaves: readonly IAutoMoviePlantingLeaf[],
  ): IAutoMovieSoftBounds | null {
    return plantingCanopyBoundsInternal(branches, leaves);
  }

  /**
   * Test a recipe-local point against the authored none, closed box or closed
   * sphere pruning envelope.
   */
  export function plantingContainsPoint(
    envelope: IAutoMoviePruningEnvelope,
    point: IAutoMovieVector3,
  ): boolean {
    return preparePlantingContainsPoint(envelope)(point);
  }

  /**
   * Find the forward distance where an inside-base unit-axis segment leaves an
   * authored box or sphere, or null when the exit is not before the segment
   * end.
   */
  export function plantingPruningDistance(
    envelope: IAutoMoviePruningEnvelope,
    base: IAutoMovieVector3,
    axis: IAutoMovieVector3,
    length: number,
  ): number | null {
    return preparePlantingPruningDistance(envelope)(base, axis, length);
  }

  /**
   * Produce a deterministic 32-bit FNV-1a diagnostic of selected branch and
   * leaf geometry encoded as little-endian float64 bytes. Equal digests can
   * collide and omit ids, domain metadata and authored relationships.
   */
  export function plantingStateDigest(state: IAutoMoviePlantingState): string {
    return plantingStateDigestInternal(state);
  }

  /**
   * Map a seeded sample to a rational-circle +Y turn, then normalized
   * quaternion interpolation toward identity by the admitted jitter fraction.
   */
  export function plantingYaw(
    sample: number,
    amount: number,
  ): IAutoMovieQuaternion {
    return plantingYawInternal(sample, amount);
  }

  /**
   * Admit a typed cluster's region, positive scale intervals, safe seed and
   * bounded member/attempt counts. It does not prove all requested placements
   * fit; arrangement returns explicit rejected slots when sampling cannot
   * satisfy spacing.
   */
  export function validatePlantingCluster(
    props: IAutoMovieValidatePlantingCluster.IProps,
  ): IAutoMovieConstraintValidation {
    return validatePlantingClusterInternal(props);
  }

  /**
   * Validate a typed planting recipe's scalar law, child identities, pruning
   * and emission budgets.
   */
  export function validatePlantingDomain(
    props: IAutoMovieValidatePlantingDomain.IProps,
  ): IAutoMovieConstraintValidation {
    return validatePlantingDomainInternal(props);
  }

  /**
   * Join planting recipes, clusters and installation references, then inspect
   * member canopy bounds in authored rooms.
   */
  export function validatePlantingInstallations(
    props: IAutoMovieValidatePlantingInstallations.IProps,
  ): IAutoMovieConstraintValidation {
    return validatePlantingInstallationsInternal(props);
  }
}
