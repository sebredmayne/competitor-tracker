import { Link } from 'react-router-dom';
import { timeAgo } from '../utils';

function StatusBadge({ hasChanges }) {
  if (hasChanges) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        Changes!
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      No changes
    </span>
  );
}

export default function CompetitorTable({ competitors, onCheck, checkingIds }) {
  if (competitors.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-12 text-center">
        <p className="text-stone-500">No competitors tracked yet.</p>
        <Link to="/add" className="mt-3 inline-block text-sm font-medium text-amber-700 hover:text-amber-800">
          Add your first competitor →
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-stone-100 bg-stone-50/80">
            <th className="px-5 py-3.5 font-semibold text-stone-600">Brand</th>
            <th className="px-5 py-3.5 font-semibold text-stone-600">Last Checked</th>
            <th className="px-5 py-3.5 font-semibold text-stone-600">Status</th>
            <th className="px-5 py-3.5 font-semibold text-stone-600">Changes</th>
            <th className="px-5 py-3.5 font-semibold text-stone-600 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {competitors.map((c) => {
            const isChecking = checkingIds.has(c.id);
            return (
              <tr key={c.id} className="hover:bg-stone-50/50 transition-colors">
                <td className="px-5 py-4">
                  <div>
                    <Link
                      to={`/competitor/${c.id}`}
                      className="font-medium text-stone-900 hover:text-amber-800"
                    >
                      {c.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-stone-400 truncate max-w-[200px]">{c.url}</p>
                  </div>
                </td>
                <td className="px-5 py-4 text-stone-600">{timeAgo(c.lastChecked)}</td>
                <td className="px-5 py-4">
                  <StatusBadge hasChanges={c.hasChanges} />
                </td>
                <td className="px-5 py-4 text-stone-600">
                  {c.hasChanges ? (
                    <span className="text-red-700 font-medium">{c.changeSummary || 'Changes detected'}</span>
                  ) : (
                    <span className="text-stone-400">—</span>
                  )}
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onCheck(c.id)}
                      disabled={isChecking}
                      className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isChecking ? 'Checking…' : 'Check now'}
                    </button>
                    {c.hasChanges && (
                      <Link
                        to={`/competitor/${c.id}`}
                        className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 transition-colors"
                      >
                        View
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
