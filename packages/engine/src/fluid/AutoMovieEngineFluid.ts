import type {
  IAutoMovieFluidBudget,
  IAutoMovieFluidDomain,
  IAutoMovieFluidSpraySample,
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
  IAutoMovieFluidSurfaceGeometry,
  IAutoMovieLowerWaterFeature,
  IAutoMovieSampleFluidSpray,
  IAutoMovieValidateFluidDomain,
  IAutoMovieValidateWaterFeatures,
  IAutoMovieConstraintValidation,
  IAutoMovieWaterFeatureFrame,
} from "@automovie/interface";

import { fluidDomainBudget as fluidDomainBudgetInternal } from "../internal/fluid-budget/fluidDomainBudget";
import { fluidCourantNumber as fluidCourantNumberInternal } from "../internal/fluid-courant/fluidCourantNumber";
import { fluidStateDigest as fluidStateDigestInternal } from "../internal/fluid-digest/fluidStateDigest";
import { lowerWaterFeature as lowerWaterFeatureInternal } from "../internal/fluid-features/lowerWaterFeature";
import { prepareLowerWaterFeature as prepareLowerWaterFeatureInternal } from "../internal/fluid-features/prepareLowerWaterFeature";
import { validateWaterFeatures as validateWaterFeaturesInternal } from "../internal/fluid-features/validateWaterFeatures";
import { sampleFluidDomain as sampleFluidDomainInternal } from "../internal/fluid-solver/sampleFluidDomain";
import { simulateFluidDomain as simulateFluidDomainInternal } from "../internal/fluid-solver/simulateFluidDomain";
import { prepareFluidSpray as prepareFluidSprayInternal } from "../internal/fluid-spray/prepareFluidSpray";
import { sampleFluidSpray as sampleFluidSprayInternal } from "../internal/fluid-spray/sampleFluidSpray";
import { fluidSurfaceGeometry as fluidSurfaceGeometryInternal } from "../internal/fluid-surface/fluidSurfaceGeometry";
import { prepareFluidSurfaceGeometry as prepareFluidSurfaceGeometryInternal } from "../internal/fluid-surface/prepareFluidSurfaceGeometry";
import { validateFluidDomain as validateFluidDomainInternal } from "../internal/fluid-validation/validateFluidDomain";

/** Canonical diagnostics for deterministic shallow-water domains. */
export namespace AutoMovieEngineFluid {
  /**
   * The domain's gravity-wave Courant expression `dt * sqrt(g * H) * sqrt(1/dx²
   * + 1/dz²)`, with H the solver's design referenceDepth.
   *
   * `validateFluidDomain` compares this number with `1` at the declared design
   * depth, and `fluidDomainBudget` reports it without admission. Initial depth
   * is checked against that design depth, but later inflow can exceed it
   * without another Courant check.
   *
   * Pass positive timestep, gravity, design depth and cell dimensions. Extreme
   * inputs are scaled before combining their magnitudes. The final number
   * rounds to zero or `Infinity` at the limits of binary64.
   */
  export function fluidCourantNumber(domain: IAutoMovieFluidDomain): number {
    return fluidCourantNumberInternal(domain);
  }

  /**
   * Declared lattice, state-payload and spray counts derived from one fluid
   * domain.
   *
   * No step is integrated. `measureRenderSimulation` consumes the cell count
   * and spray cap; `validateFluidDomain` separately enforces authored
   * population budgets. The `courant` field uses the same calculation as the
   * validator. Estimates from an unvalidated record can be nonfinite.
   *
   * `stateBytes` counts eight bytes per depth or face velocity, excluding
   * JavaScript array/object overhead, solver scratch arrays, surface buffers
   * and spray storage. `worstCaseCellUpdates` is cells times maxSteps for one
   * maximum seek, excluding face/flow work and repeated stateless seeks.
   */
  export function fluidDomainBudget(
    domain: IAutoMovieFluidDomain,
  ): IAutoMovieFluidBudget {
    return fluidDomainBudgetInternal(domain);
  }

  /**
   * A 32-bit FNV-1a digest of selected fluid-state numbers, as eight lowercase
   * hex digits.
   *
   * The bytes are the little-endian IEEE-754 doubles of step, every depth,
   * every x and z face velocity, then the volume, source, drain and outflow
   * ledgers, in that order; domain, time and array lengths are omitted. Equal
   * serialized sequences hash alike, and a mismatch identifies a difference in
   * that sequence. A match cannot prove state identity: the 32-bit hash
   * collides, omitted fields are invisible, and array partition boundaries are
   * not encoded. No collision probability is established for this workload.
   *
   * Signed zero is serialized distinctly. DataView serializes the JavaScript
   * Number value; NaN payload preservation across runtimes is not guaranteed,
   * and this helper performs no finite-state admission.
   */
  export function fluidStateDigest(state: IAutoMovieFluidState): string {
    return fluidStateDigestInternal(state);
  }

  /**
   * Derive the drawable free surface of one solved fluid state.
   *
   * Numerical mesh derivation belongs to the engine; the viewer copies these
   * attributes into Float32 buffers. That projection does not preserve every
   * binary64 bit or establish rendered pixel equality.
   *
   * Each wet nonsolid cell contributes two upward-wound triangles that cover
   * its full rectangular footprint. At a corner, elevation is the average of
   * bed + depth among incident wet nonsolid cells, added to the origin's Y.
   * Flow averages those same cells' face-centred velocities. Normals are the
   * normalized area-weighted sums of the drawn triangle normals. The complete
   * corner lattice stays in row-major order with UVs in [0, 1] on both axes.
   * Bounds cover drawn vertices and are null when every cell is dry or solid.
   * The viewer uploads the flow for supplied shaders.
   *
   * Throws for a mismatched state domain id. Matching ids do not validate
   * provenance, array lengths or finite fields; caller admission and a
   * compatible solved state are required.
   */
  export function fluidSurfaceGeometry(
    props: IAutoMovieFluidSurfaceGeometry.IProps,
  ): IAutoMovieFluidSurface {
    return fluidSurfaceGeometryInternal(props);
  }

  /**
   * Bind an admitted fluid domain for repeated free-surface reads.
   *
   * Keep the domain unchanged for the lifetime of the reader. It borrows the
   * bed and retains the fixed lattice, so each solved state can be read in
   * any order. Each read returns its own mesh, flow and bounds, and throws
   * for a mismatched domain id.
   *
   * @see {@link fluidSurfaceGeometry} for state requirements and mesh semantics.
   */
  export function prepareFluidSurfaceGeometry(
    domain: IAutoMovieFluidDomain,
  ): (state: IAutoMovieFluidState) => IAutoMovieFluidSurface {
    return prepareFluidSurfaceGeometryInternal(domain);
  }

  /**
   * Lower one bound water feature to its state, surface and spray at a shot
   * second.
   *
   * A static feature reads step zero and ignores time; flowing and simulated
   * use sampleFluidDomain's converted step for the shot second. The latter
   * modes use the same solve for unchanged domain/time, while static can
   * intentionally differ. The viewer records flowing as metadata; its stock
   * material does not consume that flag or flow vectors for animation.
   *
   * Throws for a feature/domain id mismatch and propagates child failures,
   * including a nonstatic mode's converted step past the declared budget. The
   * caller must run domain/binding admission, whose documented arithmetic and
   * containment gaps remain; lowering does not revalidate them.
   */

  export function lowerWaterFeature(
    props: IAutoMovieLowerWaterFeature.IProps,
  ): IAutoMovieWaterFeatureFrame {
    return lowerWaterFeatureInternal(props);
  }

  /**
   * Bind one water feature to its domain once for repeated lowerings at shot
   * seconds and optional camera distances.
   *
   * Each read returns the frame {@link lowerWaterFeature} returns for the same
   * time and distance. Reads of one solver step, which for a static feature is
   * every read, share that step's state and surface and sample only the spray
   * anew. Other modes keep the replay of their last step, so reading forward in
   * time advances only the new steps, while an earlier second replays from
   * step zero.
   *
   * Throws at binding for a feature/domain id mismatch. Keep the domain
   * unchanged while using the reader; reads propagate the same child failures
   * as {@link lowerWaterFeature}.
   */
  export function prepareLowerWaterFeature(
    props: Pick<IAutoMovieLowerWaterFeature.IProps, "feature" | "domain">,
  ): (time: number, cameraDistance?: number) => IAutoMovieWaterFeatureFrame {
    return prepareLowerWaterFeatureInternal(props);
  }

  /**
   * Sample a fluid domain at a shot second using its fixed-step clock.
   *
   * The selected step is `floor(max(time, 0) / fixedStepSeconds + 1e-9)`. The
   * step-fraction allowance can advance a time just before a boundary as well
   * as compensate division roundoff; this is not an unconditional floor of the
   * original quotient. Equivalent converted steps use the same stateless solve
   * regardless of playback frame rate.
   *
   * A negative second reads step 0 for an admitted domain. A converted step
   * past the declared budget throws from `simulateFluidDomain`. Domain
   * admission and the integrator's numerical limits still apply.
   */

  export function sampleFluidDomain(
    domain: IAutoMovieFluidDomain,
    time: number,
  ): IAutoMovieFluidState {
    return sampleFluidDomainInternal(domain, time);
  }

  /**
   * Sample the decorative spray of a fluid domain at one solved state.
   *
   * Decorative particles do not change depths or volume ledgers. The supplied
   * state and domain must have matching ids; that check alone does not
   * establish state provenance, array layout or finite fields.
   *
   * Particle i has nominal birth i / rate and age time - i / rate. Its position
   * is `p0 + direction * speed * age - gravity * age² / 2 * y`, where p0 is the
   * emitter cell's free surface in the supplied current state, shared by all
   * its particles. Historical spawn heights are not reconstructed. Direction
   * normalizes the axis, adds seeded per-component jitter scaled by spread,
   * then normalizes again.
   *
   * LOD keeps spawn indices divisible by `1 + floor(max(cameraDistance, 0) /
   * lodDistance)`; the maxParticles cap then keeps the newest survivors. This
   * assumes representable live-window and stride arithmetic.
   *
   * Particles are returned per emitter in declaration order and, for
   * representable indices, in increasing spawn order. LOD and caps are applied
   * in the CPU sample; this does not prove GPU display agreement.
   *
   * Throws for a mismatched state domain id. Negative distance uses the nearest
   * LOD, and omitted distance defaults to zero. The caller admits the domain
   * before sampling. Use {@link prepareFluidSpray} to bind one domain for
   * repeated reads.
   */

  export function sampleFluidSpray(
    props: IAutoMovieSampleFluidSpray.IProps,
  ): IAutoMovieFluidSpraySample {
    return sampleFluidSprayInternal(props);
  }

  /**
   * Bind an admitted fluid domain for repeated decorative spray reads.
   *
   * Keep the domain unchanged while using the reader. Each matching solved
   * state supplies its own depth and domain-clock time. The optional camera
   * distance is in metres and defaults to zero. Reads can be out of order and
   * return their own particles. A mismatched state domain id throws.
   *
   * @see {@link sampleFluidSpray} for state requirements and particle semantics.
   */
  export function prepareFluidSpray(
    domain: IAutoMovieFluidDomain,
  ): (
    state: IAutoMovieFluidState,
    cameraDistance?: number,
  ) => IAutoMovieFluidSpraySample {
    return prepareFluidSprayInternal(domain);
  }

  /**
   * Replay a caller-admitted fluid domain to one absolute step of its fixed
   * clock.
   *
   * ## The equations
   *
   * The Arakawa C grid stores depth h at cell centres over bed elevation b and
   * horizontal velocity on faces between cells. With free surface eta = b + h,
   * each step approximates:
   *
   * ```text
   *   ∂u/∂t = −g·∂η/∂x − k·u                  (x momentum, on x faces)
   *   ∂v/∂t = −g·∂η/∂z − k·v                  (z momentum, on z faces)
   *   ∂h/∂t = −∂(h·u)/∂x − ∂(h·v)/∂z + q      (continuity, at cell centres)
   * ```
   *
   * `k` is linear drag and `q` is the declared source/drain volume rate per
   * unit area. Momentum omits advection, so this gravity-wave approximation
   * does not resolve full Navier-Stokes flow or breaking waves.
   *
   * Continuity uses first-order upwind flux `u * h_donor * dz * dt` on x faces
   * and the analogous x-span expression on z faces. Each shared face enters
   * neighboring updates with opposite signs; sources, drains and open edges
   * supply the explicit ledger terms. Binary64 accumulation and the final depth
   * clamp can introduce balance error.
   *
   * ## Face and outflow rules
   *
   * - Equal computed `bed + depth` elevations give zero pressure difference. An
   *   unchanged lake also needs closed edges, no effective sources/drains and
   *   representable arithmetic; multiplying depth by area then dividing can
   *   round even with zero flux.
   * - Each cell's requested drain and face outflow is scaled against its
   *   pre-source held volume. One donor supplies each face's scale, preserving
   *   a shared face flux; sources are added afterward and do not fund this
   *   step's outgoing limiter.
   * - A side at or below dryDepth blocks the face when its computed elevation is
   *   at least the other side's elevation. Subthreshold depth is still part of
   *   that elevation.
   * - Wall edges and faces touching solid cells have zero velocity.
   * - Open edges use a dry ghost at the interior bed height. An inward velocity
   *   has a ghost donor and contributes zero volume; outward flux is recorded
   *   in outflowVolume.
   *
   * ## Stability
   *
   * The validator compares the gravity-wave Courant expression at
   * referenceDepth with one:
   *
   * ```text
   *   dt · √(g · referenceDepth) · √(1/dx² + 1/dz²) ≤ 1
   * ```
   *
   * `fluidCourantNumber` scales extreme operands before evaluating the bound.
   * Admission checks the authored design depth. Sources can raise the simulated
   * depth beyond that value during replay.
   *
   * ## Determinism
   *
   * Every call starts from the supplied depths with zero face velocities and
   * retains no inter-call state. Unchanged inputs and arithmetic therefore
   * follow the same operation order regardless of prior seeks. This is an
   * in-process replay property, not observed Windows/POSIX byte identity or a
   * GPU equivalence claim.
   *
   * The caller must run `validateFluidDomain`; replay does not repeat array,
   * scalar, flow-site or budget admission. Sources and drains use step-start
   * times in [start, end), with null end unbounded. A drain requests its full
   * step volume only when the pre-update free surface exceeds sillLevel; the
   * sill does not cap removal at that height.
   *
   * Drag divides the pressure-updated velocity by `1 + dt * drag`. For finite
   * positive damping this reduces magnitude without reversing sign; damping and
   * other intermediate products are not independently checked.
   *
   * A replay uses whole absolute steps within the domain's declared budget.
   * Each computed face velocity and depth update must fit in the field before
   * it is written. The depth clamp applies only after this check, so it cannot
   * turn an indeterminate update into an apparently dry cell.
   */

  export function simulateFluidDomain(
    domain: IAutoMovieFluidDomain,
    step: number,
  ): IAutoMovieFluidState {
    return simulateFluidDomainInternal(domain, step);
  }

  /**
   * Validate a fluid domain's lattice, budgets, stability, and declared flows.
   *
   * Checks integer positive grid counts, positive and nonnegative authored
   * scalars, count budgets, per-cell array lengths and depths, nonsolid
   * source/drain/spray sites, activity windows and sibling identities. Initial
   * depths must lie in [0, referenceDepth], and solid cells must start dry.
   * Violations retain field paths and authored values; inputs are not
   * modified.
   *
   * The Courant comparison runs only when its five authored inputs are
   * positive. A computed value above one, including Infinity, is refused at
   * `solver.fixedStepSeconds`. Admission does not bound area, damping, clock,
   * flow accumulation or spray-index products, and later water depth may exceed
   * referenceDepth. It does not certify every derived solver/surface/spray
   * result.
   */

  export function validateFluidDomain(
    props: IAutoMovieValidateFluidDomain.IProps,
  ): IAutoMovieConstraintValidation {
    return validateFluidDomainInternal(props);
  }

  /**
   * Validate bindings between independent fluid domains and a building's water
   * features.
   *
   * Joins a feature's environment, space, rim and domain ids without adding
   * architecture fields to fluid domains. The supplied environment must already
   * be structurally admitted; space and boundary maps resolve duplicate ids
   * last-wins without validating those environment identities here. Rim
   * membership uses the boundary's spaces list, and material checks reject
   * blank ids without resolving a material catalogue.
   *
   * Every supplied domain is validated with validateFluidDomain, cited or not,
   * and violations are re-pathed to $input.domains[i]. Duplicate domain ids are
   * refused; features resolve both domain and validation verdict from the last
   * record with that id.
   *
   * A volume-less root basin and a domain rejected by validateFluidDomain skip
   * geometry. Other bindings test cell centres at origin.y + bed against the
   * root/descendant spaces using builtSpaceContainsPoint's numerical
   * tolerances. The test does not measure the full cell footprint or water
   * height.
   *
   * Every bed point is checked in row-major order, including in convex basins:
   * arbitrary interior bed elevations need not lie in the corners' convex hull.
   * This initial bed-centre check does not certify future solved surfaces fit
   * the basin.
   */

  export function validateWaterFeatures(
    props: IAutoMovieValidateWaterFeatures.IProps,
  ): IAutoMovieConstraintValidation {
    return validateWaterFeaturesInternal(props);
  }
}
