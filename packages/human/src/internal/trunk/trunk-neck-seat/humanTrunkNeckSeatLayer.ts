import {
  AutoMovieEngineLoftFrameSource,
  AutoMovieEngineLoftSection,
  AutoMovieEngineLoftSectionConnect,
  AutoMovieEngineLoftSectionSource,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
} from "@automovie/interface";

/**
 * The neck's bottom layer as the shoulders' top layer (rule J3): its
 * coefficients, lift and slopes, and as its curvatures the second station
 * derivative of the neck's own first interval at its start, so the shoulders'
 * last interval meets the neck's first with the same curvature. The current
 * neck's coefficients are frame-relative, whereas old trunk coefficients are
 * world-horizontal. Its level frame, both station jets and actual owner must
 * therefore survive beside the coefficients. The receiving family explicitly
 * frames its old rows before its Hermite solve. This regular boundary uses
 * physical-station jets, not singular pole jets. The +X/+Z basis must be
 * fixed through both derivative orders and world height must advance one mm
 * per station mm. Existing frame/source/view records are borrowed immutably
 * for the receiving definition's lifetime; coefficient and lift arrays are
 * copied. A stale owner or an unsupported chart throws before any alternate
 * geometry is built. The source validator owns snapshot consistency; these
 * checks own the old trunk's chart premise.
 *
 * @param neck The neck chain.
 * @returns A layer carrying the neck's jets at its bottom.
 * @evidence contracts/common.md#principled-implementation Retains the actual complete native endpoint family beside the same regular station, compatibility coefficients, frame/lift station jets and actual axis owner; only an originally unframed horizontal layer receives its identity-plane interpretation.
 * @evidence contracts/common.md#clear-and-simple-design Returns one explicit boundary record for the receiver's identity-framed horizontal family.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts The central source validator checks snapshot ownership; unsupported coordinates or incomplete lift jets throw instead of being dropped, levelled or zero-filled as measured data.
 * @evidence contracts/common.md#meaningful-documentation States root versus physical jets, fixed-plane derivative premises, immutable borrowing and changed old-family interpolation.
 * @evidence contracts/performance.md#efficient-algorithms Copies O(N) coefficient/lift arrays and validates the frame; native capture additionally pays the source owner's bracket, layer/law/binding search and actual scalar2 lookup costs. No mesh or complete part is rebuilt.
 * @evidence contracts/performance.md#reuse-equivalent-work Borrows the unchanged frame/source snapshots and keeps the owner's existing coefficient curvatures when supplied.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned numeric arrays and explicit endpoint/binding snapshots, and borrows immutable frame records for the receiving definition's lifetime without retaining the original chain globally.
 */
export function humanTrunkNeckSeatLayer(neck: IAutoMovieLoftChain): IAutoMovieResult<IAutoMovieLoftChain.ILayer, IAutoMovieGeometryError, null> {
  const a: IAutoMovieLoftChain.ILayer = neck.layers[0]!;
  const b: IAutoMovieLoftChain.ILayer = neck.layers[1]!;
  const H: number = b.y - a.y;
  const admitted: ReturnType<typeof AutoMovieEngineLoftFrameSource.validate> =
    AutoMovieEngineLoftFrameSource.validate(a);
  if (!admitted.success) return admitted;
  const warnings: IAutoMovieGeometryError[] = [...(admitted.warnings ?? [])];
  if (
    a.frame !== undefined &&
    (a.frame.origin[1] !== a.y ||
      a.frame.u.some((v: number, i: number): boolean => v !== [1, 0, 0][i]) ||
      a.frame.v.some((v: number, i: number): boolean => v !== [0, 0, 1][i]) ||
      a.frameSlopes === undefined ||
      a.frameCurvatures === undefined)
  )
    throw new Error(
      "The old trunk needs a regular level +X/+Z neck boundary at the same world height",
    );
  const frame: IAutoMovieLoftSectionFrame = a.frame ?? {
    origin: [0, a.y, 0],
    u: [1, 0, 0],
    v: [0, 0, 1],
  };
  const frameSlopes: IAutoMovieLoftSectionFrame = a.frameSlopes ?? {
    origin: [0, 1, 0],
    u: [0, 0, 0],
    v: [0, 0, 0],
  };
  const frameCurvatures: IAutoMovieLoftSectionFrame = a.frameCurvatures ?? {
    origin: [0, 0, 0],
    u: [0, 0, 0],
    v: [0, 0, 0],
  };
  if (
    frameSlopes.origin[1] !== 1 ||
    frameCurvatures.origin[1] !== 0 ||
    [
      ...frameSlopes.u,
      ...frameSlopes.v,
      ...frameCurvatures.u,
      ...frameCurvatures.v,
    ].some((value: number): boolean => value !== 0)
  )
    throw new Error(
      "The old trunk needs unit world-height station speed and a fixed +X/+Z boundary basis through second order",
    );
  if (
    (a.lift !== undefined && a.liftSlopes === undefined) ||
    (a.lift === undefined && a.liftCurvatures !== undefined)
  )
    throw new Error("The neck boundary has incomplete lift station jets");

  // A cubic Hermite interval of width H with end values f0, f1 and slopes
  // m0, m1 has f'' at its start of (6 (f1 - f0) / H - 4 m0 - 2 m1) / H.
  const curvatures: number[] = a.coefficients.map(
    (f0: number, i: number): number =>
      a.curvatures !== undefined
        ? a.curvatures[i]!
        : (6 * (b.coefficients[i]! - f0)) / (H * H) -
          (4 * a.slopes[i]! + 2 * b.slopes[i]!) / H,
  );

  const boundary: IAutoMovieLoftChain.ILayer = {
    y: a.y,
    coefficients: [...a.coefficients],
    slopes: [...a.slopes],
    curvatures,
    frame,
    frameSlopes,
    frameCurvatures,
    ...(a.frameSource === undefined ? {} : { frameSource: a.frameSource }),
    ...(a.coefficientSource === undefined
      ? {}
      : { coefficientSource: a.coefficientSource }),
    ...(a.view === undefined ? {} : { view: a.view }),
    ...(a.lift !== undefined
      ? { lift: [...a.lift], liftSlopes: [...a.liftSlopes!] }
      : {}),
    ...(a.liftCurvatures === undefined
      ? {}
      : { liftCurvatures: [...a.liftCurvatures] }),
  };
  if (AutoMovieEngineLoftSection.present(neck)) {
    const field: ReturnType<typeof AutoMovieEngineLoftSectionConnect.capture> =
      AutoMovieEngineLoftSectionConnect.capture(neck, a.y);
    if (field.warnings !== undefined) warnings.push(...field.warnings);
    if (!field.success) return { ...field, warnings };
    boundary.sectionSource = AutoMovieEngineLoftSectionSource.bind(boundary, field.value);
  }
  return { success: true, value: boundary, warnings };
}
