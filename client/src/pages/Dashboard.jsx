import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Layout from '../components/Layout';
import CompetitorTable from '../components/CompetitorTable';

export default function Dashboard() {
  const [competitors, setCompetitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingIds, setCheckingIds] = useState(new Set());
  const [checkingAll, setCheckingAll] = useState(false);
  const [error, setError] = useState(null);

  const loadCompetitors = useCallback(async () => {
    try {
      const data = await api.getCompetitors();
      setCompetitors(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompetitors();
  }, [loadCompetitors]);

  const handleCheck = async (id) => {
    setCheckingIds((prev) => new Set(prev).add(id));
    try {
      await api.checkCompetitor(id);
      await loadCompetitors();
    } catch (err) {
      alert(err.message);
    } finally {
      setCheckingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleCheckAll = async () => {
    setCheckingAll(true);
    const allIds = new Set(competitors.map((c) => c.id));
    setCheckingIds(allIds);
    try {
      await api.checkAll();
      await loadCompetitors();
    } catch (err) {
      alert(err.message);
    } finally {
      setCheckingAll(false);
      setCheckingIds(new Set());
    }
  };

  const actions = (
    <>
      <button
        onClick={handleCheckAll}
        disabled={checkingAll || competitors.length === 0}
        className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {checkingAll ? 'Checking all…' : 'Check All'}
      </button>
      <Link
        to="/add"
        className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-amber-800 transition-colors"
      >
        + Add Competitor
      </Link>
    </>
  );

  return (
    <Layout actions={actions}>
      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-700 border-t-transparent" />
        </div>
      ) : (
        <CompetitorTable
          competitors={competitors}
          onCheck={handleCheck}
          checkingIds={checkingIds}
        />
      )}

      <p className="mt-6 text-center text-xs text-stone-400">
        Auto-checks run every Sunday at 9am · Daily sites checked at 9am
      </p>
    </Layout>
  );
}
