import { useState } from 'react';
import useAuth from '../hooks/useAuth.js';
import useFetch from '../hooks/useFetch.js';
import { getErrorMessage, getUsers, setUserActive } from '../services/api.js';
import { capitalize } from '../utils/format.js';
import Pagination from '../components/Pagination.jsx';
import Loader from '../components/Loader.jsx';
import Alert from '../components/Alert.jsx';

// Admin page: list users, search, filter and activate or deactivate accounts
export default function AdminUsers() {
  const { user: me } = useAuth();
  const [filters, setFilters] = useState({ search: '', role: '', isActive: '' });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const { data, loading, error, reload } = useFetch(() => getUsers({ ...applied, page, limit: 8 }), [JSON.stringify(applied), page]);

  const apply = (e) => {
    e.preventDefault();
    setApplied(filters);
    setPage(1);
  };

  const toggle = async (u) => {
    setBusyId(u._id);
    try {
      const res = await setUserActive(u._id, !u.isActive);
      setMessage({ type: 'success', text: `${res.message}: ${u.name}` });
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>Users</h1>
      </div>
      {message && <Alert type={message.type} onClose={() => setMessage(null)}>{message.text}</Alert>}

      <form className="filters" onSubmit={apply}>
        <div className="field grow">
          <label htmlFor="u-search">Search name or email</label>
          <input id="u-search" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="u-role">Role</label>
          <select id="u-role" value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}>
            <option value="">All roles</option>
            <option value="customer">Customer</option>
            <option value="provider">Provider</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="u-status">Status</label>
          <select id="u-status" value={filters.isActive} onChange={(e) => setFilters({ ...filters, isActive: e.target.value })}>
            <option value="">All</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary">Apply</button>
      </form>

      {loading && <Loader label="Loading users…" />}
      {error && <Alert type="error" onRetry={reload}>{error}</Alert>}

      {data && data.data.length === 0 && <div className="empty"><h3>No users match these filters</h3></div>}

      {data && data.data.length > 0 && (
        <div className={`table-wrap ${loading ? 'is-loading' : ''}`}>
          <table className="table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>City</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {data.data.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{capitalize(u.role)}</td>
                  <td>{u.city || '–'}</td>
                  <td><span className={`badge ${u.isActive ? 'badge-completed' : 'badge-rejected'}`}>{u.isActive ? 'Active' : 'Deactivated'}</span></td>
                  <td className="cell-right">
                    {u._id === me._id ? (
                      <span className="muted">You</span>
                    ) : (
                      <button type="button" className={`btn btn-small ${u.isActive ? 'btn-danger' : ''}`} disabled={busyId === u._id} onClick={() => toggle(u)}>
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
    </>
  );
}
