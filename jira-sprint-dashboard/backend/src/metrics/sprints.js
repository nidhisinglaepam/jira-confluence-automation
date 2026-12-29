import { toDateOnly } from '../utils/dateOnly.js';

export function getSprintOptions(rows) {
  const grouped = new Map();
  for (const row of rows) {
    let sprint = grouped.get(row.sprint_name);
    if (!sprint) {
      sprint = {
        name: row.sprint_name,
        states: new Set(),
        startDate: null,
        endDate: null,
        goal: null,
        issueCount: 0,
      };
      grouped.set(row.sprint_name, sprint);
    }

    sprint.states.add(row.sprint_state);
    const startDate = toDateOnly(row.sprint_start);
    const endDate = toDateOnly(row.sprint_end);
    if (startDate && (!sprint.startDate || startDate < sprint.startDate)) {
      sprint.startDate = startDate;
    }
    if (endDate && (!sprint.endDate || endDate > sprint.endDate)) {
      sprint.endDate = endDate;
    }
    if (row.sprint_goal && !sprint.goal) {
      sprint.goal = row.sprint_goal;
    }
    sprint.issueCount += 1;
  }

  return [...grouped.values()].map((sprint) => ({
    name: sprint.name,
    state: sprint.states.size === 1 ? [...sprint.states][0] : 'Ambiguous',
    startDate: sprint.startDate,
    endDate: sprint.endDate,
    goal: sprint.goal,
    issueCount: sprint.issueCount,
  }));
}

export function selectCurrentSprint(sprints) {
  const active = sprints.filter((sprint) => sprint.state === 'Active');
  const mixed = sprints.some((sprint) => sprint.state === 'Ambiguous');
  if (mixed || active.length > 1) {
    return { state: 'ambiguous', name: null, activeCount: active.length };
  }
  if (active.length === 0) {
    return { state: 'unavailable', name: null, activeCount: 0 };
  }
  return { state: 'available', name: active[0].name, activeCount: 1 };
}

export function selectCompletedSprints(sprints) {
  return sprints
    .filter((sprint) => sprint.state === 'Closed' && sprint.endDate)
    .sort((left, right) => right.endDate.localeCompare(left.endDate))
    .slice(0, 3);
}
