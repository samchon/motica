import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "../index";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieConstructionOutlineRange,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";


test("view outline tolerance owns tolerance boundaries for outline reads and rejects a nonfinite chart", (): void => {
  type Created = IAutoMovieViewOutline.IResult;

  function outline(
    values: readonly number[],
    parameter?: IAutoMovieConstructionOutlineParameter,
  ): IAutoMovieViewPart.IOutline {
    return {
      knots: [0, 1, 2].map(
        (i: number): IAutoMovieViewPart.IKnot => ({
          site: `source.${i}`,
          station: parameter === undefined ? i : 2 * i,
          value: values[i]!,
        }),
      ),
      ...(parameter === undefined ? {} : { parameter }),
    };
  }
  function admitted(
    label: string,
    created: Created,
  ): IAutoMovieViewOutline.IOutline {
    if (!created.success) throw new Error(`${label}: ${created.errors.map(({ reason }) => reason).join("\n")}`);
    return created.value;
  }
  function refused(
    label: string,
    created: Created,
    contract: string,
    text: string,
  ): void {
    return assert(
      !created.success &&
        created.errors.some((error) => error.contract === contract && error.reason.includes(text)),
      label,
    );
  }
  function read(
    source: IAutoMovieViewOutline.IOutline,
    station: number,
  ): IAutoMovieViewOutline.IReading {
    const reading: IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> =
      AutoMovieEngineViewOutlineRead.at(source, station);
    if (!reading.success) throw new Error(readGeometryFailureReason(reading));
    return reading.value;
  }
  const range: IAutoMovieConstructionOutlineRange = {
    minimum: 0,
    maximum: 100,
  };

  admitted(
    "range 100.1",
    AutoMovieEngineViewOutline.create({ ...outline([0, 50, 100.1]), range }),
  );
  refused(
    "range 101",
    AutoMovieEngineViewOutline.create({ ...outline([0, 50, 101]), range }),
    "outline",
    "outside its declared range",
  );

  const pole: IAutoMovieViewOutline.IOutline = admitted(
    "pole -3.55e-15",
    AutoMovieEngineViewOutline.create(
      outline([5, 10, -3.552713678800501e-15]),
      {
        top: 2,
      },
    ),
  );
  assert.deepStrictEqual(read(pole, 2).value, 0, "pole reads 0");
  refused(
    "pole 0.5",
    AutoMovieEngineViewOutline.create(outline([5, 10, 0.5]), { top: 2 }),
    "pole knot",
    "is not 0 at the pole station",
  );

  const angle: IAutoMovieViewOutline.IOutline = admitted(
    "angle",
    AutoMovieEngineViewOutline.create(
      outline([10, 11, 10], { type: "angle", bottom: 0, top: 4 }),
    ),
  );
  const end: IAutoMovieViewOutline.IReading = read(angle, 4);
  const near: IAutoMovieViewOutline.IReading = read(angle, 4.004);
  assert.deepStrictEqual(
    [near.value, near.parameter],
    [end.value, end.parameter],
    "4.004 reads the endpoint",
  );
  const far: IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> =
    AutoMovieEngineViewOutlineRead.at(angle, 4.1);
  assert(
    !far.success &&
      readGeometryFailureReason(far).includes("overflows inside the source parameter domain"),
    "4.1 outside the domain",
  );
});
