import type { IAutoMovieViewOutline } from "@automovie/interface";

/** Locate a refusal on the authored outline or its closing station. */
export function readViewOutlineError(
  contract: IAutoMovieViewOutline.IError["contract"],
  path: string,
  value: unknown,
  reason: string,
): IAutoMovieViewOutline.IError {
  const expected: string = {
    outline: "A representable view source on an increasing station interval.",
    "pole knot": "A terminal knot of zero extent at the declared pole station.",
    "pole parameter": "A source parameter that agrees with the closing pole.",
  }[contract];
  const fix: string = {
    outline: "Correct the named view source inputs so they admit an interpolated outline.",
    "pole knot": "Place the limiting zero-extent knot at the requested pole.",
    "pole parameter": "Use the closing part's pole to derive the source parameter.",
  }[contract];
  return { domain: "geometry", kind: "surface", severity: "error", path, value, expected, reason, fix, contract };
}
