import type { AutoMovieExternalModelResourceResolver } from "@automovie/interface";

import { formatCount } from "../../text/formatCount";
import { object } from "../properties/object";
import { decodeDataUri } from "./decodeDataUri";

/**
 * Binds declared glTF buffers and images to resident bytes.
 *
 * Only GLB/VRM buffer zero can borrow BIN, with at most three pad bytes. URI
 * buffers must match declared lengths and views must fit. Resolves external
 * URIs independently and requires nonempty image bytes.
 */
export function validatePayloadClosure(
  props: IValidatePayloadClosureProps,
): Uint8Array[] {
  const payloads: Uint8Array[] = props.buffers.map(
    (value: unknown, index: number): Uint8Array => {
      const buffer: Record<string, unknown> = object(
        value,
        `buffers[${index}]`,
      );
      const length: number = buffer.byteLength as number;
      if (buffer.uri === undefined) {
        if (props.format === "gltf" || index !== 0)
          throw new Error(
            `buffers[${index}] cannot use the GLB BIN chunk in this container.`,
          );
        if (props.bin === null)
          throw new Error(
            `buffers[${index}] declares ${formatCount(length, "byte")} but the GLB has no BIN chunk.`,
          );
        if (props.bin.byteLength < length || props.bin.byteLength > length + 3)
          throw new Error(
            `GLB BIN chunk length ${props.bin.byteLength} does not cover buffers[${index}].byteLength ${length} with at most three padding bytes.`,
          );
        return props.bin;
      }
      const uri: string = buffer.uri as string;
      if (uri.startsWith("data:")) {
        const bytes: Uint8Array = decodeDataUri(uri, `buffers[${index}].uri`);
        if (bytes.byteLength !== length)
          throw new Error(
            `buffers[${index}] data URI has ${formatCount(bytes.byteLength, "byte")}, not declared byteLength ${length}.`,
          );
        return bytes;
      }
      const bytes: Uint8Array | null = props.resolveResource?.(uri) ?? null;
      if (bytes === null)
        throw new Error(
          `External buffer "${uri}" has no builder-resolved resident bytes.`,
        );
      if (bytes.byteLength !== length)
        throw new Error(
          `External buffer "${uri}" has ${formatCount(bytes.byteLength, "byte")}, not declared byteLength ${length}.`,
        );
      return bytes;
    },
  );
  if (props.bin !== null && props.buffers.length === 0)
    throw new Error("GLB contains a BIN chunk but declares no buffer.");
  if (
    props.bin !== null &&
    object(props.buffers[0], "buffers[0]").uri !== undefined
  )
    throw new Error(
      "GLB BIN chunk is orphaned because buffers[0] declares an external URI.",
    );
  props.bufferViews.forEach((value: unknown, index: number): void => {
    const view: Record<string, unknown> = object(
      value,
      `bufferViews[${index}]`,
    );
    const bufferIndex: number = view.buffer as number;
    const offset: number = (view.byteOffset as number | undefined) ?? 0;
    const length: number = view.byteLength as number;
    const declared: number = object(
      props.buffers[bufferIndex],
      `buffers[${bufferIndex}]`,
    ).byteLength as number;
    if (
      offset + length > declared ||
      offset + length > payloads[bufferIndex]!.byteLength
    )
      throw new Error(
        `bufferViews[${index}] range ${offset}..${offset + length} exceeds buffers[${bufferIndex}].byteLength ${declared}.`,
      );
  });
  props.images.forEach((value: unknown, index: number): void => {
    const image: Record<string, unknown> = object(value, `images[${index}]`);
    if (typeof image.uri !== "string") return;
    const bytes: Uint8Array | null = image.uri.startsWith("data:")
      ? decodeDataUri(image.uri, `images[${index}].uri`)
      : (props.resolveResource?.(image.uri) ?? null);
    if (bytes === null || bytes.byteLength === 0)
      throw new Error(
        `External image "${image.uri}" has no non-empty builder-resolved resident bytes.`,
      );
  });
  return payloads;
}

interface IValidatePayloadClosureProps {
  format: "gltf" | "glb" | "vrm";
  bin: Uint8Array | null;
  buffers: unknown[];
  bufferViews: unknown[];
  images: unknown[];
  resolveResource?: AutoMovieExternalModelResourceResolver;
}
