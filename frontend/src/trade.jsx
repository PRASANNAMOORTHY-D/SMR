// Bills and payments are kept in this browser until the backend APIs for them exist.
import React, { useEffect, useState } from 'react';
import { api } from './api';

const KEY = 'mandi-v1';
const read = () => JSON.parse(localStorage.getItem(KEY)) || { bills: [], pays: [] };
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const rs = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 });
const sum = (a, f) => r2(a.reduce((t, x) => t + f(x), 0));
const live = b => b.status !== 'Rejected';
const done = b => b.status === 'Approved';
const remaining = (d, lot) => r2(lot.qty - sum(d.bills.filter(b => b.lot === lot.id && live(b)), b => b.qty));
const balance = (d, type, p) => r2(Number(p.opening_balance)
  + sum(d.bills.filter(b => b.type === type && b.party === p.id && done(b)), b => b.due)
  - sum(d.pays.filter(x => x.type === type && x.party === p.id), x => x.amount));
const num = (v, name, min = 0) => {
  const n = Number(v || 0);
  if (!Number.isFinite(n) || n < min) throw new Error(`Check ${name}`);
  return n;
};
const need = (x, msg) => { if (!x) throw new Error(msg); return x; };
export const tradePages = ['farmer_bills', 'buyer_bills', 'payments', 'approvals', 'summary'];

function Entry({ fields, onSave, preview }) {
  const [v, set] = useState({}), [error, setError] = useState('');
  return <form onSubmit={e => {
    e.preventDefault();
    try { onSave(v); set({}); setError(''); } catch (x) { setError(x.message); }
  }}>
    {fields.map(([k, text, opts]) => <label key={k}>{text}
      {opts ? <select required value={v[k] || ''} onChange={e => set({ ...v, [k]: e.target.value })}>
        <option value="">Choose</option>{opts.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
        : <input type="number" min="0" step="0.01" value={v[k] || ''} onChange={e => set({ ...v, [k]: e.target.value })} />}
    </label>)}
    <button>Save</button>
    {preview && <output>{preview(v)}</output>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

const Table = ({ head, rows }) => <div className="scroll"><table>
  <thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
  <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
</table></div>;

function Bill({ b }) {
  const lines = [['Quantity', `${b.qty} ${b.unit}`], ['Rate', rs(b.rate)], ['Product amount', rs(b.gross)],
    ...(b.type === 'sellers'
      ? [['Commission', rs(b.commission)], ['Vehicle and manpower and other', rs(b.charges)], ['Net payable', rs(b.due)]]
      : [['Charges', rs(b.charges)], ['Previous balance', rs(b.previous)], ['Total payable', rs(r2(b.due + b.previous))]])];
  return <details><summary>{b.no}, {b.name}, {b.product}, {rs(b.due)} ({b.status})</summary>
    <div className="bill"><h2>{b.kind} bill {b.no}</h2><p>{b.name}, {b.date}</p><p>{b.product}</p>
      <Table head={['Item', 'Amount']} rows={lines} />
      {b.reason && <p>Rejected: {b.reason}</p>}
      <button onClick={e => {
        const w = window.open('', '_blank');
        if (!w) return alert('Allow pop-ups for this site, then try again');
        const copy = e.target.closest('.bill').cloneNode(true);
        copy.querySelector('button').remove();
        w.document.title = b.no;
        w.document.body.innerHTML = '<style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:8px;text-align:left}</style><h1>SMR MARKET</h1>'
          + (done(b) ? '' : '<h3>NOT APPROVED</h3>');
        w.document.body.appendChild(w.document.importNode(copy, true));
        w.focus();
        w.print();
      }}>Print or save PDF</button>
    </div></details>;
}

export function Trade({ page, user }) {
  const [d, setD] = useState(read), [m, setM] = useState({ sellers: [], buyers: [], products: [] }), [error, setError] = useState('');
  useEffect(() => {
    Promise.all(['sellers', 'buyers', 'products'].map(n => api(n)))
      .then(([sellers, buyers, products]) => setM({ sellers, buyers, products })).catch(e => setError(e.message));
    const sync = () => setD(read());
    addEventListener('storage', sync);
    return () => removeEventListener('storage', sync);
  }, []);
  // Always change the latest saved copy, so another tab's work is not overwritten.
  const change = fn => { const next = read(); fn(next); localStorage.setItem(KEY, JSON.stringify(next)); setD(next); };
  const options = list => list.map(x => [x.id, x.name]);
  const find = (list, id) => need(list.find(x => String(x.id) === String(id)), 'Choose from the list');
  const lots = d.bills.filter(b => b.type === 'sellers' && live(b));
  const writer = user.role !== 'approver';
  const base = (data, prefix) => ({ id: crypto.randomUUID(), no: `${prefix}-${String(data.bills.length + 1).padStart(4, '0')}`,
    date: new Date().toLocaleDateString('en-IN'), status: 'Pending approval 1', by: user.username, approvers: [] });

  const saveFarmer = v => change(data => {
    const s = find(m.sellers, v.party), p = find(m.products, v.product);
    const qty = num(v.qty, 'quantity', 0.01), rate = num(v.rate, 'rate', 0.01), pct = num(v.pct === undefined ? 10 : v.pct, 'commission');
    const gross = r2(qty * rate), commission = r2(gross * pct / 100);
    const charges = r2(num(v.vehicle, 'vehicle') + num(v.manpower, 'manpower') + num(v.other, 'other'));
    const due = r2(gross - commission - charges);
    need(due >= 0, 'Deductions are more than the product amount');
    data.bills.push({ ...base(data, 'F'), type: 'sellers', kind: 'Farmer', party: s.id, name: s.name, product: p.name, unit: p.unit, qty, rate, gross, commission, charges, due });
  });

  const saveBuyer = v => change(data => {
    const lot = need(data.bills.find(b => b.id === v.lot && live(b)), 'Choose stock'), buyer = find(m.buyers, v.party);
    const qty = num(v.qty, 'quantity', 0.01), left = remaining(data, lot);
    need(qty <= left, `Only ${left} ${lot.unit} is available`);
    const rate = v.kind === 'SMR' ? num(v.rate, 'selling rate', 0.01) : lot.rate;
    const gross = r2(qty * rate), charges = r2(['bag', 'vehicle', 'manpower', 'loading', 'other'].reduce((t, k) => t + num(v[k], k), 0));
    data.bills.push({ ...base(data, 'B'), type: 'buyers', kind: v.kind, lot: lot.id, party: buyer.id, name: buyer.name, product: lot.product, unit: lot.unit,
      qty, rate, cost: r2(qty * lot.rate), gross, charges, due: r2(gross + charges), previous: balance(data, 'buyers', buyer) });
  });

  const savePay = v => change(data => {
    const [type, id] = need(v.who, 'Choose a name').split(':');
    data.pays.push({ type, party: find(m[type], id).id, name: find(m[type], id).name, amount: num(v.amount, 'amount', 0.01), mode: v.mode, by: user.username, date: new Date().toLocaleDateString('en-IN') });
  });

  const decide = (id, ok) => {
    const reason = ok ? '' : prompt('Reason for rejection');
    if (!ok && !reason?.trim()) return;
    try {
      change(data => {
        const b = need(data.bills.find(x => x.id === id && x.status.startsWith('Pending')), 'This bill was already decided');
        if (!ok) {
          need(!data.bills.some(x => x.lot === b.id && live(x)), 'Reject its buyer bills first');
          Object.assign(b, { status: 'Rejected', reason, rejectedBy: user.username });
          return;
        }
        need(!b.approvers.includes(user.username), 'A different person must give the second approval');
        b.approvers.push(user.username);
        b.status = b.approvers.length < 2 ? 'Pending approval 2' : 'Approved';
      });
      setError('');
    } catch (e) { setError(e.message); }
  };

  const money = ['vehicle', 'manpower', 'other'].map(k => [k, k[0].toUpperCase() + k.slice(1) + ' (₹)']);
  const bills = type => [...d.bills].reverse().filter(b => b.type === type).map(b => <Bill key={b.id} b={b} />);
  const approved = d.bills.filter(done), sales = k => sum(approved.filter(b => b.kind === k), b => b.gross);
  const pending = d.bills.filter(b => b.status.startsWith('Pending'));

  return <main>
    <h1>{page[0].toUpperCase() + page.slice(1).replace('_', ' ')}</h1>
    {error && <p role="alert">{error}</p>}
    {page === 'farmer_bills' && <>
      {writer && <Entry onSave={saveFarmer} fields={[['party', 'Farmer', options(m.sellers)], ['product', 'Product', options(m.products)],
        ['qty', 'Quantity'], ['rate', 'Rate (₹)'], ['pct', 'Commission % (blank is 10)'], ...money]} />}
      {bills('sellers')}</>}
    {page === 'buyer_bills' && <>
      {writer && <Entry onSave={saveBuyer} fields={[['kind', 'Bill type', [['Normal', 'Normal'], ['SMR', 'SMR']]],
        ['lot', 'Stock', lots.filter(l => remaining(d, l) > 0).map(l => [l.id, `${l.no} ${l.product}, ${remaining(d, l)} ${l.unit} left`])],
        ['party', 'Buyer', options(m.buyers)], ['qty', 'Quantity'], ['rate', 'Selling rate (SMR only)'], ['bag', 'Bags (₹)'], ['loading', 'Loading (₹)'], ...money]} />}
      {bills('buyers')}</>}
    {page === 'payments' && <>
      {writer && <Entry onSave={savePay} fields={[['who', 'Name', ['buyers', 'sellers'].flatMap(t => m[t].map(p => [`${t}:${p.id}`, `${p.name} (${t === 'buyers' ? 'buyer' : 'farmer'})`]))],
        ['amount', 'Amount (₹)'], ['mode', 'Mode', ['Cash', 'UPI', 'Bank transfer'].map(x => [x, x])]]} />}
      <Table head={['Date', 'Name', 'Amount', 'Mode']} rows={d.pays.map(p => [p.date, p.name, rs(p.amount), p.mode])} /></>}
    {page === 'approvals' && (pending.length ? pending.map(b => <section key={b.id}><Bill b={b} />
      {user.role !== 'data_entry' && <p><button onClick={() => decide(b.id, true)}>Approve</button> <button onClick={() => decide(b.id, false)}>Reject</button></p>}
    </section>) : <p>Nothing is waiting for approval.</p>)}
    {page === 'summary' && <>
      <p>All dates. Money totals count approved bills only.</p>
      <Table head={['Measure', 'Value']} rows={[
        ['Farmer purchases', rs(sum(approved.filter(b => b.type === 'sellers'), b => b.gross))],
        ['Normal sales', rs(sales('Normal'))], ['SMR sales', rs(sales('SMR'))],
        ['SMR gross margin', rs(sum(approved.filter(b => b.kind === 'SMR'), b => r2(b.gross - b.cost)))],
        ['Commission', rs(sum(approved, b => b.commission || 0))],
        ['Collected from buyers', rs(sum(d.pays.filter(p => p.type === 'buyers'), p => p.amount))]]} />
      <h2>Stock</h2><Table head={['Lot', 'Product', 'Received', 'Remaining']} rows={lots.map(l => [l.no, l.product, l.qty, remaining(d, l)])} />
      <h2>Balances</h2><Table head={['Name', 'Type', 'Balance']} rows={['buyers', 'sellers'].flatMap(t => m[t].map(p => [p.name, t === 'buyers' ? 'Buyer owes' : 'Payable to farmer', rs(balance(d, t, p))]))} /></>}
  </main>;
}