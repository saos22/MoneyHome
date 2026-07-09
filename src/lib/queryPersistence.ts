export const MONEY_HOME_QUERY_STORAGE_KEY = 'money-home:query-params';

export function getPersistedQueryParams() {
  if (typeof window === 'undefined') return null;

  try {
    const savedQuery = window.localStorage.getItem(MONEY_HOME_QUERY_STORAGE_KEY);
    return savedQuery ? new URLSearchParams(savedQuery) : null;
  } catch {
    return null;
  }
}

export function persistQueryParams(params: URLSearchParams) {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(MONEY_HOME_QUERY_STORAGE_KEY, params.toString());
  } catch {
    // Storage may be unavailable in private browsing or restricted contexts.
  }
}

export function mergeMissingPersistedParams(currentParams: URLSearchParams, savedParams: URLSearchParams, keys: readonly string[]) {
  const mergedParams = new URLSearchParams(Array.from(currentParams.entries()));
  let hasChanged = false;

  keys.forEach((key) => {
    if (!mergedParams.has(key) && savedParams.has(key)) {
      const savedValue = savedParams.get(key);
      if (savedValue !== null) {
        mergedParams.set(key, savedValue);
        hasChanged = true;
      }
    }
  });

  return hasChanged ? mergedParams : null;
}
