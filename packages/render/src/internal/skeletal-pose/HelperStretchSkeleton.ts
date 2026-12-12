import * as THREE from "three";

/**
 * A skeleton whose helpers scale the skin they carry, laid out for the dual
 * quaternion shader's two phases.
 *
 * Slot `j` holds the rigid `K_j` of its bone, a helper's frame without its
 * scale, as Three's skeleton does. A helper's scale rides its stretch bone,
 * the frame's child that carries scale alone (`readHelperSkinBone`); while
 * that scale departs from one, slot `N + j` holds the stretch in the
 * skeleton's world at bind, `B_j L_j B_j^-1` with `B_j` the bone's bind world
 * and `L_j` its scale, and the rigid slot's free element (row 3, column 0,
 * zero in every affine matrix) holds `N`, the distance to it. The engine
 * scales a helper's skin the same way, about the helper's rest origin along
 * its rest axes before the rigid blend: the non-rigid part Kavan et al. 2008
 * ("Geometric skinning with approximate dual quaternion blending", section
 * 4.1) separate from the blended rigid part. A slot without a stretch keeps a
 * zero there, so the shader reads every other skeleton unchanged.
 *
 * It is a class because Three's renderer reaches the bone texture only
 * through the skeleton's overridden `computeBoneTexture` and `update`.
 */
export class HelperStretchSkeleton extends THREE.Skeleton {
  /** This class's literal type flag, as three.js flags its own classes. */
  public readonly isHelperStretchSkeleton = true as const;

  /** Each slot's stretch bone, or null for a bone that never scales. */
  public readonly stretches: readonly (THREE.Object3D | null)[];

  /** Each slot's bind world `B_j`, the inverse of its bone inverse. */
  private readonly binds: readonly THREE.Matrix4[];

  /**
   * @param bones The rigid bones, one per skin joint.
   * @param stretches Each joint's stretch bone, or null.
   * @param boneInverses The inverse binds; omitted, from the bones' current
   *   worlds, as Three's skeleton computes them.
   */
  public constructor(
    bones: THREE.Bone[] = [],
    stretches: readonly (THREE.Object3D | null)[] = [],
    boneInverses?: THREE.Matrix4[],
  ) {
    super(bones, boneInverses);
    this.stretches = stretches;
    this.boneMatrices = new Float32Array(bones.length * 32);
    this.binds = this.boneInverses.map(
      (inverse: THREE.Matrix4): THREE.Matrix4 => inverse.clone().invert(),
    );
  }

  /**
   * Write slot `j`'s stretch in the skeleton's world at bind into `target`.
   *
   * @returns Whether the slot's helper scales its skin; false leaves `target`
   *   untouched.
   */
  public readStretch(j: number, target: THREE.Matrix4): boolean {
    const bone: THREE.Object3D | null | undefined = this.stretches[j];
    if (bone === null || bone === undefined) return false;
    const scale: THREE.Vector3 = bone.scale;
    if (scale.x === 1 && scale.y === 1 && scale.z === 1) return false;
    target
      .multiplyMatrices(
        this.binds[j]!,
        _scale.makeScale(scale.x, scale.y, scale.z),
      )
      .multiply(this.boneInverses[j]!);
    return true;
  }

  /** Room for the rigid slots and their stretches. */
  public override computeBoneTexture(): this {
    let size: number = Math.sqrt(this.bones.length * 8);
    size = Math.max(Math.ceil(size / 4) * 4, 4);
    const matrices: Float32Array = new Float32Array(size * size * 4);
    matrices.set(this.boneMatrices!);
    const texture: THREE.DataTexture = new THREE.DataTexture(
      matrices,
      size,
      size,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    texture.needsUpdate = true;
    this.boneMatrices = matrices;
    this.boneTexture = texture;
    return this;
  }

  /** The rigid slots, then each scaled slot's stretch and its distance. */
  public override update(): void {
    super.update();
    const matrices: Float32Array = this.boneMatrices!;
    const n: number = this.bones.length;
    for (let j: number = 0; j < n; ++j)
      if (this.readStretch(j, _stretch)) {
        _stretch.toArray(matrices, (n + j) * 16);
        matrices[j * 16 + 3] = n;
      }
  }

  public override clone(): HelperStretchSkeleton {
    return new HelperStretchSkeleton(
      this.bones,
      this.stretches,
      this.boneInverses,
    );
  }
}

const _scale: THREE.Matrix4 = new THREE.Matrix4();

const _stretch: THREE.Matrix4 = new THREE.Matrix4();
