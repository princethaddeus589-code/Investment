import { useEffect, useState } from 'react';

// Put your full number here: country code first, no "+", spaces or leading 0.
const WHATSAPP = '';

const PAGES = ['Overview', 'Add', 'History', 'Goal', 'Support'];
const TYPES = { in: 'Money saved', out: 'Money taken out', earned: 'Interest received' };
const money = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

function load() {
  try { return JSON.parse(localStorage.getItem('savetrail')) || { entries: [], goal: 0 }; }
  catch { return { entries: [], goal: 0 }; }
}

export default function App() {
  const [data, setData] = useState(load);
  const [page, setPage] = useState('Overview');
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try { localStorage.setItem('savetrail', JSON.stringify(data)); }
    catch { setError('Your browser is blocking storage, so changes will not be kept.'); }
  }, [data]);

  const sum = t => data.entries.filter(e => e.type === t).reduce((s, e) => s + e.cents, 0) / 100;
  const balance = (Math.round(sum('in') * 100) + Math.round(sum('earned') * 100) - Math.round(sum('out') * 100)) / 100;
  const progress = data.goal ? Math.min(100, Math.max(0, balance / data.goal * 100)) : 0;
  const go = p => { setPage(p); setMenu(false); setError(''); };

  function addEntry(ev) {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const cents = Math.round(Number(f.get('amount')) * 100);
    const type = f.get('type');
    if (!(cents > 0)) return setError('Enter an amount above zero.');
    if (type === 'out' && cents > Math.round(balance * 100)) return setError('That is more than your recorded balance.');
    const entry = { id: Date.now(), type, cents, note: f.get('note'), date: new Date().toLocaleDateString() };
    setData({ ...data, entries: [entry, ...data.entries] });
    go('History');
  }

  function saveGoal(ev) {
    ev.preventDefault();
    setData({ ...data, goal: Math.max(0, Number(new FormData(ev.target).get('goal'))) });
    go('Overview');
  }

  const list = items => items.length === 0
    ? <p className="muted">No records yet. Use Add to enter your first amount.</p>
    : <ul>{items.map(e => (
        <li key={e.id}>
          <div><b>{TYPES[e.type]}</b><small>{e.date} {e.note}</small></div>
          <span className={e.type}>{e.type === 'out' ? '−' : '+'}{money(e.cents / 100)}</span>
          {page === 'History' && <button className="link" onClick={() =>
            setData({ ...data, entries: data.entries.filter(x => x.id !== e.id) })}>Delete</button>}
        </li>))}
      </ul>;

  return (
    <div className="app">
      <header>
        <button className="burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button>
        <strong>SaveTrail</strong>
      </header>
      <nav className={menu ? 'side open' : 'side'}>
        {PAGES.map(p => <button key={p} className={page === p ? 'on' : ''} onClick={() => go(p)}>{p}</button>)}
      </nav>
      <main>
        <h1>{page}</h1>
        {error && <p role="alert" className="error">{error}</p>}

        {page === 'Overview' && <>
          <section className="balance">
            <span>Your recorded balance</span>
            <strong>{money(balance)}</strong>
            <div className="bar"><i style={{ width: progress + '%' }} /></div>
            <span>{data.goal ? `${Math.round(progress)}% of ${money(data.goal)}` : 'No goal set yet'}</span>
          </section>
          <div className="stats">
            <p>Saved<b>{money(sum('in'))}</b></p>
            <p>Interest<b>{money(sum('earned'))}</b></p>
            <p>Taken out<b>{money(sum('out'))}</b></p>
          </div>
          <h2>Recent records</h2>
          {list(data.entries.slice(0, 4))}
        </>}

        {page === 'Add' && <form onSubmit={addEntry}>
          <label>Type<select name="type">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Amount (USD)<input name="amount" type="number" step="0.01" min="0.01" required /></label>
          <label>Note<input name="note" maxLength="60" /></label>
          <button className="primary">Save record</button>
        </form>}

        {page === 'History' && list(data.entries)}

        {page === 'Goal' && <form onSubmit={saveGoal}>
          <label>Savings goal (USD)<input name="goal" type="number" min="0" step="0.01" defaultValue={data.goal || ''} required /></label>
          <button className="primary">Save goal</button>
        </form>}

        {page === 'Support' && <>
          <p>Questions about using SaveTrail? Message us on WhatsApp.</p>
          {WHATSAPP
            ? <a className="primary" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chat on WhatsApp</a>
            : <p className="muted">The WhatsApp number has not been added yet.</p>}
        </>}

        <footer>SaveTrail only keeps records on this device. It does not hold, receive or invest money.</footer>
      </main>
      <nav className="tabs">
        {PAGES.map(p => <button key={p} className={page === p ? 'on' : ''} onClick={() => go(p)}>{p}</button>)}
      </nav>
    </div>
  );
}
