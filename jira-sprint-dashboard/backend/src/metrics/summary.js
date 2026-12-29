export function isDoneStatus(status) {
  return String(status ?? '').trim().toLocaleLowerCase('en-US') === 'done';
}

function validEstimate(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
}

export function summarizeIssues(rows, optionalColumns) {
  const hasEstimates = optionalColumns.includes('Story Points');
  const hasAssignees = optionalColumns.includes('Assignee');
  const statusCounts = Object.create(null);
  const workload = new Map();
  let availableStoryPoints = 0;
  let completedStoryPoints = 0;
  let estimatedCount = 0;
  let doneCount = 0;

  for (const row of rows) {
    statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
    const estimate = validEstimate(row.story_points);
    if (estimate !== null) {
      estimatedCount += 1;
      availableStoryPoints += estimate;
      if (isDoneStatus(row.status)) {
        completedStoryPoints += estimate;
      }
    }
    if (isDoneStatus(row.status)) {
      doneCount += 1;
    }

    if (hasAssignees) {
      const assignee = row.assignee === '' ? 'Unassigned' : row.assignee;
      const group = assignee ?? 'Unavailable';
      const current = workload.get(group) ?? {
        assignee: group,
        issueCount: 0,
        availableStoryPoints: 0,
        missingEstimateCount: 0,
      };
      current.issueCount += 1;
      if (estimate === null) {
        current.missingEstimateCount += 1;
      } else {
        current.availableStoryPoints += estimate;
      }
      workload.set(group, current);
    }
  }

  const issueCount = rows.length;
  const missingEstimateCount = issueCount - estimatedCount;
  const completionAvailable =
    hasEstimates && issueCount > 0 && missingEstimateCount === 0 && availableStoryPoints > 0;

  return {
    issueCount,
    statusCounts,
    estimatedCount,
    missingEstimateCount,
    estimateCoveragePercent: issueCount > 0
      ? (estimatedCount / issueCount) * 100
      : null,
    availableStoryPoints: hasEstimates ? availableStoryPoints : null,
    completedStoryPoints: hasEstimates ? completedStoryPoints : null,
    completionPercent: completionAvailable
      ? (completedStoryPoints / availableStoryPoints) * 100
      : null,
    workload: hasAssignees
      ? [...workload.values()].sort((left, right) =>
        left.assignee.localeCompare(right.assignee),
      )
      : null,
    doneCount,
  };
}
