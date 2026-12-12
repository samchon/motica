import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import type { IOwnedResource } from "./IOwnedResource";

/**
 * Own resources from their first successful allocation until a synchronous
 * producer transfers its complete result. The producer registers each object
 * immediately, including objects not yet attached to its returned scene
 * graph. A refusal attempts every registered resource once by object identity
 * and reports the original construction cause before independent cleanup
 * failures.
 *
 * Only resources created by this producer belong here. Texture resolvers and
 * shared shader producers retain their own wrappers and tables. Completion of
 * a public disposal call does not certify physical GPU retirement. Nested
 * constructors register a child's resources only after that child succeeds;
 * the child owns its own refusal, preventing duplicate retirement by its
 * parent.
 */
export function constructOwnedSceneResources<Value>(
  construct: (
    own: <Resource extends IOwnedResource>(resource: Resource) => Resource,
  ) => Value,
  retain?: (value: Value) => boolean,
): Value {
  const owned: Set<IOwnedResource> = new Set<IOwnedResource>();
  function retire(): (() => void)[] {
    return [...owned].map(
      (resource: IOwnedResource): (() => void) => (): void => resource.dispose(),
    );
  }
  let value: Value;
  try {
    value = construct(
      <Resource extends IOwnedResource>(resource: Resource): Resource => {
        owned.add(resource);
        return resource;
      },
    );
  } catch (error) {
    return restoreRenderModeState(retire(), { error });
  }
  if (retain !== undefined && !retain(value)) restoreRenderModeState(retire());
  return value;
}
