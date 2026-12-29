import PDFDocument from 'pdfkit';

function valueOrUnavailable(value) {
  return value === null || value === undefined || value === ''
    ? 'Unavailable'
    : String(value);
}

export function buildPdfLines(report) {
  const lines = [
    'Jira Sprint Dashboard',
    `Sprint: ${report.sprint.name}`,
    `Sprint start: ${valueOrUnavailable(report.sprint.startDate)}`,
    `Sprint end: ${valueOrUnavailable(report.sprint.endDate)}`,
    `Sprint goal: ${valueOrUnavailable(report.sprint.goal)}`,
    `Latest successful import: ${report.latestImport.importedAt.toISOString()}`,
    `Data freshness: ${report.latestImport.isFresh ? 'Fresh' : 'Stale'}`,
    '',
    'Issue counts by status',
  ];

  const statuses = Object.entries(report.summary.statusCounts);
  if (statuses.length === 0) {
    lines.push('Unavailable');
  } else {
    for (const [status, count] of statuses) {
      lines.push(`${status}: ${count}`);
    }
  }

  lines.push(
    '',
    'Story points',
    `Available story points: ${valueOrUnavailable(report.summary.availableStoryPoints)}`,
    `Completed story points: ${valueOrUnavailable(report.summary.completedStoryPoints)}`,
    `Estimate coverage: ${report.summary.estimateCoveragePercent === null
      ? 'Unavailable'
      : `${report.summary.estimateCoveragePercent.toFixed(1)}%`}`,
    `Missing estimates: ${report.summary.missingEstimateCount}`,
    `Completion: ${report.summary.completionPercent === null
      ? 'Unavailable'
      : `${report.summary.completionPercent.toFixed(1)}%`}`,
    '',
    'Supported risk counts',
  );

  for (const risk of ['blocked', 'stale', 'overdue', 'unassigned']) {
    const counts = report.riskCounts[risk];
    lines.push(`${risk}: ${counts.unavailable > 0 && counts.risk === 0
      ? 'Unavailable'
      : counts.risk}`);
  }

  lines.push(
    '',
    'Capacity comparison: Not supported',
    'Scope-change history: Not supported',
    'Aggregate snapshot only; no issue-level details are included.',
  );
  return lines;
}

export function generatePdfBuffer(report) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      margin: 48,
      compress: false,
      info: {
        Title: 'Jira Sprint Dashboard Report',
        Subject: 'Aggregate sprint snapshot',
      },
    });
    const chunks = [];
    document.on('data', (chunk) => chunks.push(chunk));
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);

    const lines = buildPdfLines(report);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (index === 0) {
        document.fontSize(20).fillColor('#183a3a').text(line);
        document.moveDown(0.7);
      } else if (
        ['Issue counts by status', 'Story points', 'Supported risk counts'].includes(line)
      ) {
        document.fontSize(13).fillColor('#208b7c').text(line);
        document.moveDown(0.35);
      } else {
        document.fontSize(10).fillColor('#263648').text(line || ' ');
        document.moveDown(line ? 0.18 : 0.35);
      }
    }
    document.end();
  });
}
