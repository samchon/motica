import type {
  IAutoMovieConicArc,
  IAutoMovieConicArcField,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import {
  AutoMovieEngineConicArcField,
  AutoMovieEngineConicFieldJet,
  AutoMovieEngineConicHermite,
  AutoMovieEngineConicHermiteField,
  AutoMovieEngineViewSectionField,
} from "../../../../index";
import { readGeometryFailureReason } from "../../../geometry-result/readGeometryFailureReason";

/** Actual regular-station scalar tuple. */
type Scalar = IAutoMovieViewSectionField.IStationJet;

/** Prepared numeric/source field, without a callback or registration identity. */
type Prepared = IAutoMovieViewSectionField.IPrepared;

/** The main question supplies the unchanged independent component comparator. */
type Compare = (
  actual: readonly number[],
  expected: readonly number[],
  scale: number,
  name: string,
) => void;

/** Boundary regularity questions separated from closed-form radial oracles. */
export namespace ConstructionConicFieldBoundary {
  /**
   * Guide ownership switches while compact supports approach the exact
   * total-order-two guide limit.
   */
  export function tie(compare: Compare): void {
    const r: Scalar = [Math.SQRT2 - 1, 0, 0];
    const limit: readonly number[] = [3, 0, 0, 0, 0, 3 - 27 / 4];
    const observations: { s: number; phi: number; errors: number[] }[] = [];
    for (const s of [0, -0.001, 0.001, -1e-6, 1e-6, -(2 ** -40), 2 ** -40]) {
      const at: Prepared = prepared(
        [
          [3, 0, 0],
          [2 + s, 1, 0],
          [3, 0, 0],
          [2 - s, -1, 0],
        ],
        [r, r, r, r],
      );
      compare(
        radial(at, 0),
        [3, 0, 0, 0, 0, 3 - 27 / (2 + Math.abs(s)) ** 2],
        1,
        `tie guide ${s}`,
      );
      if (s === 0) continue;
      const patch: IAutoMovieConicHermite.IPatch | null =
        s < 0 ? at.geometry.quarters[0]!.start : at.geometry.quarters[3]!.end;
      if (patch === null)
        throw new Error(
          `Owner-switch source ${s} has no expected short support`,
        );
      const phi: number = (s < 0 ? 1 : -1) * 0.37 * patch.angle;
      const value: IAutoMovieViewSectionField.IRadialJet = radial(at, phi);
      observations.push({
        s,
        phi,
        errors: value.map((v: number, i: number): number => v - limit[i]!),
      });
      if (Math.abs(s) === 2 ** -40)
        compare(value, limit, 1, `vanishing support ${s}`);
    }
  }

  /**
   * Raw native=T(s,p) and the cubic endpoint follow one moving path; reflected
   * tangents obey det(S)=-1.
   */
  export function moving(compare: Compare): void {
    const e: Scalar[] = [
      [3, 0.4, 0.2],
      [2, -0.2, 0.1],
      [4, 0.3, -0.1],
      [1, 0.1, 0.2],
    ];
    const r: Scalar[] = [
      [0.2, 0.03, 0.01],
      [0.4, -0.02, 0.01],
      [0.6, 0.01, -0.02],
      [0.3, 0.02, 0.01],
    ];
    const at: Prepared = prepared(e, r);
    let count: number = 0;
    for (let q: number = 0; q < 4; q++)
      for (const end of [false, true]) {
        const arc: IAutoMovieViewConic.IQuarter<IAutoMovieConicFieldJet.IJet> =
          at.source.quarters[q]!;
        const numeric: IAutoMovieViewConic.IQuarter = at.geometry.quarters[q]!;
        const patch: IAutoMovieConicHermite.IPatch<IAutoMovieConicFieldJet.IJet> | null =
          end ? arc.end : arc.start;
        const primal: IAutoMovieConicHermite.IPatch | null = end
          ? numeric.end
          : numeric.start;
        if (patch === null || primal === null) continue;
        const selected: IAutoMovieConicArc.IRay | null =
          AutoMovieEngineConicHermite.locate(primal, primal.angle);
        if (
          selected === null ||
          selected.position !== "last" ||
          selected.clock !== null
        )
          throw new Error("Moving boundary has no explicit final endpoint");
        const ray: IAutoMovieConicArc.IRay = end
          ? {
              ...selected,
              reverse: true,
              point: [selected.point[1], selected.point[0]],
              tangent: [-selected.tangent[1], -selected.tangent[0]],
              radial: [
                selected.radial[0],
                -selected.radial[1],
                selected.radial[2],
              ],
            }
          : selected;
        const cubic: IAutoMovieConicArcField.IRead =
          AutoMovieEngineConicHermiteField.read(patch, ray);
        if (!cubic.success) throw new Error(readGeometryFailureReason(cubic));
        const a: IAutoMovieConicFieldJet.IJet = arc.extents[end ? 1 : 0];
        const b: IAutoMovieConicFieldJet.IJet = arc.extents[end ? 0 : 1];
        const raw: IAutoMovieConicArcField.IGeometry<IAutoMovieConicFieldJet.IJet> =
          AutoMovieEngineConicArcField.evaluate(
            AutoMovieEngineConicFieldJet.AD,
            a,
            b,
            AutoMovieEngineConicArcField.weight(
              AutoMovieEngineConicFieldJet.AD,
              arc.shoulder,
            ),
            patch.native,
          );
        for (let i: number = 0; i < 2; i++) {
          const expectedPoint: IAutoMovieConicFieldJet.IJet =
            raw.point[end ? 1 - i : i]!;
          const expectedTangent: readonly number[] = raw.tangent[
            end ? 1 - i : i
          ]!.slice(0, 3).map((value: number): number => (end ? -value : value));
          compare(
            cubic.value.point[i]!,
            expectedPoint,
            1,
            `moving point ${q}/${end}/${i}`,
          );
          compare(
            cubic.value.tangent[i]!,
            expectedTangent,
            1,
            `moving tangent ${q}/${end}/${i}`,
          );
        }
        count++;
      }
    if (count === 0) throw new Error("No moving raw/G2 boundary was exercised");
  }
}

/** A refusal remains a named finding, not a substituted native preparation. */
function prepared(
  extents: readonly Scalar[],
  shoulders: readonly Scalar[],
): Prepared {
  const value: IAutoMovieViewSectionField.IPreparation =
    AutoMovieEngineViewSectionField.prepare(extents, shoulders);
  if (!value.success) throw new Error(readGeometryFailureReason(value));
  return value.value;
}

/** Consume exactly the actual field's required six partials. */
function radial(
  at: Prepared,
  phi: number,
): IAutoMovieViewSectionField.IRadialJet {
  const value: IAutoMovieViewSectionField.IRead =
    AutoMovieEngineViewSectionField.read(at, phi);
  if (!value.success) throw new Error(readGeometryFailureReason(value));
  return value.value;
}
