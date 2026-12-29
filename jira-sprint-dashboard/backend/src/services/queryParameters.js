const FILTER_KEYS = ['sprint', 'assignee', 'status', 'issueType', 'category'];

export function parseDashboardParameters(query) {
  const parameters = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = query[key];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== 'string') {
      return { error: `Filter ${key} must have one value.` };
    }
    parameters.set(key, value);
  }
  return { parameters };
}
