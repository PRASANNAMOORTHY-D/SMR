import './lang';
import { downloadExcel } from './export';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { io } from 'socket.io-client';
import './style.css';
import { api, API_URL } from './api';
import { Trade, tradePages } from './trade';

const party = ['name','phone','address','payment_details','opening_balance'];
const pages = { sellers: party, buyers: party, products: ['name','unit','category'], charges: ['name'], users: ['username','password','role'] };
const label = s => (s[0].toUpperCase() + s.slice(1)).replace('_', ' ');

function Form({ fields, button, send }) {
  const [v, set] = useState({}), [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    try { await send(v); set({}); setError(''); } catch (x) { setError(x.message); }
  };
  return <form onSubmit={submit}>
    {fields.map(f => <label key={f}>{label(f)}
      {f === 'role'
        ? <select required value={v.role || ''} onChange={e => set({ ...v, role: e.target.value })}>
            <option value="">Choose</option><option value="data_entry">Data entry</option><option value="approver">Approver</option><option value="admin">Admin</option>
          </select>
        : <input type={f === 'password' ? 'password' : f === 'opening_balance' ? 'number' : 'text'} step="0.01"
            required={['name','unit','username','password'].includes(f)}
            value={v[f] || ''} onChange={e => set({ ...v, [f]: e.target.value })} />}
    </label>)}
    <button>{button}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}

function Page({ name, user }) {
  const [rows, setRows] = useState([]), [error, setError] = useState('');
  useEffect(() => {
    const load = () => api(name).then(setRows).catch(e => setError(e.message));
    load();
    const s = io(API_URL, {
  withCredentials: true
});
    s.on('changed', t => t === name && load());
    s.on('connect', load);
    return () => s.disconnect();
  }, [name]);
  const fields = pages[name].filter(f => f !== 'opening_balance' || user.role === 'admin');
  const cols = name === 'users' ? ['username','role'] : pages[name];
  return <main>
    <h1>SMR MARKET</h1>
    <h2>{label(name)}</h2>
    {user.role !== 'approver' && <Form fields={fields} button="Save" send={v => api(name, v)} />}
    {error && <p role="alert">{error}</p>}
    <div className="scroll"><table>
      <thead><tr>{cols.map(c => <th key={c}>{label(c)}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>{cols.map(c => <td key={c}>{r[c]}</td>)}</tr>)}</tbody>
    </table></div>
    {!rows.length && <p>No records yet.</p>}
  </main>;
}

function App() {
  const [user, setUser] = useState(), [page, setPage] = useState('sellers');
  useEffect(() => { api('me').then(setUser).catch(() => {}); }, []);
  if (!user) return <main className="login"><h1>SMR MARKET</h1>
    <Form fields={['username','password']} button="Sign in" send={async v => setUser(await api('login', v))} /></main>;
  const visible = [...tradePages, ...Object.keys(pages)].filter(p => p !== 'users' || user.role === 'admin');
  return <>
    <nav>{visible.map(p => <button key={p} aria-current={p === page} onClick={() => setPage(p)}>{label(p)}</button>)}
      <button onClick={() => api('logout', {}).then(() => location.reload())}>Sign out</button></nav>
      {user.role === 'admin' && <button onClick={() => downloadExcel().catch(e => alert(e.message))}>⬇ Download Excel</button>}
    {pages[page] ? <Page key={page} name={page} user={user} /> : <Trade key={page} page={page} user={user} />}
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
