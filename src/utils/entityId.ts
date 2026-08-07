export type EntityReference = string | { _id?: string; id?: string } | null | undefined;

export function getEntityId(reference: EntityReference): string {
  if (typeof reference === 'string') return reference;
  return reference?._id || reference?.id || '';
}
