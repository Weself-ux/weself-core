/**
 * Subject-kind namespaces for weself_id hashing.
 *
 * A user id and an order id that happened to share a value must never collide
 * into the same on-chain subject. The namespace prefix guarantees they don't.
 * These strings are CANONICAL and consensus-critical: changing one silently
 * moves every subject of that kind to a different address. Never edit a value.
 *
 * @readonly
 * @enum {string}
 */
export const NAMESPACE = {
  USER: 'weself:v1:user:',
  GROUP: 'weself:v1:group:',
  ORDER: 'weself:v1:order:',
};
