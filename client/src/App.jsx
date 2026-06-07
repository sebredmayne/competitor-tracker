import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import ChangeDetail from './pages/ChangeDetail';
import AddCompetitor from './pages/AddCompetitor';

export default function App() {
  return (
    <div className="min-h-screen">
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/competitor/:id" element={<ChangeDetail />} />
        <Route path="/add" element={<AddCompetitor />} />
      </Routes>
    </div>
  );
}
