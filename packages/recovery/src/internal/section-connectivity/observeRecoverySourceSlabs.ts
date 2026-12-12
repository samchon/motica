import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieMeshCriticalVertex,
  IAutoMovieRecoveryCriticalBracketsPreparation,
  IAutoMovieRecoveryEventRegion,
  IAutoMovieRecoverySlabObservation,
  IAutoMovieRecoverySourceLineage,
  IAutoMovieRecoverySourceSlabsObservation,
} from "@automovie/interface";

import { createRecoveryEventRegion } from "../event-regions/createRecoveryEventRegion";
import {
  findRecoveryCriticalVertices,
} from "../mesh-measurement/findRecoveryCriticalVertices";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { prepareRecoveryCriticalBrackets } from "./prepareRecoveryCriticalBrackets";

/** Attach measured source components to observed section port identities. */
export function observeRecoverySourceSlabs(
  input: IAutoMovieRecoverySourceSlabsObservation.IInput,
): IAutoMovieResult<IAutoMovieRecoverySlabObservation[], IAutoMovieRecoveryError.IInterruption | IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoverySlabObservation[] | null> {
  if (!input.pairs.length) return { success: true, value: [] };
  const region: (
    query: IAutoMovieRecoveryEventRegion.IQuery,
  ) => IAutoMovieRecoveryEventRegion.IResult = createRecoveryEventRegion({
    verticesMm: input.prepared.mesh.vertices,
    triangles: input.prepared.mesh.triangles,
    canon: input.prepared.canon,
    heights: input.heights,
    incidence: input.exactCoordinateAliases ? "canonical" : "raw",
  });
  const events: IAutoMovieMeshCriticalVertex[] = findRecoveryCriticalVertices(
    input.prepared.mesh,
    input.axis,
    input.heights,
  );
  const heights: number[] = [...new Set(input.heights)].sort(
    (a: number, b: number): number => a - b,
  );
  const sectionByCoordinateMm: Map<number, number> = new Map();
  for (let index: number = 0; index < input.sectionCoordinatesMm.length; ++index) {
    const coordinateMm: number = input.sectionCoordinatesMm[index]!;
    if (!sectionByCoordinateMm.has(coordinateMm))
      sectionByCoordinateMm.set(coordinateMm, index);
  }
  const publicationsByCoordinateMm: Map<
    number,
    IAutoMovieRecoverySourceLineage[]
  > = new Map();
  for (const record of input.publications) {
    let group: IAutoMovieRecoverySourceLineage[] | undefined =
      publicationsByCoordinateMm.get(record.coordinateMm);
    if (group === undefined) {
      group = [];
      publicationsByCoordinateMm.set(record.coordinateMm, group);
    }
    group.push(record);
  }
  const records: IAutoMovieRecoverySlabObservation[] = [];
  for (const [pairIndex, pair] of input.pairs.entries()) {
    const polled: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = input.checkpoint?.();
    if (polled?.success === false) return { ...polled, value: records.length === 0 ? null : records };
    if (pair.beforeMm >= pair.afterMm)
      return retain(refuseRecoveryAdmission(`$input.pairs[${pairIndex}].afterMm`, pair,
        "A strictly increasing pair of observed section coordinates.", "Source slab bounds must be increasing",
        "Name the lower and upper observations in physical order."));
    const ports: Array<IObserveRecoverySourceSlabsPort> = [];
    const portById: Map<string, IObserveRecoverySourceSlabsPort> = new Map();
    for (const side of ["before", "after"] as const) {
      const coordinateMm: number =
        side === "before" ? pair.beforeMm : pair.afterMm;
      const section: number | undefined =
        sectionByCoordinateMm.get(coordinateMm);
      if (section === undefined)
        return retain(refuseRecoveryAdmission(`$input.pairs[${pairIndex}].${side}Mm`, coordinateMm,
          "The exact coordinate of an observed source section.", "Source slab bound has no observed section",
          "Observe this section first or use an existing section coordinate."));
      for (const record of publicationsByCoordinateMm.get(coordinateMm) ?? []) {
        if (record.exactSourceTriangleIds === undefined)
          return retain(refuseRecoveryAdmission(`$input.publications[${input.publications.indexOf(record)}].exactSourceTriangleIds`,
            { coordinateMm, contourIndex: record.contourIndex },
            "Original source face addresses that emitted this cut contour.", "Source slab ports require actual cut-emitting faces",
            "Supply the exact face lineage acquired with the section observation."));
        const publication: IAutoMovieRecoverySourceLineage["publication"] =
          record.publication;
        const id: string = `${side}.section.${section}.contour.${record.contourIndex}`;
        const reference: (typeof ports)[number]["reference"] =
          publication.success && publication.type === "closed"
            ? { kind: "closed", section, curve: publication.loopIndex }
            : publication.success && publication.type === "open"
              ? { kind: "open", section, curve: publication.reportIndex }
              : { kind: "boundary", name: id };
        const entry: IObserveRecoverySourceSlabsPort = {
          id,
          side,
          record,
          reference,
        };
        ports.push(entry);
        if (!portById.has(id)) portById.set(id, entry);
      }
    }
    const candidates: number[] = [
      ...new Set([
        ...input.index.slab(pair.beforeMm, pair.afterMm),
        ...input.index.cut(pair.beforeMm),
        ...input.index.cut(pair.afterMm),
      ]),
    ].sort((a: number, b: number): number => a - b);
    const observed: IAutoMovieRecoveryEventRegion.IResult = region({
      beforeMm: pair.beforeMm,
      afterMm: pair.afterMm,
      candidates,
      ports: ports.map(
        (
          port: (typeof ports)[number],
        ): IAutoMovieRecoveryEventRegion.IQuery["ports"][number] => ({
          id: port.id,
          side: port.side,
          reference: port.reference,
          faces: port.record.exactSourceTriangleIds!,
        }),
      ),
    });
    const record: IAutoMovieRecoverySlabObservation = {
      unit: "mm",
      axis: [...input.axis],
      criticalPolicy: "boundary-regular-path-v1",
      boundsMm: [pair.beforeMm, pair.afterMm],
      sourceIncidence: {
        incidence: observed.incidence,
        triangleOrdinalSpace: "input-triangles",
        vertexOrdinalSpace: "input-vertices",
        nodes: observed.nodes.map(
          (
            node: (typeof observed.nodes)[number],
          ): IAutoMovieRecoverySlabObservation["sourceIncidence"]["nodes"][number] => ({
            id: node.id,
            incidenceId: node.incidenceId,
            vertices: [...node.vertices],
            scalar: node.scalar,
          }),
        ),
        aliases: observed.aliases.map(
          (
            alias: (typeof observed.aliases)[number],
          ): IAutoMovieRecoverySlabObservation["sourceIncidence"]["aliases"][number] => ({
            ...alias,
          }),
        ),
        occurrences: observed.occurrences.map(
          (
            occurrence: (typeof observed.occurrences)[number],
          ): IAutoMovieRecoverySlabObservation["sourceIncidence"]["occurrences"][number] => ({
            ...occurrence,
          }),
        ),
      },
      components: [],
      ports: [],
      events: [],
      issues: [],
    };
    const occurrenceById: Map<string, (typeof observed.occurrences)[number]> =
      new Map(
        observed.occurrences.map(
          (
            row: (typeof observed.occurrences)[number],
          ): [string, (typeof observed.occurrences)[number]] => [row.id, row],
        ),
      );
    for (const port of observed.ports) {
      const owner: (typeof ports)[number] = portById.get(port.id)!;
      record.ports.push({
        id: port.id,
        side: owner.side,
        coordinateMm: owner.record.coordinateMm,
        contourIndex: owner.record.contourIndex,
        publication: { ...owner.record.publication },
        exactSourceTriangleIds: [...owner.record.exactSourceTriangleIds!],
        components: [...port.components],
        occurrences: [...port.occurrences],
        status: port.status,
        parameterCorrespondence: "contour-identity-only",
      });
    }
    for (const component of observed.components)
      record.components.push({
        id: component.id,
        sourceTriangleIds: [...component.faces],
        topology: { ...component.topology },
        cycles: component.cycles.map(
          (
            cycle: (typeof component.cycles)[number],
          ): IAutoMovieRecoverySlabObservation["components"][number]["cycles"][number] => {
            const words: Set<string> = new Set(
              cycle.occurrences.map(
                (occurrence: (typeof cycle.occurrences)[number]): string =>
                  occurrence.id,
              ),
            );
            const sides: Set<"before" | "after" | "physical"> = new Set(
              cycle.occurrences.map(
                (
                  occurrence: (typeof cycle.occurrences)[number],
                ): "before" | "after" | "physical" =>
                  occurrenceById.get(occurrence.id)!.side,
              ),
            );
            return {
              side: sides.size === 1 ? [...sides][0]! : "mixed",
              orientation: cycle.orientation,
              portIds: observed.ports
                .filter((port: (typeof observed.ports)[number]): boolean =>
                  port.occurrences.some((id: string): boolean => words.has(id)),
                )
                .map(
                  (port: (typeof observed.ports)[number]): string => port.id,
                ),
              occurrenceCount: cycle.occurrences.length,
              nodes: [...cycle.nodes],
              occurrences: cycle.occurrences.map(
                (
                  occurrence: (typeof cycle.occurrences)[number],
                ): { id: string; direction: 1 | -1 } => ({ ...occurrence }),
              ),
            };
          },
        ),
        issueCodes: component.issueIds.map(
          (id: number): string => observed.issues[id]!.code,
        ),
      });
    for (const issue of observed.issues)
      record.issues.push({
        code: issue.code,
        sourceTriangleIds: [...issue.faces],
        components: observed.components
          .filter((component: (typeof observed.components)[number]): boolean =>
            component.issueIds.some(
              (id: number): boolean => observed.issues[id] === issue,
            ),
          )
          .map(
            (component: (typeof observed.components)[number]): number =>
              component.id,
          ),
        portIds: [...issue.ports],
      });
    const selected: IAutoMovieMeshCriticalVertex[] = events.filter(
      (event: (typeof events)[number]): boolean =>
        event.level >= pair.beforeMm && event.level <= pair.afterMm,
    );
    const diagnostics: string[] = [];
    const brackets: IAutoMovieRecoveryCriticalBracketsPreparation.IResult =
      prepareRecoveryCriticalBrackets(
        selected,
        heights,
        pair.afterMm - pair.beforeMm,
        new Set(),
        diagnostics,
        [],
      );
    for (const event of selected) {
      const faces: ReadonlySet<number> =
        input.prepared.vertexFaces.get(event.vertex) ?? new Set();
      const components: number[] = observed.components
        .filter((component: (typeof observed.components)[number]): boolean =>
          component.faces.some((face: number): boolean => faces.has(face)),
        )
        .map(
          (component: (typeof observed.components)[number]): number =>
            component.id,
        );
      const bracket: (typeof brackets.bracketed)[number] | undefined =
        brackets.bracketed.find(
          (candidate: (typeof brackets.bracketed)[number]): boolean =>
            candidate.event === event,
        );
      const qualified: boolean =
        !brackets.unsupportedVertices.has(event.vertex) &&
        components.length === 1 &&
        observed.components[components[0]!]!.topology.manifold &&
        observed.components[components[0]!]!.topology.orientable === true &&
        observed.components[components[0]!]!.issueIds.length === 0;
      const eventDiagnostics: string[] = [];
      if (brackets.unsupportedVertices.has(event.vertex))
        eventDiagnostics.push(
          "PL event link, plateau or physical bracket remains unsupported",
        );
      if (components.length !== 1)
        eventDiagnostics.push(
          "Critical source star has no unique clipped two-dimensional component",
        );
      else if (!qualified && !brackets.unsupportedVertices.has(event.vertex))
        eventDiagnostics.push(
          "Incident source component has unresolved topology or incidence issues",
        );
      record.events.push({
        id: `source-critical.${event.vertex}`,
        coordinateMm: event.level,
        pointMm: [...event.p],
        lowerComponents: event.lower,
        upperComponents: event.upper,
        manifold: event.manifold,
        flat: event.flat,
        qualified,
        beforeMm: bracket?.before ?? null,
        afterMm: bracket?.after ?? null,
        components,
        diagnostics: eventDiagnostics,
      });
    }
    records.push(record);
    const reported: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = input.observe?.(record);
    if (reported?.success === false) return { ...reported, value: records };
  }
  return { success: true, value: records };
  function retain(
    refusal: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission>,
  ): IAutoMovieResult.IFailure<IAutoMovieRecoverySlabObservation[] | null, IAutoMovieRecoveryError.IAdmission> {
    return { ...refusal, value: records.length === 0 ? null : records };
  }
}

interface IObserveRecoverySourceSlabsPort {
  id: string;
  side: "before" | "after";
  record: IAutoMovieRecoverySourceLineage;
  reference: IAutoMovieRecoveryEventRegion.IQuery["ports"][number]["reference"];
}
