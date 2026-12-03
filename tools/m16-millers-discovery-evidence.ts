/** Primary discovery routes and their wanting subset are emitted for the same
 * conception (ResearchLifecycle.tryConceive). Never count the subset twice.
 * This is diagnostic accounting, not an eligibility or gameplay policy.
 */
const ROUTE_PREFIX = 'spark_';
const WANTING_PREFIX = 'spark_wanting_';

export function discoveryRouteEvidence(tel: Readonly<Record<string, number>>) {
  const keys = Object.keys(tel);
  const routeKeys = keys.filter(key => key.startsWith(ROUTE_PREFIX) && !key.startsWith(WANTING_PREFIX));
  const wantingKeys = keys.filter(key => key.startsWith(WANTING_PREFIX));
  const conceived = keys.filter(key => key.startsWith('conceived_'))
    .reduce((n, key) => n + tel[key]!, 0);
  const named = routeKeys.reduce((n, key) => n + tel[key]!, 0);
  const wanting = wantingKeys.reduce((n, key) => n + tel[key]!, 0);
  // A subset entry without a matching primary event, or more subset events
  // than primary events, is inconsistent too. Do not silently drop it.
  const invalidWantingKeys = wantingKeys.filter(key =>
    tel[key]! > (tel[ROUTE_PREFIX + key.slice(WANTING_PREFIX.length)] ?? 0));
  const hasEvidence = conceived > 0 || routeKeys.length > 0 || wantingKeys.length > 0;
  return { routeKeys, conceived, named, wanting, invalidWantingKeys, hasEvidence,
    consistent: conceived === named && invalidWantingKeys.length === 0 };
}
