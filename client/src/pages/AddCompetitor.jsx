import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api';

export default function AddCompetitor() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [frequency, setFrequency] = useState('weekly');
  const [extraPages, setExtraPages] = useState(['']);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const addExtraPage = () => setExtraPages([...extraPages, '']);
  const updateExtraPage = (index, value) => {
    const updated = [...extraPages];
    updated[index] = value;
    setExtraPages(updated);
  };
  const removeExtraPage = (index) => {
    setExtraPages(extraPages.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    let normalizedUrl = url.trim();
    if (!normalizedUrl.startsWith('http')) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    try {
      const competitor = await api.createCompetitor({
        name: name.trim(),
        url: normalizedUrl,
        frequency,
        extraPages: extraPages.filter((p) => p.trim()),
      });
      navigate(`/competitor/${competitor.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:px-6">
      <Link to="/" className="text-sm text-stone-500 hover:text-stone-700">
        ← Back
      </Link>

      <h1 className="mt-4 text-2xl font-bold text-stone-900">Add Competitor</h1>
      <p className="mt-1 text-sm text-stone-500">Track a new brand for site changes</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Troovy"
            required
            className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">URL</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://troovyfoods.com"
            required
            className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-amber-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">Check frequency</label>
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className="w-full rounded-lg border border-stone-200 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
          >
            <option value="weekly">Weekly</option>
            <option value="daily">Daily</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1.5">
            Extra pages to track <span className="text-stone-400 font-normal">(optional)</span>
          </label>
          <div className="space-y-2">
            {extraPages.map((page, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="url"
                  value={page}
                  onChange={(e) => updateExtraPage(i, e.target.value)}
                  placeholder="https://troovyfoods.com/blogs/troocabulary"
                  className="flex-1 rounded-lg border border-stone-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
                {extraPages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeExtraPage(i)}
                    className="rounded-lg border border-stone-200 px-3 text-stone-400 hover:text-red-600 hover:border-red-200 transition-colors"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addExtraPage}
            className="mt-2 text-sm text-amber-700 hover:text-amber-800 font-medium"
          >
            + Add extra page
          </button>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
    </div>
  );
}
