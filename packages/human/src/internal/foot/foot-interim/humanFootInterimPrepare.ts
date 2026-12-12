import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyMeasures,
  IAutoMovieHumanFootBreadth,
  IAutoMovieHumanFootConnection,
  IAutoMovieHumanFootFrame,
  IAutoMovieHumanFootHost,
  IAutoMovieHumanFootInterim,
  IAutoMovieHumanFootPart,
  IAutoMovieHumanFootSource,
  IAutoMovieHumanFootToeSources,
  IAutoMovieHumanSiteControls,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanToePart,
  IAutoMovieLoftContract,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteDefinitionPublish } from "../../calibration/site-definition/humanSiteDefinitionPublish";
import { humanFootToeSourcesCreate } from "../../digit/foot-toe-sources/humanFootToeSourcesCreate";
import { humanFootArchDorsum } from "../foot-arch/humanFootArchDorsum";
import { humanFootBreadthMeasure } from "../foot-breadth/humanFootBreadthMeasure";
import { humanFootConnectionAnkle } from "../foot-connection/humanFootConnectionAnkle";
import { humanFootDorsumCreate } from "../foot-dorsum/humanFootDorsumCreate";
import { humanFootHostAcrossSupport } from "../foot-host/humanFootHostAcrossSupport";
import { humanFootHostCreate } from "../foot-host/humanFootHostCreate";
import { humanFootHostPlace } from "../foot-host/humanFootHostPlace";
import { humanFootHostSourcePlan } from "../foot-host/humanFootHostSourcePlan";
import { humanFootPartControls } from "../foot-part/humanFootPartControls";
import { humanFootSourcePrepare } from "../foot-source/humanFootSourcePrepare";
import { humanResultReason } from "../../result/humanResultReason";

/** Admit the ankle at its retained leg station before completing the foot. */
export function humanFootInterimPrepare(
  name: "left" | "right",
  d: IAutoMovieHumanFootFrame.IDimensions,
  ankle: AutoMovieVector3Tuple,
  leg: IAutoMovieHumanFootInterim.IAnkleInput,
  measures: IAutoMovieHumanBodyMeasures,
  scale: number,
): IAutoMovieHumanFootInterim.IPrepared {
  let source: IAutoMovieHumanFootSource.ISource | undefined;
  let completedPart: IAutoMovieViewPart | null = null;
  let axis: IAutoMovieViewPart["axis"];
  if ("source" in leg) {
    source = leg.source;
    axis = source.axis ?? source.part.axis;
  } else {
    completedPart = leg.part;
    if (completedPart === null)
      throw new Error(
        `The ${name} foot needs its actual prepared leg source`,
      );
    axis = completedPart.axis;
  }
  const station: number | null = leg.ankleStation;
  if (station === null)
    throw new Error(`The ${name} foot needs its actual prepared leg source`);
  const anchor: AutoMovieVector3Tuple = axis.at(station).origin;
  const mismatch: number = Math.hypot(
    ...anchor.map(
      (value: number, coordinate: number): number =>
        value - ankle[coordinate]!,
    ),
  );
  const roundoff: number =
    64 *
    Number.EPSILON *
    Math.max(1, ...anchor.map(Math.abs), ...ankle.map(Math.abs));
  if (Math.abs(mismatch) === Infinity || mismatch > roundoff)
    throw new Error(
      `The ${name} public ankle misses its actual leg source by ${mismatch} mm`,
    );
  const frame: IAutoMovieHumanFootHost.IFrame = humanFootHostPlace(
    name,
    d,
    anchor,
    scale,
  );
  const owner: IAutoMovieHumanFootSource.ISource =
    source ?? humanFootSourcePrepare(completedPart!);
  const connection: IAutoMovieHumanFootConnection.IAnkle =
    humanFootConnectionAnkle(owner, station, frame.along);
  const plan: IAutoMovieHumanFootHost.IPlan =
    humanFootHostSourcePlan(d, measures, scale, frame.back);
  const support: IAutoMovieHumanFootHost.ITransverse =
    humanFootHostAcrossSupport(d, plan);

  // Horizontal guides scale together. The local parent field owns Y;

  // native fullness does not promise anisotropic chord-height invariance.
  const unit: IAutoMovieHumanFootPart.IInput = humanFootHostCreate(
    name,
    d,
    frame,
    plan,
    support,
    1,
  );
  const unitDefinition: IAutoMovieHumanSiteControls.IOutput = roof(
    unit,
    connection,
    measures,
    scale,
  );
  const measured: IAutoMovieResult<IAutoMovieHumanFootBreadth.ISupport, IAutoMovieGeometryError, null> =
    humanFootBreadthMeasure(
      unit,
      humanFootToeSourcesCreate(unit, unitDefinition).map(
        (
          toe: IAutoMovieHumanFootToeSources.ICandidate,
        ): IAutoMovieHumanToePart.IInput => toe.part,
      ),
      unitDefinition,
    );
  if (!measured.success)
    throw new Error(
      `The ${name} metatarsal source cannot own public breadth: ${humanResultReason(measured)}`,
    );
  const raw: IAutoMovieHumanFootBreadth.ISupport = measured.value;
  const transverse: number = d.breadth / raw.breadth;
  if (transverse <= 0 || Math.abs(transverse) === Infinity)
    throw new Error(
      `The ${name} metatarsal source needs a positive transverse scale`,
    );
  const foot: IAutoMovieHumanFootPart.IInput = humanFootHostCreate(
    name,
    d,
    frame,
    plan,
    support,
    transverse,
  );
  const controls: IAutoMovieHumanSiteControls.IOutput = roof(
    foot,
    connection,
    measures,
    scale,
  );
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  return {
    foot,
    controls,
    toes: humanFootToeSourcesCreate(foot, controls),
    diagnostics,
    definition(): IAutoMovieHumanSourceDefinition {
      return humanSiteDefinitionPublish(controls);
    },
  };
}

/**
 * Author only the replacement dorsal scalar from the actual ankle contact; the foot and toes share these original coefficients.
 */
function roof(
  foot: IAutoMovieHumanFootPart.IInput,
  connection: IAutoMovieHumanFootConnection.IAnkle,
  measures: IAutoMovieHumanBodyMeasures,
  scale: number,
): IAutoMovieHumanSiteControls.IOutput {
  const base: IAutoMovieHumanSiteControls.IOutput =
    humanFootPartControls(foot);
  if (base.controls === null)
    throw new Error(
      base.diagnostics
        .map(
          (diagnostic: IAutoMovieLoftContract.IDiagnostic): string =>
            diagnostic.detail,
        )
        .join("; "),
    );
  foot.dorsal = humanFootDorsumCreate({
    part: base.controls.scalars,
    heel: foot.heel,
    along: foot.along,
    length: foot.length,
    height: foot.height,
    arch: humanFootArchDorsum(measures) * scale,
    ankle: connection,
  });
  foot.ankle = connection;
  return humanFootPartControls(foot, base);
}
