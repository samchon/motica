import type { IAutoMovieRenderTextureSource } from "./IAutoMovieRenderTextureSource";

/**
 * One host-owned framebuffer's attachment storage and native factory bound.
 * Target objects allocate independently of decoded Source sharing. Requested
 * samples conservatively bound hardware-clamped multisampling; resolved color
 * mips and single-sample depth remain separate from multisample attachments.
 */
export interface IAutoMovieRenderTextureTarget {
  /** Stable host target owner, unique among retained targets in one context. */
  owner: string;

  /** Live shot owner whose transmission pass uses this target, when applicable. */
  transmissionScope?: string;

  /** Shadow attachment's stable scope, light and native map/filtering role. */
  shadow?: IAutoMovieRenderTextureTarget.IShadowAddress;

  /** Color and depth face population: one for a 2D target, six for a cube. */
  faces: 1 | 6;

  /**
   * Physical target width in pixels, observed or conservatively factory-bound,
   * before face and multisample expansion.
   */
  width: number;

  /** Actual framebuffer height in pixels. */
  height: number;

  /**
   * Upload representation of each resolved color attachment; unknown stays
   * absent.
   */
  formats: readonly IAutoMovieRenderTextureSource["format"][];

  /** Whether resolved color attachments retain their full integer mip chain. */
  mipmapped: boolean;

  /**
   * Requested multisample count; zero means no separate multisample
   * attachments.
   */
  samples: number;

  /** Depth/stencil bytes per base pixel; zero means absent, null means unknown. */
  depthBytesPerTexel: number | null;

  /**
   * Whether resolved depth is a Texture allocation rather than a renderbuffer;
   * color and depth textures both contribute to the renderer's allocation
   * count.
   */
  depthTexture: boolean;
}

/** Shadow address of a render texture target. */
export namespace IAutoMovieRenderTextureTarget {
  /** The live scope, light and role a shadow render target serves. */
  export interface IShadowAddress {
    /** Live resident owner whose shadow allocation this target satisfies. */
    scope: string;
    /** Light id within that scope, not a globally unique renderer object id. */
    light: string;
    /** Primary shadow map or retained VSM filtering target. */
    role: "map" | "blur";
  }
}
