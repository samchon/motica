import type { IAutoMovieDeliveryCrop } from "@automovie/interface";

import { DeliveryCropInputError } from "./DeliveryCropInputError";
import { WHOLE_DELIVERY_CROP } from "./WHOLE_DELIVERY_CROP";

export function resolveDeliveryCrop(
  crop: IAutoMovieDeliveryCrop | undefined,
): IAutoMovieDeliveryCrop {
  const resolved: IAutoMovieDeliveryCrop = crop ?? WHOLE_DELIVERY_CROP;
  if (
    [resolved.left, resolved.top, resolved.right, resolved.bottom].every(
      (edge: number): boolean => edge >= 0 && edge <= 1,
    ) === false ||
    resolved.left >= resolved.right ||
    resolved.top >= resolved.bottom
  )
    throw new DeliveryCropInputError(
      "Delivery crop edges must be normalized to [0, 1], and ordered left < right and top < bottom.",
    );
  return { ...resolved };
}
