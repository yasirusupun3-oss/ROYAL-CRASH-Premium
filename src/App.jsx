import { useEffect, useMemo, useState } from "react";
import { Plane, Wallet, ShieldCheck, Users, History, LogOut, LayoutDashboard, Gamepad2, RefreshCw, Crown, UserPlus, LogIn, Settings2 } from "lucide-react";

const fmt = n => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
const api = async (path, options = {}, token = "") => {
  const res = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
};

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(form) });
      onAuth(data);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return <div className="auth-page">
    <div className="auth-art"><div className="auth-orb"/><div className="auth-plane"><Plane size={78}/></div><div className="auth-brand"><div className="logo"><Crown/></div><div><b>ROYAL<span>CRASH</span></b><small>FLIGHT TO THE EXTRAORDINARY</small></div></div><div className="auth-tagline">A NEW LEVEL OF<br/><em>FLIGHT EXPERIENCE</em></div><div className="auth-foot">VIRTUAL COINS ONLY · DEMO EXPERIENCE</div></div>
    <form className="auth-card" onSubmit={submit}>
      <div className="eyebrow">WELCOME TO ROYAL CRASH</div>
      <h1>{mode === "login" ? "Welcome back" : "Create account"}</h1>
      <p>{mode === "login" ? "Sign in to continue your demo experience." : "Register a player account to get started."}</p>
      {mode === "register" && <label>Username<input required minLength="3" maxLength="40" value={form.username} onChange={e=>setForm({...form,username:e.target.value})} placeholder="Your display name"/></label>}
      <label>Email address<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label>
      <label>Password<input required type="password" minLength={mode==="register"?10:1} value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder={mode==="register"?"At least 10 characters":"Your password"}/></label>
      {error && <div className="error">{error}</div>}
      <button className="gold-button" disabled={busy}>{busy ? "PLEASE WAIT…" : mode === "login" ? <><LogIn size={16}/> SIGN IN</> : <><UserPlus size={16}/> CREATE ACCOUNT</>}</button>
      <div className="switch-auth">{mode === "login" ? "New pilot?" : "Already registered?"} <button type="button" onClick={()=>{setMode(mode==="login"?"register":"login");setError("");}}>{mode==="login"?"Create an account":"Sign in"}</button></div>
      <div className="auth-safe"><ShieldCheck size={15}/> Secure account · Demo coins only</div>
    </form>
  </div>;
}

function AdminPanel({ token, user, onBack }) {
  const [data,setData] = useState(null), [error,setError] = useState(""), [busy,setBusy] = useState(false), [adjust,setAdjust] = useState({});
  const load = async () => { setBusy(true); setError(""); try { setData(await api("/api/admin/overview",{},token)); } catch(e){setError(e.message);} finally{setBusy(false);} };
  useEffect(()=>{load();},[]);
  const submitAdjust = async id => {
    const amount = Number(adjust[id]);
    if (!amount) return;
    try { await api("/api/admin/demo-adjustment",{method:"POST",body:JSON.stringify({userId:id,amount})},token); setAdjust(p=>({...p,[id]:""})); await load(); }
    catch(e){setError(e.message);}
  };
  return <main className="admin-wrap">
    <div className="admin-head"><div><div className="eyebrow">CONTROL CENTER</div><h1>Admin <em>Dashboard</em></h1><p>Signed in as {user.email}</p></div><button className="outline-button" onClick={onBack}>Back to game</button></div>
    {error && <div className="error">{error}</div>}
    <div className="stats-grid">
      <div className="stat-card"><Users/><small>REGISTERED PLAYERS</small><strong>{data?.stats.totalUsers ?? "—"}</strong></div>
      <div className="stat-card"><Crown/><small>ADMIN ACCOUNTS</small><strong>{data?.stats.totalAdmins ?? "—"}</strong></div>
      <div className="stat-card"><History/><small>DEMO ACTIVITY RECORDS</small><strong>{data?.stats.demoActivities ?? "—"}</strong></div>
    </div>
    <div className="admin-table-card"><div className="table-title"><div><h2>Player Accounts</h2><p>Latest 100 accounts · virtual demo balances only</p></div><button className="outline-button" onClick={load}><RefreshCw size={14}/> Refresh</button></div>
      {busy && !data ? <p className="muted">Loading database records…</p> : <div className="table-scroll"><table><thead><tr><th>PLAYER</th><th>EMAIL</th><th>ROLE</th><th>DEMO BALANCE</th><th>ADJUST DEMO COINS</th></tr></thead><tbody>{(data?.users||[]).filter(u=>u.role!=="admin").map(u=><tr key={u.id}><td>{u.username}</td><td>{u.email}</td><td><span className="role-pill">PLAYER</span></td><td>{fmt(u.demoBalance)}</td><td><div className="adjust"><input type="number" value={adjust[u.id]||""} onChange={e=>setAdjust(p=>({...p,[u.id]:e.target.value}))} placeholder="+ / − amount"/><button onClick={()=>submitAdjust(u.id)}>Apply</button></div></td></tr>)}</tbody></table>{!data?.users?.filter(u=>u.role!=="admin").length && <p className="muted empty">No player accounts registered yet.</p>}</div>}
    </div>
    <div className="admin-note"><ShieldCheck size={17}/> Admin registration is intentionally disabled. The first admin is created from ADMIN_EMAIL and ADMIN_PASSWORD environment variables. Never expose these values publicly.</div>
  </main>;
}

function Game({user,token,onLogout,onAdmin}) {
  const [balance,setBalance] = useState(user.demoBalance);
  const [phase,setPhase] = useState("waiting"), [mult,setMult] = useState(1), [count,setCount] = useState(5);
  const [amount,setAmount] = useState("50"), [auto,setAuto] = useState(""), [bet,setBet] = useState(null), [history,setHistory] = useState([1.42,2.18,1.07,4.62,1.83,3.21]);
  const [notice,setNotice] = useState("Demo mode connected · virtual coins only");
  const [tab,setTab] = useState("game");
  useEffect(()=>{
    let timer, start=Date.now(), crash=1.5+Math.random()*5.5;
    const next=()=>{setPhase("waiting");setMult(1);setCount(5);setBet(null);start=Date.now();crash=1.2+Math.random()*7;};
    timer=setInterval(()=>{
      const elapsed=(Date.now()-start)/1000;
      if(phase==="waiting" && elapsed>=5){setPhase("running");start=Date.now();}
      else if(phase==="waiting"){setCount(Math.max(0,5-Math.floor(elapsed)));}
      else if(phase==="running"){
        const m=Math.exp((Date.now()-start)/1000*.11);setMult(m);
        if(auto && bet?.status==="active" && m>=Number(auto)){const payout=Math.floor(bet.amount*Number(auto)*100)/100;setBalance(b=>b+payout);setBet({...bet,status:"cashed",at:Number(auto),payout});setNotice(`Auto cash out at ${auto}x · ${fmt(payout)} demo coins`);}
        if(m>=crash){setPhase("crashed");setMult(crash);setHistory(h=>[Number(crash.toFixed(2)),...h].slice(0,12));if(bet?.status==="active"){setBet({...bet,status:"lost"});setNotice("Flight ended · demo bet lost");}setTimeout(next,2600);}
      }
    },100);
    return ()=>clearInterval(timer);
  },[phase,auto,bet]);
  const place=()=>{const n=Number(amount);if(!Number.isFinite(n)||n<10||n>5000)return setNotice("Demo bet must be between 10 and 5,000 coins.");if(n>balance)return setNotice("Not enough demo coins.");setBalance(b=>b-n);setBet({amount:n,status:"active"});setNotice("Demo bet placed.");};
  const cash=()=>{if(phase!=="running"||bet?.status!=="active")return;const payout=Math.floor(bet.amount*mult*100)/100;setBalance(b=>b+payout);setBet({...bet,status:"cashed",at:Number(mult.toFixed(2)),payout});setNotice(`Cashed out at ${mult.toFixed(2)}x · ${fmt(payout)} demo coins`);};
  return <><header className="topbar"><div className="brand"><div className="brand-mark"><Plane/></div><div><div className="brand-name">ROYAL<span>CRASH</span></div><div className="brand-sub">FLIGHT TO THE EXTRAORDINARY</div></div></div><nav><button className={tab==="game"?"nav active":"nav"} onClick={()=>setTab("game")}><Gamepad2 size={14}/> Game</button><button className={tab==="history"?"nav active":"nav"} onClick={()=>setTab("history")}><History size={14}/> History</button></nav><div className="top-actions"><div className="demo-pill">● DEMO MODE</div><div className="wallet"><Wallet size={17}/><span>{fmt(balance)}</span><small>DEMO COINS</small></div><button className="outline-button logout" onClick={onLogout}><LogOut size={14}/> Log out</button></div></header>
    <main className="main"><div className="page-heading"><div><div className="eyebrow">LIVE FLIGHT EXPERIENCE</div><h1>Crash <em>Arena</em></h1><p>Welcome, {user.username}. Ride the multiplier with virtual coins.</p></div><div className="round-tag"><span className="live-dot"/> DEMO SESSION <b>#{user.id}</b></div></div>
      {tab==="game"?<>
        <section className="arena"><div className="arena-top"><div className="arena-label">● &nbsp; FLIGHT ARENA</div><div className="arena-weather">✦ &nbsp; ROYAL FLIGHT SYSTEM</div></div><div className={`flight-scene ${phase}`}><div className="stars"/><div className="horizon"/><div className="flight-path"/><div className="multiplier-wrap">{phase==="waiting"?<><div className="phase-caption">NEXT FLIGHT IN</div><div className="countdown">{count}</div><div className="phase-caption">PLACE YOUR DEMO BET</div></>:phase==="crashed"?<><div className="phase-caption red">FLIGHT ENDED AT</div><div className="crash-number">{mult.toFixed(2)}<small>x</small></div><div className="phase-caption">BETTER LUCK NEXT ROUND</div></>:<><div className="phase-caption">CURRENT MULTIPLIER</div><div className="multiplier">{mult.toFixed(2)}<small>x</small></div><div className="flight-status">● AIRBORNE</div></>}</div><div className="plane-trail"/><div className="plane-icon"><Plane size={42} fill="currentColor"/></div><div className="scene-bottom"><span>ALTITUDE: {phase==="running"?Math.floor(mult*128):"—"} FT</span><span>STATUS: {phase.toUpperCase()}</span></div></div><div className="history-strip"><div className="history-title"><History size={15}/> RECENT FLIGHTS</div><div className="history-items">{history.slice(0,10).map((v,i)=><span key={i} className={v>=2?"history-chip high":"history-chip"}>{v.toFixed(2)}x</span>)}</div></div></section>
        <section className="bet-grid"><div className="bet-card"><div className="bet-card-head"><div><span className="panel-kicker">PLAYER ACCOUNT</span><h2>Demo Flight</h2></div><div className="panel-icon"><Wallet/></div></div>{bet?.status==="active"?<div className="active-bet"><div><small>ACTIVE DEMO BET</small><strong>{fmt(bet.amount)} <i>coins</i></strong></div><div className="potential"><small>LIVE VALUE</small><strong>{fmt(bet.amount*mult)} <i>coins</i></strong></div></div>:bet?.status==="cashed"?<div className="result-box won">Cashed at {bet.at}x · +{fmt(bet.payout)} coins</div>:bet?.status==="lost"?<div className="result-box lost">Flight ended · demo bet lost</div>:<div className="amount-row"><button onClick={()=>setAmount(v=>String(Math.max(10,Number(v)-10)))}>−</button><label><small>DEMO COIN AMOUNT</small><input type="number" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button onClick={()=>setAmount(v=>String(Math.min(5000,Number(v)+10)))}>+</button></div>}<div className="quick-amounts">{[50,100,250,500].map(n=><button key={n} onClick={()=>setAmount(String(n))}>{n}</button>)}</div><div className="auto-row"><label><input type="checkbox" checked={!!auto} onChange={e=>setAuto(e.target.checked?"2.00":"")}/> Auto cash out</label><input className="auto-input" type="number" placeholder="e.g. 2.00x" value={auto} onChange={e=>setAuto(e.target.value)}/></div>{bet?.status==="active"?<button className="action-btn cash-btn" disabled={phase!=="running"} onClick={cash}>CASH OUT <span>{fmt(bet.amount*mult)} COINS</span></button>:<button className="action-btn bet-btn" disabled={phase!=="waiting"||!!bet} onClick={place}>PLACE DEMO BET <span>{fmt(Number(amount)||0)} COINS</span></button>}</div><div className="bet-card side-card"><div className="bet-card-head"><div><span className="panel-kicker">ACCOUNT OVERVIEW</span><h2>Player Hub</h2></div><div className="panel-icon"><Crown/></div></div><div className="profile-line"><div className="profile-avatar">{user.username.slice(0,1).toUpperCase()}</div><div><b>{user.username}</b><small>{user.email}</small></div><span className="role-pill">PLAYER</span></div><div className="balance-large"><small>YOUR DEMO BALANCE</small><strong>{fmt(balance)} <i>coins</i></strong></div><button className="outline-button full" onClick={onAdmin}><LayoutDashboard size={15}/> {user.role==="admin"?"Open Admin Dashboard":"Admin access"}</button><p className="small-muted">Admin dashboard is available only to an administrator account.</p></div></section>
        <div className="notice"><ShieldCheck size={16}/><span>{notice}</span><span className="notice-right">VIRTUAL COINS ONLY</span></div>
      </>:<section className="history-page"><div className="info-title"><History/> PREVIOUS FLIGHT RESULTS</div><div className="history-list">{history.map((v,i)=><div className="history-line" key={i}><span>Flight #{history.length-i}</span><strong className={v>=2?"green-text":"gold-text"}>{v.toFixed(2)}x</strong><small>DEMO RESULT</small></div>)}</div></section>}
      <footer><span>ROYAL CRASH © 2026</span><span>DEMO PROTOTYPE · VIRTUAL COINS ONLY · NOT A REAL-MONEY GAME</span></footer>
    </main></>;
}

export default function App(){
  const [session,setSession]=useState(null),[checking,setChecking]=useState(true),[showAdmin,setShowAdmin]=useState(false);
  useEffect(()=>{const token=localStorage.getItem("rc_token");if(!token){setChecking(false);return;}api("/api/auth/me",{},token).then(d=>setSession({token,user:d.user})).catch(()=>localStorage.removeItem("rc_token")).finally(()=>setChecking(false));},[]);
  const onAuth=data=>{localStorage.setItem("rc_token",data.token);setSession({token:data.token,user:data.user});};
  const logout=()=>{localStorage.removeItem("rc_token");setSession(null);setShowAdmin(false);};
  if(checking)return <div className="loading">ROYAL <span>CRASH</span><small>Loading secure demo session…</small></div>;
  if(!session)return <AuthScreen onAuth={onAuth}/>;
  if(showAdmin){if(session.user.role!=="admin")return <div className="loading">Administrator access required.<button className="outline-button" onClick={()=>setShowAdmin(false)}>Back</button></div>;return <AdminPanel token={session.token} user={session.user} onBack={()=>setShowAdmin(false)}/>}
  return <Game user={session.user} token={session.token} onLogout={logout} onAdmin={()=>setShowAdmin(true)}/>;
}