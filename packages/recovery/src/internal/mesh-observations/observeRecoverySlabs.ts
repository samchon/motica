import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieMeshPlaneContour,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryMeshIncidencePreparation,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoverySavedSection,
  IAutoMovieRecoverySavedSectionCutsBinding,
  IAutoMovieRecoveryScalarIndex,
  IAutoMovieRecoverySlabObservation,
  IAutoMovieRecoverySlabs,
  IAutoMovieRecoverySlabsInput,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import {
  prepareRecoveryMeshIncidence,
} from "../chart-topology/prepareRecoveryMeshIncidence";
import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import { createRecoveryScalarIndex } from "../scalar-intervals/createRecoveryScalarIndex";
import {
  bindRecoverySavedSectionCuts,
} from "../section-connectivity/bindRecoverySavedSectionCuts";
import {
  observeRecoverySourceSlabs,
} from "../section-connectivity/observeRecoverySourceSlabs";
import { prepareCutExact } from "./prepareCutExact";

/**
 * Observe exact source slabs without reading, converting or fitting
 * coefficients. One prepared source/scalar chart recuts every saved endpoint
 * plane and binds its complete raw-contour population to caller-attested saved
 * publications. Source identities, selected original ordinal space,
 * registration and artifact byte commitments must already be verified by the
 * caller. Matching strings, frames, raw addresses and admitted closure do not
 * verify a curve's geometry, physical phase, direction, approximation error or
 * transverse jets. All source components and unsupported contacts survive.
 * Failed curve resume is absent.
 *
 * Source arrays and saved records must remain unchanged during this synchronous
 * call. Progress and slab observers are cooperative checkpoints; throwing fails
 * the operation without a value. Slab callbacks receive independent copies,
 * provisional until success; callback-requested cancellation stops later
 * work/delivery. No timer, listener, filesystem, host, source normal or
 * coefficient payload is involved.
 */
export function observeRecoverySlabs(
  input: IAutoMovieRecoverySlabsInput,
  options: Pick<
    IAutoMovieRecoveryOptions,
    "cancelled" | "onProgress" | "onSourceSlab"
  > = {},
): IAutoMovieRecoveryResult<IAutoMovieRecoverySlabs> {
  const operator: IAutoMovieRecoveryResult<never>["operator"] =
    "source-slabs-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(cancellation))
      return interruptedRecovery(operator, recoveryCancellation("source-slab-admission"));

    function checkpoint(phase: string = "source-slab-cuts"): AutoMovieRecoveryBudgetCallback.ICheckpointStatus {
      return pollRecoveryCancellation(cancellation) ? recoveryCancellation(phase) : undefined;
    }
    function progress(phase: string, done: number, total: number): AutoMovieRecoveryBudgetCallback.ICheckpointStatus {
      const before: ReturnType<typeof checkpoint> = checkpoint(phase);
      if (before?.success === false) return before;
      options.onProgress?.(phase, done, total);
      return checkpoint(phase);
    }
    const registered: ReturnType<typeof createRecoveryPlaneFrame> = createRecoveryPlaneFrame(
      [0, 0, 0],
      input.axis,
      input.reference,
      "$input.axis",
    );
    if (!registered.success) return interruptedRecovery(operator, registered);
    const frame: IAutoMoviePlaneFrame = registered.value;
    if (
      ![frame.n, frame.u, frame.v].every(
        (axis: [number, number, number]): boolean => Math.hypot(...axis) > 0,
      )
    )
      return terminateRecovery(operator, "refused", ["Source slab frame is unresolved"]);
    const physicalFrame: IAutoMovieRecoverySlabs["frame"] = {
      originMm: [...frame.origin],
      n: [...frame.n],
      u: [...frame.u],
      v: [...frame.v],
    };
    for (const saved of input.savedSections)
      if (
        saved.sourceIdentity !== input.sourceIdentity ||
        saved.sourceSelectionIdentity !== input.sourceSelectionIdentity ||
        saved.exactCoordinateAliases !== input.exactCoordinateAliases ||
        !sameFrame(saved.frame, physicalFrame)
      )
        return terminateRecovery(
          operator,
          "refused",
          [
            `Saved section ${saved.coordinateMm} has a different caller source, selection, exact-alias policy or physical frame`,
          ],
        );
    let stopped: ReturnType<typeof progress> = progress("source-slab-cuts", 0, input.savedSections.length);
    if (stopped?.success === false) return interruptedRecovery(operator, stopped);
    const prepared: IAutoMovieRecoveryMeshIncidencePreparation.IResult =
      prepareRecoveryMeshIncidence(input, input.verticesMm);
    const heights: number[] = input.verticesMm.map(
      (point: [number, number, number]): number =>
        point[0] * frame.n[0] + point[1] * frame.n[1] + point[2] * frame.n[2],
    );
    const index: IAutoMovieRecoveryScalarIndex.ICreateResult =
      createRecoveryScalarIndex(input.triangles, heights);
    const cut: (
      plane: IAutoMoviePlaneFrame,
      level: number,
      candidates?: readonly number[],
      select?: (triangle: number) => boolean,
    ) => IAutoMovieMeshPlaneContour[] = prepareCutExact(
      prepared.mesh,
      heights,
      true,
    );
    const sections: IAutoMovieRecoverySlabs["sections"] = [];
    function observation(
      slabs: IAutoMovieRecoverySlabObservation[],
      coverage: IAutoMovieRecoveryResult.Coverage,
      findings: readonly IAutoMovieRecoveryError[],
    ): IAutoMovieRecoveryResult<IAutoMovieRecoverySlabs> {
      const value: IAutoMovieRecoverySlabs = {
        name: input.name,
        sourceIdentity: input.sourceIdentity,
        sourceSelectionIdentity: input.sourceSelectionIdentity,
        axis: [...input.axis],
        reference: [...input.reference],
        frame: physicalFrame,
        bindingAuthority: "raw-cut-addresses-and-closure-only",
        callerBindingRequired: true,
        curveCoefficientsRead: false,
        sections,
        slabs,
      };
      return completeRecovery(
        operator, coverage, value,
        [
          "Caller source/selection/artifact identities were compared, not hashed; the caller owns byte and registration verification",
          "Raw contour ordinals, source face sets and admitted closure were verified; symbolic curve names do not verify coefficients, degree, phase, direction, fit error or transverse jets",
          "No coefficient was read or fitted; failed coefficient resume and generated-surface authorization remain unsupported",
        ],
        findings,
      );
    }
    function interrupted(
      failure: IAutoMovieResult.IFailure<unknown, IAutoMovieRecoveryError>,
      slabs: IAutoMovieRecoverySlabObservation[] = [],
    ): IAutoMovieRecoveryResult<IAutoMovieRecoverySlabs> {
      return sections.length === 0 && slabs.length === 0
        ? interruptedRecovery(operator, { ...failure, value: null })
        : observation(slabs, "partial", [...(failure.warnings ?? []), ...failure.errors]);
    }
    for (const [sectionIndex, saved] of input.savedSections.entries()) {
      stopped = checkpoint();
      if (stopped?.success === false) return interrupted(stopped);
      const origin: [number, number, number] = [
        frame.n[0] * saved.coordinateMm,
        frame.n[1] * saved.coordinateMm,
        frame.n[2] * saved.coordinateMm,
      ];
      const contours: IAutoMovieMeshPlaneContour[] = cut(
        { ...frame, origin },
        saved.coordinateMm,
        index.cut(saved.coordinateMm),
      );
      const bound: IAutoMovieRecoverySavedSectionCutsBinding.IResult =
        bindRecoverySavedSectionCuts({
          saved,
          contours,
          prepared,
          checkpoint,
        });
      if (!bound.success) return interrupted(bound);
      if (bound.value === null) throw new Error("Saved section binding produced no section.");
      sections.push(bound.value);
      stopped = progress(
        "source-slab-cuts",
        sectionIndex + 1,
        input.savedSections.length,
      );
      if (stopped?.success === false) return interrupted(stopped);
    }
    let partial: boolean = sections.some(
      (section: IAutoMovieRecoverySlabs["sections"][number]): boolean =>
        section.sourceLineage.some(
          (record: (typeof section.sourceLineage)[number]): boolean =>
            !record.publication.success || record.publication.type !== "closed",
        ),
    );
    let completed: number = 0;
    stopped = progress("source-slabs", 0, input.slabPairs.length);
    if (stopped?.success === false) return interrupted(stopped);
    const observed: ReturnType<typeof observeRecoverySourceSlabs> =
      observeRecoverySourceSlabs({
        prepared,
        heights,
        axis: frame.n,
        exactCoordinateAliases: input.exactCoordinateAliases,
        index,
        pairs: input.slabPairs,
        sectionCoordinatesMm: sections.map(
          (section: IAutoMovieRecoverySlabs["sections"][number]): number =>
            section.coordinateMm,
        ),
        publications: sections.flatMap(
          (
            section: IAutoMovieRecoverySlabs["sections"][number],
          ): typeof section.sourceLineage => section.sourceLineage,
        ),
        checkpoint: (): ReturnType<typeof checkpoint> => checkpoint("source-slabs"),
        observe: (record: IAutoMovieRecoverySlabObservation): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => {
          const before: ReturnType<typeof checkpoint> = checkpoint("source-slabs");
          if (before?.success === false) return before;
          partial ||=
            record.issues.length > 0 ||
            record.events.some(
              (event: (typeof record.events)[number]): boolean =>
                !event.qualified,
            ) ||
            record.ports.some(
              (port: (typeof record.ports)[number]): boolean =>
                port.status === "missing" || port.status === "ambiguous",
            ) ||
            record.components.some(
              (component: (typeof record.components)[number]): boolean =>
                !component.topology.manifold ||
                component.topology.orientable !== true,
            );
          options.onSourceSlab?.(structuredClone(record));
          const after: ReturnType<typeof checkpoint> = checkpoint("source-slabs");
          if (after?.success === false) return after;
          return progress("source-slabs", ++completed, input.slabPairs.length);
        },
      });
    if (!observed.success) return interrupted(observed, observed.value ?? []);
    stopped = checkpoint("source-slab-publication");
    if (stopped?.success === false) return interrupted(stopped, observed.value);
    return observation(observed.value, partial ? "partial" : "complete", observed.warnings ?? []);
  } catch (failure: unknown) {
    return terminateRecovery(
      operator,
      "failed",
      [
        failure instanceof Error ? failure.message : String(failure),
      ],
    );
  }
}

/**
 * Whether a saved section's frame equals the observed plane frame exactly.
 */
function sameFrame(
  saved: IAutoMovieRecoverySavedSection["frame"],
  actual: IAutoMovieRecoverySlabs["frame"],
): boolean {
  return FRAME_KEYS.every((key: FrameKey): boolean =>
    saved[key].every(
      (value: number, index: number): boolean => value === actual[key][index],
    ),
  );
}

/**
 * A plane frame's member: its origin or one of its three axes.
 */
type FrameKey = keyof IAutoMovieRecoverySlabs["frame"];

/**
 * The plane frame's members, compared one by one.
 */
const FRAME_KEYS: readonly FrameKey[] = ["originMm", "n", "u", "v"];
