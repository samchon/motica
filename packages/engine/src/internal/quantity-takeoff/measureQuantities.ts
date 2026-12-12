import type {
  AutoMovieQuantitySubject,
  IAutoMovieBuiltEnvironment,
  IAutoMovieDrawingGap,
  IAutoMovieMeasureQuantities,
  IAutoMovieQuantityFinding,
  IAutoMovieQuantityReport,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { AutoMovieEngineRenderTarget } from "../../render/AutoMovieEngineRenderTarget";
import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import { AutoMovieEngineCanonicalJson } from "../../text/AutoMovieEngineCanonicalJson";
import { validateBuiltEnvironment } from "../built-environment-validation/validateBuiltEnvironment";
import { signedBuiltSpaceShellVolume } from "../built-space-volume/signedBuiltSpaceShellVolume";
import { drawingCellVolume } from "../drawing-cells/drawingCellVolume";
import { openingArea } from "../opening-profile/openingArea";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { length as lengthVector3 } from "../vectors/vector3/length";
import { subtract as subtractVector3 } from "../vectors/vector3/subtract";
import { QUANTITY_FIXED_GAPS } from "./QUANTITY_FIXED_GAPS";
import { QUANTITY_MAX_CONTRIBUTORS } from "./QUANTITY_MAX_CONTRIBUTORS";
import { QUANTITY_SUBJECTS } from "./QUANTITY_SUBJECTS";
import { quantityFinding } from "./quantityFinding";

export function measureQuantities(
  props: IAutoMovieMeasureQuantities.IProps,
): IAutoMovieQuantityReport {
  const {
    environment,
  }: { environment: IAutoMovieBuiltEnvironment; maxContributors?: number } =
    props;
  const bound: number =
    props.maxContributors ?? QUANTITY_MAX_CONTRIBUTORS;
  if (bound < 1)
    throw new Error(
      `quantity report contributor bound must be at least 1, but was ${bound}`,
    );
  const validated: IAutoMovieConstraintValidation = validateBuiltEnvironment({
    environment,
  });
  if (validated.success === false) {
    const first: (typeof validated.errors)[number] =
      validated.errors[0]!;
    throw new Error(
      `built environment "${environment.id}" is invalid at ${first.path}: ${first.expected}`,
    );
  }
  const gaps: IAutoMovieDrawingGap[] = [];
  const measured: Map<AutoMovieQuantitySubject, Map<string, number>> = new Map(
    QUANTITY_SUBJECTS.map(
      (
        subject: AutoMovieQuantitySubject,
      ): [AutoMovieQuantitySubject, Map<string, number>] => [
        subject,
        new Map(),
      ],
    ),
  );
  function add(
    subject: AutoMovieQuantitySubject,
    owner: string,
    value: number,
  ): void {
    const owners: Map<string, number> = measured.get(subject)!;
    owners.set(owner, (owners.get(owner) ?? 0) + value);
  }

  for (const entry of environment.surfaces)
    add(
      "space-floor-area",
      entry.space,
      AutoMovieEngineSpace.footprintArea(
        AutoMovieEngineSpace.surfaceFootprint(entry.surface),
      ),
    );

  let unmeasuredCells: number = 0;
  const faceted: string[] = [];
  for (const space of environment.spaces) {
    if (space.fidelity === "faceted") faceted.push(space.id);
    if (space.shell !== undefined) {
      add("space-volume", space.id, signedBuiltSpaceShellVolume(space.shell));
      continue;
    }
    for (const cell of space.cells) {
      const volume: number | null = drawingCellVolume(cell.planes);
      if (volume === null) {
        ++unmeasuredCells;
        continue;
      }
      add("space-volume", space.id, volume);
    }
  }
  if (faceted.length !== 0)
    gaps.push({
      subject: "curved-space-boundary",
      status: "unsupported",
      reason: `${faceted.length} logical space(s) (${faceted.sort(compareCodeUnits).join(", ")}) declare their stated volume faceted, so their measured volume and floor area are the flats they were written as and not the curved region those flats stand for`,
      remedy:
        "read the total as the authored faceted geometry; no enclosing curved region or error bound is declared, and measuring one needs its own curved boundary representation",
    });
  if (unmeasuredCells !== 0)
    gaps.push({
      subject: "unbounded-space-cell",
      status: "not-run",
      reason: `${unmeasuredCells} logical cell(s) are unbounded or degenerate, so no volume could be computed for them and they contribute nothing to their space's total`,
      remedy:
        "close each cell with enough half-spaces to bound a solid, or split the region into bounded cells",
    });

  let unprovenOpenings: number = 0;
  for (const opening of environment.openings) {
    add("opening-count", opening.kind, 1);
    if (opening.profile === undefined) {
      ++unprovenOpenings;
      continue;
    }
    add("opening-area", opening.id, openingArea(opening.profile));
  }
  if (unprovenOpenings !== 0)
    gaps.push({
      subject: "opening-area",
      status: "not-run",
      reason: `${unprovenOpenings} opening(s) declare no void on a boundary face, so the area they remove from their host cannot be measured`,
      remedy:
        "author the opening's profile on a boundary that carries a face, then re-measure",
    });

  for (const connector of environment.connectors) {
    let length: number = 0;
    for (let index: number = 1; index < connector.route.length; ++index)
      length += lengthVector3(
        subtractVector3(
          connector.route[index]!,
          connector.route[index - 1]!,
        ),
      );
    add("connector-length", connector.id, length);
  }

  for (const element of environment.elements) {
    add("element-count", element.kind, 1);
    if (element.model !== null) add("model-occurrence-count", element.model, 1);
  }

  gaps.push(...QUANTITY_FIXED_GAPS);
  gaps.sort((left: IAutoMovieDrawingGap, right: IAutoMovieDrawingGap): number =>
    compareCodeUnits(left.subject, right.subject),
  );

  const report: Omit<IAutoMovieQuantityReport, "digest"> = {
    version: 1,
    protocol: "automovie.quantity.v1",
    environment: environment.id,
    findings: QUANTITY_SUBJECTS.map(
      (subject: AutoMovieQuantitySubject): IAutoMovieQuantityFinding =>
        quantityFinding(subject, measured.get(subject)!, bound),
    ),
    gaps,
  };
  return {
    ...report,
    digest: AutoMovieEngineRenderTarget.autoMovieRenderDigest(
      AutoMovieEngineCanonicalJson.canonicalize(report),
    ),
  };
}
