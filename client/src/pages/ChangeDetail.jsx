import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api';
import { formatDate, formatPageUrl } from '../utils';

function DiffBlock({ added, removed }) {
  const addedLines = added ? added.split('\n').filter(Boolean) : [];
  const removedLines = removed ? removed.split('\n').filter(Boolean) : [];

  if (addedLines.length === 0 && removedLines.length === 0) {
    return <p className="text-sm text-stone-400 italic">No diff details available</p>;
  }

  return (
    <div className="space-y-1 font-mono text-sm">
      {removedLines.map((line, i) => (
        <div key={`r-${i}`} className="rounded bg-red-50 px-3 py-1.5 text-red-800 border-l-2 border-red-400">
          <span className="text-red-500 mr-2">−</span>
          {line}
        </div>
      ))}
      {addedLines.map((line, i) => (
        <div key={`a-${i}`} className="rounded bg-emerald-50 px-3 py-1.5 text-emerald-800 border-l-2 border-emerald-400">
          <span className="text-emerald-500 mr-2">+</span>
          {line}
        </div>
      ))}
    </div>
  );
}

function ChangeCard({ change, onSaveNote }) {
  const [note, setNote] = useState(change.note || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveNote(change.id, note);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-stone-400">Page</p>
          <a
            href={change.pageUrl.startsWith('http') ? change.pageUrl : `https://${change.pageUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 text-sm font-medium text-amber-800 hover:underline break-all"
          >
            {formatPageUrl(change.pageUrl)}
          </a>
        </div>
        <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-600">
          {change.summary}
        </span>
      </div>

      <DiffBlock added={change.added} removed={change.removed} />

      <div className="mt-4 flex gap-2">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add note about this change…"
          className="flex-1 rounded-lg border border-stone-200 px-3 py-2 text-sm placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
        />
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-900 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving…' : saved ? 'Saved!' : 'Save Note'}
        </button>
      </div>
    </div>
  );
}

export default function ChangeDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [competitor, setCompetitor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);

  const loadChanges = async () => {
    try {
      const [result, comp] = await Promise.all([
        api.getChanges(id),
        api.getCompetitor(id),
      ]);
      setData(result);
      setCompetitor(comp);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChanges();
  }, [id]);

  const handleCheck = async () => {
    setChecking(true);
    try {
      await api.checkCompetitor(id);
      await loadChanges();
    } catch (err) {
      alert(err.message);
    } finally {
      setChecking(false);
    }
  };

  const handleSaveNote = async (changeId, note) => {
    await api.saveNote(changeId, note);
    setData((prev) => ({
      ...prev,
      changes: prev.changes.map((c) => (c.id === changeId ? { ...c, note } : c)),
    }));
  };

  const handleFrequencyChange = async (frequency) => {
    const updated = await api.updateCompetitor(id, { frequency });
    setCompetitor(updated);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-700 border-t-transparent" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-red-600">{error || 'Not found'}</p>
        <Link to="/" className="mt-4 inline-block text-amber-700 hover:underline">← Back to dashboard</Link>
      </div>
    );
  }

  const { competitor: compInfo, changes } = data;
  const groupedByDate = {};
  for (const change of changes) {
    const dateKey = change.detectedAt.split('T')[0];
    if (!groupedByDate[dateKey]) groupedByDate[dateKey] = [];
    groupedByDate[dateKey].push(change);
  }
  const dateKeys = Object.keys(groupedByDate).sort((a, b) => b.localeCompare(a));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <Link to="/" className="text-sm text-stone-500 hover:text-stone-700 transition-colors">
          ← Back
        </Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">{compInfo.name}</h1>
            <a
              href={compInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-amber-700 hover:underline"
            >
              {compInfo.url}
            </a>
            {competitor && (
              <div className="mt-2 flex items-center gap-2">
                <label className="text-xs text-stone-500">Check frequency:</label>
                <select
                  value={competitor.frequency}
                  onChange={(e) => handleFrequencyChange(e.target.value)}
                  className="rounded border border-stone-200 px-2 py-1 text-xs bg-white"
                >
                  <option value="weekly">Weekly</option>
                  <option value="daily">Daily</option>
                </select>
              </div>
            )}
          </div>
          <button
            onClick={handleCheck}
            disabled={checking}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 transition-colors"
          >
            {checking ? 'Checking…' : 'Check now'}
          </button>
        </div>
      </div>

      {changes.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-12 text-center">
          <p className="text-stone-500">No changes detected yet.</p>
          <p className="mt-2 text-sm text-stone-400">
            Run a check to capture the first snapshot, then compare on the next check.
          </p>
          <button
            onClick={handleCheck}
            disabled={checking}
            className="mt-4 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50"
          >
            {checking ? 'Checking…' : 'Run first check'}
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {dateKeys.map((dateKey) => (
            <section key={dateKey}>
              <h2 className="mb-4 text-lg font-semibold text-stone-800">
                Changes detected — {formatDate(dateKey)}
              </h2>
              <div className="space-y-4">
                {groupedByDate[dateKey].map((change) => (
                  <ChangeCard key={change.id} change={change} onSaveNote={handleSaveNote} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
