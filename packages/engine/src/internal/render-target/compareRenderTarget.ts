import {
  IAutoMovieRenderTarget,
  IAutoMovieRenderTargetAsset,
  type IAutoMovieCompareRenderTarget,
  type IAutoMovieRenderTargetDrift,
} from "@automovie/interface";

import { compareCodeUnits } from "../text-order/compareCodeUnits";

export function compareRenderTarget(
  props: IAutoMovieCompareRenderTarget.IProps,
): IAutoMovieCompareRenderTarget.IResult {
  const reported: IAutoMovieRenderTarget = props.report.target;
  const current: IAutoMovieRenderTarget = props.current;
  const drift: IAutoMovieRenderTargetDrift[] = [];
  function compare(field: string, left: unknown, right: unknown): void {
    if (String(left) !== String(right))
      drift.push({ field, reported: String(left), current: String(right) });
  }
  compare("protocol", reported.protocol, current.protocol);
  compare("textureDigest", reported.textureDigest, current.textureDigest);
  compare("renderer.api", reported.renderer.api, current.renderer.api);
  compare("renderer.vendor", reported.renderer.vendor, current.renderer.vendor);
  compare("renderer.device", reported.renderer.device, current.renderer.device);
  for (const key of [
    "width",
    "height",
    "pixelRatio",
    "shadows",
    "shadowType",
    "toneMapping",
    "exposure",
  ] as const)
    compare(`settings.${key}`, reported.settings[key], current.settings[key]);
  const currentAssets: Map<string, string> = new Map(
    current.assets.map(
      (asset: IAutoMovieRenderTargetAsset): [string, string] => [
        asset.path,
        asset.digest,
      ],
    ),
  );
  for (const asset of reported.assets)
    compare(
      `assets["${asset.path}"]`,
      asset.digest,
      currentAssets.get(asset.path) ?? "absent",
    );
  const reportedAssets: Map<string, string> = new Map(
    reported.assets.map(
      (asset: IAutoMovieRenderTargetAsset): [string, string] => [
        asset.path,
        asset.digest,
      ],
    ),
  );
  for (const asset of current.assets)
    if (!reportedAssets.has(asset.path))
      drift.push({
        field: `assets["${asset.path}"]`,
        reported: "absent",
        current: asset.digest,
      });
  drift.sort(
    (
      left: IAutoMovieRenderTargetDrift,
      right: IAutoMovieRenderTargetDrift,
    ): number => compareCodeUnits(left.field, right.field),
  );
  return { fresh: drift.length === 0, drift };
}
