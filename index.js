/**
 * dsh-balance-chip — Host half.
 *
 * The whole feature lives in the browser half (`client.js`), which reads the
 * account snapshot the built-in account plugin already maintains. Nothing is
 * exposed or consumed on the Host side, so this module only has to exist for
 * the bundle row to resolve.
 */
export function apply() {}
