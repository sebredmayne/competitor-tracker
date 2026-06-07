import * as Diff from 'diff';

const DATE_PATTERNS = [
  /\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g,
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}\b/gi,
  /\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/gi,
  /\b\d{4}-\d{2}-\d{2}\b/g,
  /\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|am|pm)?\b/g,
];

const NOISE_PATTERNS = [
  /accept\s+cookies?/gi,
  /cookie\s+policy/gi,
  /privacy\s+policy/gi,
  /subscribe\s+to\s+our\s+newsletter/gi,
];

function normalizeLine(line) {
  let normalized = line.trim().replace(/\s+/g, ' ');
  for (const pattern of DATE_PATTERNS) {
    normalized = normalized.replace(pattern, '[DATE]');
  }
  for (const pattern of NOISE_PATTERNS) {
    normalized = normalized.replace(pattern, '');
  }
  normalized = normalized.replace(/[^\w\s]/g, '').toLowerCase().trim();
  return normalized;
}

function parseLines(content) {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function buildNormalized(lines) {
  const normalized = [];
  const originals = [];
  for (const line of lines) {
    const norm = normalizeLine(line);
    if (norm.length > 2) {
      normalized.push(norm);
      originals.push(line);
    }
  }
  return { normalized, originals };
}

export function computeDiff(oldContent, newContent) {
  const oldParsed = buildNormalized(parseLines(oldContent));
  const newParsed = buildNormalized(parseLines(newContent));

  const changes = Diff.diffArrays(oldParsed.normalized, newParsed.normalized);
  const added = [];
  const removed = [];

  let oldIdx = 0;
  let newIdx = 0;

  for (const part of changes) {
    if (part.removed) {
      for (let i = 0; i < part.value.length; i++) {
        if (oldParsed.originals[oldIdx + i]) {
          removed.push(oldParsed.originals[oldIdx + i]);
        }
      }
      oldIdx += part.count || part.value.length;
    } else if (part.added) {
      for (let i = 0; i < part.value.length; i++) {
        if (newParsed.originals[newIdx + i]) {
          added.push(newParsed.originals[newIdx + i]);
        }
      }
      newIdx += part.count || part.value.length;
    } else {
      oldIdx += part.count || part.value.length;
      newIdx += part.count || part.value.length;
    }
  }

  const uniqueAdded = [...new Set(added)];
  const uniqueRemoved = [...new Set(removed.filter((r) => !uniqueAdded.includes(r)))];

  const wordCount = [...uniqueAdded, ...uniqueRemoved].join(' ').split(/\s+/).filter(Boolean).length;
  const hasSignificantChange = wordCount >= 10 && (uniqueAdded.length > 0 || uniqueRemoved.length > 0);

  return {
    added: uniqueAdded.join('\n'),
    removed: uniqueRemoved.join('\n'),
    addedLines: uniqueAdded,
    removedLines: uniqueRemoved,
    wordCount,
    hasSignificantChange,
  };
}

export function summarizeChange(added, removed) {
  const addedCount = added ? added.split('\n').filter(Boolean).length : 0;
  const removedCount = removed ? removed.split('\n').filter(Boolean).length : 0;

  if (addedCount > 0 && removedCount === 0) {
    return addedCount > 5 ? 'New content added' : `${addedCount} section${addedCount > 1 ? 's' : ''} added`;
  }
  if (removedCount > 0 && addedCount === 0) {
    return `${removedCount} section${removedCount > 1 ? 's' : ''} removed`;
  }
  if (addedCount > 0 && removedCount > 0) {
    return `${Math.max(addedCount, removedCount)} sections updated`;
  }
  return 'Changes detected';
}
