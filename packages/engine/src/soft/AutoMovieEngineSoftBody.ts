import {
  type IAutoMovieApplySoftBodyFriction,
  type IAutoMovieGatherSoftBodyCorrections,
  type IAutoMovieIndexedSoftCloth,
  type IAutoMovieMeshPiece,
  type IAutoMovieProjectSoftClothSelfContact,
  type IAutoMovieProjectSoftCordSelfContact,
  type IAutoMovieSimulateWearableSoftBody,
  type IAutoMovieSoftBodyBoundarySample,
  type IAutoMovieSoftBodyBudget,
  type IAutoMovieSoftBodyDomain,
  type IAutoMovieSoftBodyHeldLoads,
  type IAutoMovieSoftBodyObserver,
  type IAutoMovieSoftBodyResolvedCapsule,
  type IAutoMovieSoftBodyState,
  type IAutoMovieSoftBodySurface,
  type IAutoMovieSoftBodySurfaceGeometry,
  type IAutoMovieSoftCollider,
  type IAutoMovieSolveSoftBodyCompliantSweep,
  type IAutoMovieValidateSoftBodyDomain,
  type IAutoMovieConstraintValidation,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
  type IAutoMovieVector3,
  type IAutoMovieViolationAppendSink,
  type IAutoMovieWearableSoftResult,
} from "@automovie/interface";

import { prepareSimulateSoftBodyWithBoundaries as prepareSimulateSoftBodyWithBoundariesInternal } from "../internal/soft-body-boundary/prepareSimulateSoftBodyWithBoundaries";
import { prepareSoftBodyBoundaryIntegration } from "../internal/soft-body-boundary/prepareSoftBodyBoundaryIntegration";
import { prepareSoftBodyContactProjection } from "../internal/soft-body-colliders/prepareSoftBodyContactProjection";
import { prepareProjectSoftClothSelfContact as prepareProjectSoftClothSelfContactInternal } from "../internal/soft-body-contact/prepareProjectSoftClothSelfContact";
import { prepareProjectSoftCordSelfContact as prepareProjectSoftCordSelfContactInternal } from "../internal/soft-body-cord-contact/prepareProjectSoftCordSelfContact";
import { prepareApplySoftBodyFriction as prepareApplySoftBodyFrictionInternal } from "../internal/soft-body-friction/prepareApplySoftBodyFriction";
import { prepareSoftBodyHeldLoads as prepareSoftBodyHeldLoadsInternal } from "../internal/soft-body-held-loads/prepareSoftBodyHeldLoads";
import type { ISoftBodyDomainOrCloth } from "../internal/soft-body-lattice/ISoftBodyDomainOrCloth";
import { prepareIndexedSoftClothDomain as prepareIndexedSoftClothDomainInternal } from "../internal/soft-body-lattice/prepareIndexedSoftClothDomain";
import { shortestRestLength as shortestRestLengthInternal } from "../internal/soft-body-lattice/shortestRestLength";
import { softBodyNeighbourOf as softBodyNeighbourOfInternal } from "../internal/soft-body-lattice/softBodyNeighbourOf";
import { softBodyParticleDistance as softBodyParticleDistanceInternal } from "../internal/soft-body-lattice/softBodyParticleDistance";
import { softBodyRestBuffer as softBodyRestBufferInternal } from "../internal/soft-body-lattice/softBodyRestBuffer";
import { prepareSoftBodyVolume as prepareSoftBodyVolumeInternal } from "../internal/soft-body-pressure/prepareSoftBodyVolume";
import { prepareGatherSoftBodyCorrections as prepareGatherSoftBodyCorrectionsInternal } from "../internal/soft-body-solver/prepareGatherSoftBodyCorrections";
import { prepareSampleSoftBody as prepareSampleSoftBodyInternal } from "../internal/soft-body-solver/prepareSampleSoftBody";
import { prepareSimulateSoftBody as prepareSimulateSoftBodyInternal } from "../internal/soft-body-solver/prepareSimulateSoftBody";
import { prepareSimulateSoftBodyCore as prepareSimulateSoftBodyCoreInternal } from "../internal/soft-body-solver/prepareSimulateSoftBodyCore";
import { prepareSoftBodyStepAt as prepareSoftBodyStepAtInternal } from "../internal/soft-body-solver/prepareSoftBodyStepAt";
import { prepareSolveSoftBodyCompliantSweep as prepareSolveSoftBodyCompliantSweepInternal } from "../internal/soft-body-solver/prepareSolveSoftBodyCompliantSweep";
import { softBodyStateDigest as softBodyStateDigestInternal } from "../internal/soft-body-solver/softBodyStateDigest";
import { softBodyTravelNumber as softBodyTravelNumberInternal } from "../internal/soft-body-solver/softBodyTravelNumber";
import { prepareSoftBodySurfaceGeometry as prepareSoftBodySurfaceGeometryInternal } from "../internal/soft-body-surface/prepareSoftBodySurfaceGeometry";
import { measureSoftDomainPieces as measureSoftDomainPiecesInternal } from "../internal/soft-body-topology/measureSoftDomainPieces";
import { softBodyBudget as softBodyBudgetInternal } from "../internal/soft-body-validation/softBodyBudget";
import { validateSoftBodyDomain as validateSoftBodyDomainInternal } from "../internal/soft-body-validation/validateSoftBodyDomain";
import { validateSoftCompliance as validateSoftComplianceInternal } from "../internal/soft-body-validation/validateSoftCompliance";
import { validateSoftIdentity as validateSoftIdentityInternal } from "../internal/soft-body-validation/validateSoftIdentity";
import { validateSoftInteger as validateSoftIntegerInternal } from "../internal/soft-body-validation/validateSoftInteger";
import { validateSoftNumeric as validateSoftNumericInternal } from "../internal/soft-body-validation/validateSoftNumeric";
import { validateSoftRestCoincidence as validateSoftRestCoincidenceInternal } from "../internal/soft-body-validation/validateSoftRestCoincidence";
import { validateSoftVector as validateSoftVectorInternal } from "../internal/soft-body-validation/validateSoftVector";
import type { ILiveWearableSoftBodySelection } from "../internal/soft-body-wearable/ILiveWearableSoftBodySelection";
import { prepareSimulateAutoMovieWearableSoftBody as prepareSimulateAutoMovieWearableSoftBodyInternal } from "../internal/soft-body-wearable/prepareSimulateAutoMovieWearableSoftBody";
import { productionSoftBodyUsesMovingBoundary as productionSoftBodyUsesMovingBoundaryInternal } from "../internal/soft-body-wearable/productionSoftBodyUsesMovingBoundary";
import { readProductionLiveWearableSoftBodies as readProductionLiveWearableSoftBodiesInternal } from "../internal/soft-body-wearable/readProductionLiveWearableSoftBodies";
import { selectProductionLiveWearableSoftBodies as selectProductionLiveWearableSoftBodiesInternal } from "../internal/soft-body-wearable/selectProductionLiveWearableSoftBodies";

/** Public operations for Auto Movie Engine Soft Body. */
export namespace AutoMovieEngineSoftBody {
  /**
   * Prepare Coulomb friction for one particle a collider has just pushed out,
   * in place: the position-based friction of Macklin, Müller, Chentanez and Kim
   * 2014 ("Unified particle physics for real-time applications", ACM TOG
   * 33(4):153, section 6.1), with one coefficient for sticking and sliding.
   *
   * The collider's push (the predicted position after contact projection less
   * the one before it) gives the contact normal and the penetration depth d.
   * The particle's travel over the step (its predicted position less its
   * position at the step's start) is split into its part along the normal and
   * its tangential part t. A tangential travel shorter than mu d is removed
   * entirely, so the particle sticks; a longer one is shortened by mu d, so it
   * slides against a force bounded by mu times the normal one. The collider is
   * taken as still over the step: a static collider is, and a moving body
   * capsule's own travel is not subtracted, so friction against a moving limb
   * drags the cloth toward rest rather than along with the limb.
   *
   * @param friction The coefficient.
   * @returns The friction of one particle, given the buffers and its position
   *   before projection.
   */
  export function prepareApplySoftBodyFriction(
    friction: number,
  ): (
    moment: Omit<IAutoMovieApplySoftBodyFriction.IProps, "friction">,
  ) => void {
    return prepareApplySoftBodyFrictionInternal(friction);
  }

  /**
   * Prepare one simultaneous Jacobi distance-constraint correction for every
   * particle.
   *
   * @param props The lattice, its valences, its rest lengths and its
   *   stiffnesses.
   * @returns Each particle's correction, row-major `[x, y, z, ...]`, at given
   *   predicted positions and inverse masses.
   */
  export function prepareGatherSoftBodyCorrections(
    props: Pick<
      IAutoMovieGatherSoftBodyCorrections.IProps,
      "columns" | "rows" | "valence" | "restLength" | "stiffness"
    >,
  ): (
    moment: Pick<
      IAutoMovieGatherSoftBodyCorrections.IProps,
      "predicted" | "inverseMass"
    >,
  ) => Float64Array<ArrayBufferLike> {
    return prepareGatherSoftBodyCorrectionsInternal(props);
  }

  /**
   * Identify whether a typed domain declares any moving anchor binding,
   * body-capsule collider or skin. The declaration test does not resolve a
   * pose, certify samples or start a live solver.
   */
  export function productionSoftBodyUsesMovingBoundary(
    domain: Pick<IAutoMovieSoftBodyDomain, "anchors" | "colliders" | "skin">,
  ): boolean {
    return productionSoftBodyUsesMovingBoundaryInternal(domain);
  }

  /**
   * Prepare the projection of detected nonadjacent cord-segment penetrations
   * along the line between their closest points, with Coulomb friction, in place
   * on predicted positions. One ordered pass does not certify separation of
   * every pair.
   *
   * A cord is a one-wide lattice, its particles in index order along it and
   * segment s joining particles s and s + 1. Each segment is a capsule of the
   * domain's `thickness` (its radius). For two segments, the closest points p =
   * a0 + s (a1 - a0) and q = b0 + t (b1 - b0) come from the clamped
   * segment-segment solution of Ericson ("Real-Time Collision Detection", 2005,
   * section 5.1.9). The non-penetration constraint C = |p - q| - 2r (r the
   * radius) has gradients (1 - s) n and s n on a0 and a1 and -(1 - t) n and -t
   * n on b0 and b1, n the unit direction from q to p; an active one (C < 0) is
   * projected as a position-based constraint with those gradients and the
   * particles' inverse masses (Müller, Heidelberger, Hennix and Ratcliff 2007,
   * "Position based dynamics", section 3.3).
   *
   * Friction is the position-based Coulomb model of Macklin, Müller, Chentanez
   * and Kim 2014 ("Unified particle physics for real-time applications", ACM
   * TOG 33(4):153, section 6.1), with one coefficient for sticking and sliding:
   * the relative tangential displacement of the two closest points over the
   * step is removed entirely while it is under mu times the penetration depth,
   * and shortened by mu times the depth above it, distributed over the four
   * particles as the normal correction is.
   *
   * Candidate pairs come from a uniform grid whose cell is the longest segment
   * plus two radii, so two segments within two radii of each other have
   * midpoints in neighbouring cells. The 27-cell query follows
   * PositionBasedDynamics `aa62c44f`, `Simulation/NeighborhoodSearchSpatialHashing.cpp`
   * (Teschner et al. 2003). The grid snapshots candidate positions at the
   * start of the pass. A distant axis uses a local origin fixed for that
   * pass so translation does not erase midpoint precision. Read each source
   * segment's current cell before its query, then project the candidates in
   * ascending segment order.
   * Closest-point coincidence has no separating direction and is skipped.
   * The declared `dt * referenceSpeed <= thickness`
   * admission bound does not clamp actual particle speed; this discrete
   * projection is not continuous collision detection and cannot rule out
   * tunnelling.
   *
   * @param props The cord's particle count and its contact.
   * @returns How many pairs were in contact, given the previous and predicted
   *   positions and the inverse masses.
   */
  export function prepareProjectSoftCordSelfContact(
    props: Pick<
      IAutoMovieProjectSoftCordSelfContact.IProps,
      "count" | "radius" | "friction"
    >,
  ): (
    moment: Pick<
      IAutoMovieProjectSoftCordSelfContact.IProps,
      "position" | "predicted" | "inverseMass"
    >,
  ) => number {
    return prepareProjectSoftCordSelfContactInternal(props);
  }

  /**
   * Prepare one swept self-contact pass over a sheet.
   *
   * Project predicted positions at point–triangle and edge–edge contacts with
   * a gap of twice the half thickness and mass-weighted Coulomb friction. Bounds
   * are refitted at the start of the pass. Further passes can resolve contacts
   * introduced by its corrections. Use the cord projector for one-wide lattices.
   *
   * @see https://graphics.stanford.edu/papers/cloth-sig02/ Sections 6 and 7.1.
   * @throws RangeError for dimensions outside the lattice budget, nonpositive
   * half thickness or negative friction.
   */
  export function prepareProjectSoftClothSelfContact(
    props: Pick<
      IAutoMovieProjectSoftClothSelfContact.IProps,
      "columns" | "rows" | "thickness" | "friction"
    >,
  ): (
    moment: Pick<
      IAutoMovieProjectSoftClothSelfContact.IProps,
      "position" | "predicted" | "inverseMass"
    >,
  ) => IAutoMovieProjectSoftClothSelfContact.IResult {
    return prepareProjectSoftClothSelfContactInternal(props);
  }

  /**
   * Prepare the volume a closed sheet encloses, as a balloon's.
   *
   * Wrap the columns and close the ends using the pressure closure. Without
   * a pressure declaration, use tube caps. An inside-out surface reads negative.
   *
   * Follows JoltPhysics 7f019b7,
   * `Jolt/Physics/SoftBody/SoftBodyMotionProperties.cpp`, MIT.
   *
   * @param domain The domain, with its `pressure`'s closure.
   * @returns Cubic metres, negative for an inside-out sheet, given the packed
   *   particle positions, world metres.
   */
  export function prepareSoftBodyVolume(
    domain: IAutoMovieSoftBodyDomain,
  ): (position: ArrayLike<number>) => number {
    return prepareSoftBodyVolumeInternal(domain);
  }

  /**
   * Copy the authored ordered production live-soft id list. A repeated id
   * throws; id existence and moving-boundary compatibility belong to shot
   * selection.
   */
  export function readProductionLiveWearableSoftBodies(
    selected: readonly string[],
  ): string[] {
    return readProductionLiveWearableSoftBodiesInternal(selected);
  }

  /**
   * Find the shortest horizontal or vertical lattice rest edge; return Infinity
   * for no structural edge or a mismatched coordinate-array length.
   */
  export function shortestRestLength(domain: ISoftBodyDomainOrCloth): number {
    return shortestRestLengthInternal(domain);
  }

  /**
   * Measure an indexed soft domain's rest connectivity, each particle its own
   * physical vertex, so every boundary cycle names particles in the faces'
   * winding.
   *
   * The domain's owner measures once and keeps the pieces for as long as it
   * keeps the same rest positions, indices and particle identity; a changed
   * domain is measured again. PositionBasedDynamics `TriangleModel::initMesh`
   * builds a triangle model's connectivity once the same way.
   *
   * @param domain The indexed cloth's identity, rest positions, particles and
   *   triangles.
   * @returns One record per piece, in first-triangle order, with its boundary
   *   cycles.
   */
  export function measureDomainPieces(
    domain: Pick<IAutoMovieIndexedSoftCloth, "id" | "rest" | "mass" | "indices">,
  ): IAutoMovieMeshPiece[] {
    return measureSoftDomainPiecesInternal(domain);
  }

  /**
   * Prepare the resolution of admitted node/bone moving anchors, body capsules
   * and the skin actor's bones from complete absolute primary-motion snapshots,
   * and the replay of cloth over them. This exported resolver currently has
   * portable test consumers and no production/viewer live host.
   *
   * @param props The domain, its held state and its place in the budget.
   * @returns The solve at an absolute step, given the frames from zero to it.
   */
  export function prepareSimulateAutoMovieWearableSoftBody(
    props: Omit<IAutoMovieSimulateWearableSoftBody.IProps, "step" | "frames">,
  ): (
    moment: Pick<
      IAutoMovieSimulateWearableSoftBody.IProps,
      "step" | "frames"
    >,
  ) => IAutoMovieWearableSoftResult {
    return prepareSimulateAutoMovieWearableSoftBodyInternal(props);
  }

  /**
   * Measure declared cloth topology, final state bytes and worst-case neighbour
   * gathers without integrating a frame. The report counts two output xyz
   * arrays, not every solver working buffer or supplied moving-boundary
   * record.
   */
  export function softBodyBudget(
    domain: ISoftBodyDomainOrCloth,
  ): IAutoMovieSoftBodyBudget {
    return softBodyBudgetInternal(domain);
  }

  /**
   * Prepare the force each held particle (an anchor, of zero inverse mass) bears
   * from the compliant constraints that tie it to the rest of the lattice, at
   * the end of a step: the pull a hand holding a cord's end feels.
   *
   * In XPBD a constraint's force is its gradient times its multiplier over the
   * step squared (Macklin, Müller and Chentanez 2016, MIG 2016, equation 9's
   * relation f = grad C^T lambda / dt^2). For an edge from particle i to k with
   * unit direction n from k to i, the force on k is -lambda n / dt^2; a
   * stretched edge has a negative multiplier, so the force points from the held
   * particle into the body that hangs from it. A tether pulls its held root the
   * same way, and a dihedral bend pushes each of its held particles with lambda
   * grad / dt^2. Every direction is read at the step's final positions, where
   * the last sweep left the constraint.
   *
   * @param props The lattice, the rest lengths, the step, and the bends when
   *   declared.
   * @returns The force on every held particle that a constraint pulls, newtons,
   *   world frame, by particle, given the step's positions, the inverse masses,
   *   the multipliers, and the tethers when declared.
   */
  export function prepareSoftBodyHeldLoads(
    props: ISoftBodyHeldLoadsProps,
  ): (moment: ISoftBodyHeldLoadsMoment) => readonly (
    | IAutoMovieVector3
    | undefined
  )[] {
    return prepareSoftBodyHeldLoadsInternal(props);
  }

  /** What every step of a held load shares. */
  export interface ISoftBodyHeldLoadsProps extends Pick<
    IAutoMovieSoftBodyHeldLoads.IProps,
    "columns" | "rows" | "restLength" | "dt"
  > {
    /** The dihedral bends' particles, four a bend; null without bends. */
    vertices: Int32Array<ArrayBufferLike> | null;
  }

  /** What one step of a held load reads. */
  export interface ISoftBodyHeldLoadsMoment extends Pick<
    IAutoMovieSoftBodyHeldLoads.IProps,
    "position" | "inverseMass" | "lambda" | "tethers"
  > {
    /** The dihedral bends' multipliers, one a bend. */
    bendLambda: Float64Array<ArrayBufferLike>;
  }

  /**
   * Find one row-major particle's ordered lattice neighbour, or -1 beyond the
   * rectangular lattice.
   */
  export function softBodyNeighbourOf(
    columns: number,
    rows: number,
    column: number,
    row: number,
    at: number,
  ): number {
    return softBodyNeighbourOfInternal(columns, rows, column, row, at);
  }

  /**
   * Measure the Euclidean distance between two particle triples in a flat
   * position array.
   */
  export function softBodyParticleDistance(
    values: ArrayLike<number>,
    a: number,
    b: number,
  ): number {
    return softBodyParticleDistanceInternal(values, a, b);
  }

  /**
   * Produce a deterministic 32-bit FNV-1a diagnostic of selected numeric cloth
   * fields encoded as little-endian float64 bytes. Equal digests are not proof
   * of equal states: collisions exist and domain/time metadata is omitted.
   */
  export function softBodyStateDigest(state: IAutoMovieSoftBodyState): string {
    return softBodyStateDigestInternal(state);
  }

  /**
   * Prepare the conversion of shot seconds to a nonnegative absolute step. A
   * fixed 1e-9 step-space allowance handles near-boundary floating rounding; the
   * caller admits positive clock spacing and checks the step budget, which also
   * refuses an unbounded time.
   */
  export function prepareSoftBodyStepAt(
    domain: Pick<ISoftBodyDomainOrCloth, "solver">,
  ): (t: number) => number {
    return prepareSoftBodyStepAtInternal(domain);
  }

  /**
   * Prepare fresh mesh arrays from a solved particle field.
   *
   * Two fixed triangles cover each lattice quad. An indexed cloth keeps its
   * authored triangles and UVs. Zero accumulated normals use +Y. Bounds
   * include indexed triangle vertices; a cord with no quads returns null bounds.
   */
  export function prepareSoftBodySurfaceGeometry(
    domain: IAutoMovieSoftBodySurfaceGeometry.IProps["domain"],
  ): (
    state: IAutoMovieSoftBodySurfaceGeometry.IProps["state"],
  ) => IAutoMovieSoftBodySurface {
    return prepareSoftBodySurfaceGeometryInternal(domain);
  }

  /**
   * Report dt*declared reference speed divided by the shortest structural rest
   * edge; no-edge Infinity yields zero. This authored travel ratio is an
   * admission heuristic, not a guarantee against collider tunnelling.
   */
  export function softBodyTravelNumber(domain: ISoftBodyDomainOrCloth): number {
    return softBodyTravelNumberInternal(domain);
  }

  /**
   * Prepare the sweep of compliant distance constraints over a lattice, in place:
   * every edge of the lattice, its row and column neighbours, its diagonals and
   * its second neighbours, projected one after another with its Lagrange
   * multiplier, the extended position-based dynamics of Macklin, Müller and
   * Chentanez 2016 ("XPBD: position-based simulation of compliant constrained
   * dynamics", MIG 2016, pp. 49-54, equations 18 and 17).
   *
   * For an edge between particles i and k with rest length l, the constraint is
   * C = |x_i - x_k| - l, its gradient the unit direction n from k to i, and the
   * time-scaled compliance alpha~ = alpha / dt^2 with alpha the family's
   * compliance in metres per newton. The multiplier's increment is dlambda =
   * (-C
   *
   * - Alpha~ lambda) / (w_i + w_k + alpha~), and the particles move by w_i
   *   dlambda n and -w_k dlambda n, w the inverse masses. Unlike the relaxation
   *   weight of the plain position-based solver, compliance represents a
   *   physical constitutive parameter with explicit step scaling (the paper's
   *   section 4). Finite Gauss-Seidel iteration leaves residual error: four and
   *   sixteen sweeps need not produce identical stretch or bend. Zero
   *   compliance requests an inextensible edge but does not certify
   *   convergence. On a cord, a one-wide lattice, the second neighbours are its
   *   bending constraint in distance form: the distance between the ends of two
   *   consecutive segments, which is regular at a straight rest where the angle
   *   between the segments is not differentiable.
   *
   * Edges are visited in a fixed order (row-major particles, each with the
   * neighbours that follow it in `AutoMovieEngineSoftBodyNeighbours`), so a
   * solve is deterministic. `lambda` holds one multiplier per particle and
   * neighbour slot and is reset by the caller at the start of each step.
   *
   * @param props The lattice, its rest lengths, its compliances and the step.
   * @returns One sweep over the working buffers.
   */
  export function prepareSolveSoftBodyCompliantSweep(
    props: Pick<
      IAutoMovieSolveSoftBodyCompliantSweep.IProps,
      "columns" | "rows" | "restLength" | "compliance" | "dt"
    >,
  ): (
    moment: Pick<
      IAutoMovieSolveSoftBodyCompliantSweep.IProps,
      "predicted" | "inverseMass" | "lambda"
    >,
  ) => void {
    return prepareSolveSoftBodyCompliantSweepInternal(props);
  }

  /**
   * Validate typed soft-body fields, structural rest edges, reference joins and
   * the authored travel heuristic.
   *
   * A travel ratio that overflows still exceeds the travel limit. Its violation
   * has no measured overshoot.
   */
  export function validateSoftBodyDomain(
    props: IAutoMovieValidateSoftBodyDomain.IProps,
  ): IAutoMovieConstraintValidation {
    return validateSoftBodyDomainInternal(props);
  }

  /**
   * Admit a domain's compliance and contact: every compliance not negative, the
   * thickness positive, the friction not negative; and, when a cord asks for
   * self-collision, a step bounded by the cord's thickness.
   *
   * A cord's self-contact is found at the end of a step, so a segment that
   * travels farther than the cord's radius in one step can pass through another
   * between two checks. The domain's declared design speed bounds the travel:
   * `fixedStepSeconds * referenceSpeed <= thickness` is required, the same
   * declared-speed premise the structural travel number rests on. The sheet
   * pass checks swept positions, so this additional bound applies to cords.
   *
   * @param out The collector the domain's validation writes to.
   * @param root The domain's path.
   * @param domain The domain.
   */
  export function validateSoftCompliance(
    out: IAutoMovieViolationAppendSink,
    root: string,
    domain: ISoftBodyDomainOrCloth,
  ): void {
    return validateSoftComplianceInternal(out, root, domain);
  }

  /** Report an identity that repeats one of its earlier siblings'. */
  export function validateSoftIdentity(
    out: IAutoMovieViolationAppendSink,
    path: string,
    label: string,
    id: string,
    earlier: readonly string[],
  ): void {
    return validateSoftIdentityInternal(out, path, label, id, earlier);
  }

  /** Append a type violation for a value outside a safe-integer interval. */
  export function validateSoftInteger(
    out: IAutoMovieViolationAppendSink,
    path: string,
    label: string,
    value: number,
    min: number,
    max: number,
  ): void {
    return validateSoftIntegerInternal(out, path, label, value, min, max);
  }

  /** Append a range violation for an open/closed interval failure. */
  export function validateSoftNumeric(
    out: IAutoMovieViolationAppendSink,
    path: string,
    label: string,
    value: number,
    min: number,
    exclusive: boolean,
    max: number,
  ): void {
    return validateSoftNumericInternal(
      out,
      path,
      label,
      value,
      min,
      exclusive,
      max,
    );
  }

  /** Report a structural rest edge whose squared displacement vanishes. */
  export function validateSoftRestCoincidence(
    out: IAutoMovieViolationAppendSink,
    root: string,
    domain: IAutoMovieSoftBodyDomain,
    a: number,
    b: number,
  ): void {
    return validateSoftRestCoincidenceInternal(out, root, domain, a, b);
  }

  /**
   * Validate three authored vector components through the shared scalar range
   * policy.
   */
  export function validateSoftVector(
    out: IAutoMovieViolationAppendSink,
    path: string,
    value: IAutoMovieVector3,
  ): void {
    return validateSoftVectorInternal(out, path, value);
  }

  /**
   * Prepare the projection of one unanchored particle through authored static
   * colliders, then a step's resolved moving capsules, preserving the running
   * contact count.
   */
  export function prepareProjectSoftBodyContacts(
    colliders: readonly IAutoMovieSoftCollider[],
  ): (
    capsules: readonly IAutoMovieSoftBodyResolvedCapsule[] | null,
  ) => (
    predicted: Float64Array<ArrayBufferLike>,
    particle: number,
    contacts: number,
  ) => number {
    return prepareSoftBodyContactProjection(colliders);
  }

  /**
   * Prepare the static cloth trajectory, sampled at a shot second by snapping to
   * its fixed-clock step. Negative time samples rest. This public sampling API
   * currently has no production/viewer caller.
   */
  export function prepareSampleSoftBody(
    domain: ISoftBodyDomainOrCloth,
    state: string | null = null,
  ): (t: number) => IAutoMovieSoftBodyState {
    return prepareSampleSoftBodyInternal(domain, state);
  }

  /**
   * Prepare the replay of one admitted cloth domain without resolved moving
   * samples, read at an absolute fixed-clock step. Body capsules and a skin are
   * refused. Bound anchors use their static or rest targets. Domain admission
   * is the caller's responsibility. No
   * production/viewer consumer currently invokes this public solver, while
   * portable unit cases exercise its numerical output.
   */
  export function prepareSimulateSoftBody(
    domain: ISoftBodyDomainOrCloth,
    state: string | null = null,
  ): (step: number) => IAutoMovieSoftBodyState {
    return prepareSimulateSoftBodyInternal(domain, state);
  }

  /**
   * Prepare the integration of an admitted cloth domain from its authored rest
   * boundary, read at one absolute fixed step. Without declared compliance and
   * contact the solve is the plain position-based one, operation for operation.
   * With compliance, each sweep projects prepared edges as compliant
   * constraints with their own multipliers
   * (`prepareSolveSoftBodyCompliantSweep`); with contact, a collider's push is
   * followed by Coulomb friction (`prepareApplySoftBodyFriction`). A body with
   * aerodynamics or pressure receives the corresponding impulses before
   * position prediction.
   * A released moving anchor regains its mass and leaves at its last target
   * velocity. Each position and rate must be representable at the step
   * boundary. An observer reads completed steps and the held particles' loads
   * from the compliant distance constraints.
   *
   * Indexed topology is bound once. Its interior hinges and unique edge
   * constraints share the fixed-step integration and contact projections.
   * A domain's tethers, a sheet's dihedral bends and a skin join each sweep in
   * a fixed order: dihedral bends, the distance sweep, tethers, self-contact,
   * then the skin, so a back stop holds at the end of every sweep. A skin needs
   * `boundaries`.
   */
  export function prepareSimulateSoftBodyCore(
    domain: ISoftBodyDomainOrCloth,
    state: string | null,
  ): (
    step: number,
    boundaries: readonly IAutoMovieSoftBodyBoundarySample[] | null,
    observer?: IAutoMovieSoftBodyObserver | null,
  ) => IAutoMovieSoftBodyState {
    return prepareSimulateSoftBodyCoreInternal(domain, state);
  }

  /**
   * Prepare the replay of cloth against a complete resolved moving boundary for
   * every absolute step from zero through the target. Static colliders remain
   * active. Each sample holds every authored moving anchor or releases it, and
   * carries each skin bone once when the domain declares a skin; an observer
   * reads every completed step. This public API currently reaches portable tests
   * through the wearable resolver; no production/viewer host wires that live
   * solver.
   */
  export function prepareSimulateSoftBodyWithBoundaries(
    domain: ISoftBodyDomainOrCloth,
    state: string | null = null,
  ): (
    step: number,
    boundaries: readonly IAutoMovieSoftBodyBoundarySample[],
    observer?: IAutoMovieSoftBodyObserver | null,
  ) => IAutoMovieSoftBodyState {
    return prepareSimulateSoftBodyWithBoundariesInternal(domain, state);
  }

  /** An independent fixed-step integration of one resolved cloth boundary. */
  export interface ISoftBodyBoundaryIntegration {
    /** The absolute step currently held. */
    readonly step: number;

    /** Read a fresh result for the current step. */
    read(): IAutoMovieSoftBodyState;

    /** Consume the next boundary and optionally save the preceding state. */
    advance(
      boundary: IAutoMovieSoftBodyBoundarySample,
      observer?: IAutoMovieSoftBodyObserver | null,
      keepPrevious?: boolean,
    ): void;

    /** Restore the preceding state saved by the most recent advance. */
    rewind(): void;
  }

  /**
   * Prepare independent integrations from an absolute step-zero boundary.
   * Each advance consumes only the next boundary. It may hold particles with
   * no authored anchor, which leave at their last held velocity when omitted.
   * Authored moving anchors still need an explicit target or release on every
   * step. Saving a preceding state copies the particle buffers once and allows
   * that step to be solved again with a revised boundary. A failure inside the
   * solve ends that integration. Boundary refusals leave it at its last step.
   * An observer may read the opposite normal impulse of capsule projection
   * and its angular impulse about the capsule's segment midpoint.
   * The caller still supplies each capsule's resolved position and may use the
   * impulse to place it at the next step.
   *
   * @param domain The soft body's authored material and collider domain.
   * @param state Named rest state, or null to use the default rest state.
   * @param externalCapsules Ids of independently placed capsules. Every boundary
   *   resolves these ids as well as the domain's authored body-capsule ids.
   */
  export function prepareStepSoftBodyWithBoundaries(
    domain: ISoftBodyDomainOrCloth,
    state: string | null = null,
    externalCapsules: readonly string[] = [],
  ): (initial: IAutoMovieSoftBodyBoundarySample) => ISoftBodyBoundaryIntegration {
    return prepareSoftBodyBoundaryIntegration(domain, state, externalCapsules);
  }

  /**
   * Admit an indexed cloth and bind its topology for later boundary integration.
   *
   * Other admission checks can run before integration is prepared. Keep the
   * domain's geometry and material unchanged between admission and integration.
   * The prepared topology preserves the constraint order from admission.
   *
   * @param domain The indexed cloth whose rest topology the integrations share.
   * @returns The ordinary domain findings or a builder of independent integrations.
   */
  export function prepareIndexedSoftClothDomain(
    domain: IAutoMovieIndexedSoftCloth,
  ): IAutoMovieResult<IIndexedSoftClothDomain, IAutoMovieConstraintError, null> {
    return prepareIndexedSoftClothDomainInternal(domain);
  }

  /** A cloth topology admitted for independent boundary integrations. */
  export interface IIndexedSoftClothDomain {
    /** Prepare a run starting from the selected rest state. */
    prepareStepWithBoundaries(
      state?: string | null,
      externalCapsules?: readonly string[],
    ): ReturnType<typeof prepareStepSoftBodyWithBoundaries>;
  }

  /**
   * Allocate the authored rest coordinates with static anchors and one named
   * state's targets applied.
   */
  export function softBodyRestBuffer(
    domain: Pick<ISoftBodyDomainOrCloth, "id" | "rest" | "anchors" | "states">,
    state: string | null,
  ): Float64Array<ArrayBufferLike> {
    return softBodyRestBufferInternal(domain, state);
  }

  /**
   * Return fresh plain coordinates for the authored rest mesh with static
   * anchors and one selected state's targets applied. Production furnishing
   * validation consumes this configuration; moving targets require the separate
   * complete-boundary solver.
   */
  export function softBodyRestConfiguration(
    domain: ISoftBodyDomainOrCloth,
    state: string | null = null,
  ): number[] {
    return Array.from(softBodyRestBuffer(domain, state));
  }

  /**
   * Resolve a shot's share of the authored production-wide live-soft order.
   * Absent selected domains contribute nothing; present static selections and
   * unselected moving domains throw.
   */
  export function selectProductionLiveWearableSoftBodies<
    Domain extends Pick<IAutoMovieSoftBodyDomain, "id" | "anchors" | "colliders">,
  >(
    domains: readonly Domain[],
    selected: readonly string[],
  ): ILiveWearableSoftBodySelection<Domain>[] {
    return selectProductionLiveWearableSoftBodiesInternal<Domain>(
      domains,
      selected,
    );
  }

  /** One element of the result of `selectProductionLiveWearableSoftBodies`. */
  export interface ISelectProductionLiveWearableSoftBodiesResultItem<
    Domain extends Pick<
      IAutoMovieSoftBodyDomain,
      "id" | "anchors" | "colliders"
    >,
  > {
    /** The selected domain that declares a moving boundary. */
    domain: Domain;

    /** The domain's zero-based place in the production-wide live order. */
    subjectIndex: number;

    /** The number of ids in the production-wide live order. */
    maxSubjects: number;
  }
}
