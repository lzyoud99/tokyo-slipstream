/* What one contact between the player and a traffic car does (v110.73 rules; v110.80 moved them here from the police
 * module, which is gone). Collision impulses are in N s, measured with the Civic against a stopped traffic car. `light`
 * is about 17 km/h into its back: anything below it does no lasting damage, however often it happens. */
export const CONTACT = { light: 4000 };
export const trafficDamage = hit => hit.j >= CONTACT.light ? hit.j / 40000 : 0;
