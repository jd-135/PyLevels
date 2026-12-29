import React,{useEffect,useState,useCallback} from 'react';
import {LayoutDashboard,Layers3,Code2,Trophy,ShieldCheck,LogOut,Menu,X,ArrowRight,Lock,Check,Clock,Target,BookOpen,ChevronRight,Sparkles,Terminal,GraduationCap,Flame,PanelLeftClose} from 'lucide-react';
import {api} from './api';
import {Illustration} from './Illustration';
import {motion, useReducedMotion} from 'motion/react';
import {LevelView,ProblemView,PracticeView} from './Learning';
import {AdminView} from './Admin';
import {Assessment} from './Assessment';

const go=path=>{location.hash=path};
const route=()=>location.hash.slice(1)||'dashboard';
export default function App(){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[data,setData]=useState(null),[path,setPath]=useState(route),[toast,setToast]=useState(''),[menu,setMenu]=useState(false),[celebrate,setCelebrate]=useState(false);
 const notify=useCallback(msg=>{setToast(msg);setTimeout(()=>setToast(''),3500)},[]);
 const refresh=useCallback(async()=>{const d=await api('overview');setData(d)},[]);
 useEffect(()=>{
  const change=()=>{setPath(route());setMenu(false);window.scrollTo(0,0)};
  addEventListener('hashchange',change);
  (async()=>{try{
   let s=await api('session');
   if(!s.user&&s.demoAvailable&&!sessionStorage.getItem('signedOut'))s=await api('login',{email:'student@local.test',password:'pylevels123'});
   setUser(s.user)
  }catch(e){notify(e.message)}finally{setLoading(false)}})();
  return()=>removeEventListener('hashchange',change)
 },[]);
 useEffect(()=>{if(user)refresh().catch(e=>notify(e.message))},[user,refresh]);
 const signedIn=u=>{sessionStorage.removeItem('signedOut');setUser(u);go('dashboard');notify('Signed in successfully')};
 const signout=async()=>{try{await api('logout');sessionStorage.setItem('signedOut','1');setUser(null);setData(null);go('dashboard')}catch(e){notify(e.message)}};
 const completed=async points=>{setCelebrate(points);notify('Level completed! +'+points+' points');setTimeout(()=>setCelebrate(false),3500);await refresh()};
 if(loading)return <div className="loading-screen">Loading PyLevels…</div>;
 if(!user)return <Auth onLogin={signedIn} notify={notify} toast={toast}/>;
 const nav=[['dashboard','Dashboard',LayoutDashboard],['levels','Learning levels',Layers3],['practice','Practice problems',Code2],['leaderboard','Leaderboard',Trophy]];
 if(user.role!=='student')nav.push(['admin','Staff workspace',ShieldCheck]);
 const section=path.split('/')[0],active=['level','assessment'].includes(section)?'levels':section==='problem'?'practice':section;
 const title=nav.find(n=>n[0]===active)?.[1]||'Learning levels';
 const common={user,data,refresh,notify,go,completed};
 return <div className="app-shell">
  {menu&&<div className="scrim" onClick={()=>setMenu(false)}/>}
  <aside className={'sidebar '+(menu?'open':'')}>
   <div className="brand"><span className="brand-icon"><Code2 size={25}/></span><div>PyLevels<small>PYTHON LEARNING</small></div><button className="mobile-close" onClick={()=>setMenu(false)} aria-label="Close menu"><X size={19}/></button></div>
   <div className="side-label">WORKSPACE</div>
   <nav>{nav.map(([key,label,Icon])=><button key={key} className={'nav-item '+(active===key?'active':'')} onClick={()=>go(key)}><Icon size={19}/><span>{label}</span>{active===key&&<span className="active-dot"/>}</button>)}</nav>
   <div className="side-bottom"><div className="side-course"><span className="course-icon"><Terminal size={18}/></span><div><b>Python 3.12</b><small>Learning track</small></div></div>
   <div className="profile"><span className="avatar">{user.name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()}</span><div><b>{user.name}</b><small>{user.role}</small></div><button title="Sign out" onClick={signout}><LogOut size={17}/></button></div></div>
  </aside>
  <div className="workspace">
   <header className="topbar"><button className="menu-toggle" onClick={()=>setMenu(true)} aria-label="Open menu"><Menu size={21}/></button><span className="crumb">Workspace</span><ChevronRight size={15}/><strong>{title}</strong><div className="top-right"><span className="online-dot"/> Python workspace</div></header>
   <main className="main-content">
    {!data?<div className="empty">Loading workspace…</div>:<>
     {section==='dashboard'&&<Dashboard data={data} go={go}/>}
     {section==='levels'&&<><PageHeading eyebrow="LEARNING PATH" title="Learning levels" subtitle="Follow your syllabus from Python fundamentals to exception handling."/><LevelGrid data={data} go={go}/></>}
     {section==='level'&&<LevelView key={path} id={path.split('/')[1]} {...common}/>}
     {section==='assessment'&&<Assessment key={path} id={path.split('/')[1]} {...common}/>}
     {section==='practice'&&<PracticeView {...common}/>}
     {section==='problem'&&<ProblemView key={path} id={path.split('/')[1]} attemptId={path.split('/')[2]} {...common}/>}
     {section==='leaderboard'&&<><PageHeading eyebrow="COMMUNITY" title="Leaderboard" subtitle="See the highest scores across your learning cohort."/><Board rows={data.leaderboard}/></>}
     {section==='admin'&&<AdminView notify={notify} refresh={refresh}/>}
    </>}
   </main>
  </div>
  {toast&&<div className="toast" role="status"><Check size={16}/>{toast}</div>}
  {celebrate&&<div className="confetti"><strong className="points-pop">+{celebrate} pts</strong>{Array.from({length:55},(_,i)=><i key={i} style={{left:(i*37%100)+'%',background:['#58a6ff','#3fb950','#e3b341','#bc8cff'][i%4],animationDelay:(i%9)*0.09+'s',transform:'rotate('+i*27+'deg)'}}/>)}</div>}
 </div>
}
export function PageHeading({eyebrow,title,subtitle}){return <div className="page-heading">{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{subtitle}</p></div>}
export function levelState(l,data){
 const done=data.progress.some(p=>p.level_id===l.id&&p.passed);
 if(done)return 'Completed';
 if(l.prerequisite&&!data.isAdmin&&!l.released&&!data.releasedLevels?.includes(l.id)&&!data.progress.some(p=>p.level_id===l.prerequisite&&p.passed))return 'Locked';
 return data.attempts.some(a=>a.level_id===l.id)?'Ongoing':'Not Started'
}
export function LevelGrid({data,go}){
 return <div className="level-grid">{data.levels.map(l=>{
  const state=levelState(l,data),attempts=data.attempts.filter(a=>a.level_id===l.id).length,locked=state==='Locked';
  return <article className={'level-card '+(locked?'locked':'')} key={l.id}>
   <div className="card-top"><div className={'level-icon '+(state==='Completed'?'done':'')}><Layers3 size={21}/></div><span className={'badge '+state.toLowerCase().replace(' ','-')}>{locked?<Lock size={12}/>:state==='Completed'?<Check size={12}/>:<span className="tiny-dot"/>}{state}</span></div>
   <div className="level-number">LEVEL {String(l.id).padStart(2,'0')}</div>
   <h3>{l.title}</h3><p className="topics">{l.topics.join(' · ')}</p>
   <div className="card-meta"><span><Target size={14}/> {l.reward} pts</span><span><Clock size={14}/> Attempts: {attempts}/{l.max_attempts}</span><span><BookOpen size={14}/> {l.assessment}</span></div>
   <div className="card-foot"><span>{l.prerequisite?<><Lock size={13}/> Level {l.prerequisite} prerequisite</>:<>No prerequisite</>}</span>
   <button disabled={locked} onClick={()=>go('level/'+l.id)} aria-label={'Open level '+l.id}>{locked?'Locked':state==='Completed'?'Review':'Open level'} {!locked&&<ArrowRight size={14}/>}</button></div>
  </article>
 })}</div>
}
function Dashboard({data,go}){
 const reducedMotion=useReducedMotion();
 const count=data.progress.filter(p=>p.passed).length,total=data.levels.length,points=data.progress.reduce((s,p)=>s+p.points,0),percent=total?Math.round(100*count/total):0;
 const next=data.levels.find(l=>levelState(l,data)!=='Completed'&&levelState(l,data)!=='Locked');
 return <>
  <PageHeading title="Learning dashboard" subtitle="Your Python learning journey, all in one place."/>
  <motion.section className="hero" initial={reducedMotion?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:0.35}}><div className="hero-copy"><div className="hero-tag"><span/> YOUR LEARNING PATH</div><h2>Build skills. Level up.</h2><p>Work through your Python syllabus with focused lessons, coding challenges, and assessments.</p>
   <button className="primary" onClick={()=>go(next?'level/'+next.id:'levels')}>{count?'Continue learning':'Start learning'} <ArrowRight size={17}/></button>
  </div><Illustration/></motion.section>
  <section className="stats-row">
   <div className="stat"><span className="stat-icon blue"><Layers3 size={20}/></span><div><small>Level progress</small><b>{count} <em>/ {total} levels</em></b></div></div>
   <div className="stat"><span className="stat-icon green"><Trophy size={20}/></span><div><small>Total points</small><b>{points} <em>pts</em></b></div></div>
   <div className="stat progress-stat"><span className="stat-icon purple"><Target size={20}/></span><div><small>Course completion</small><b>{percent}%</b><div className="progress-track"><i style={{width:percent+'%'}}/></div></div></div>
  </section>
  <div className="section-head"><div><div className="eyebrow">SYLLABUS</div><h2>Learning levels</h2></div><button className="text-button" onClick={()=>go('levels')}>View all levels <ArrowRight size={15}/></button></div>
  <LevelGrid data={data} go={go}/>
  <div className="section-head"><div><div className="eyebrow">COMMUNITY</div><h2>Leaderboard</h2></div><button className="text-button" onClick={()=>go('leaderboard')}>View rankings <ArrowRight size={15}/></button></div><Board rows={data.leaderboard.slice(0,3)}/>
 </>
}
function Board({rows}){return <div className="panel board">{rows.map((r,i)=><div className="board-row" key={i}><span className="rank">#{i+1}</span><span className="avatar small">{r.name[0]}</span><b>{r.name}</b><span className="board-points">{r.points} pts</span></div>)}{!rows.length&&<p>No student rankings yet.</p>}</div>}
function Auth({onLogin,notify,toast}){
 const [register,setRegister]=useState(false),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();setBusy(true);const f=Object.fromEntries(new FormData(e.currentTarget));try{const r=await api(register?'register':'login',{...f,role:'student'});onLogin(r.user)}catch(e){notify(e.message)}finally{setBusy(false)}}
 return <div className="auth-page"><div className="auth-brand"><span className="brand-icon"><Code2 size={25}/></span> PyLevels</div>
 <div className="auth-layout"><section className="auth-intro"><div className="hero-tag"><span/> PYTHON LEARNING</div><h1>Build skills.<br/>Level up.</h1><p>Learn Python through your college syllabus, practice real problems, and track every milestone.</p><Illustration/></section>
 <form className="panel auth-form" onSubmit={submit}><div className="eyebrow">YOUR WORKSPACE</div><h2>{register?'Create an account':'Welcome back'}</h2><p>{register?'Register to begin your learning path.':'Sign in to continue your learning journey.'}</p>
 {register&&<label>Full name<input name="name" required maxLength={80}/></label>}
 <label>Email<input type="email" name="email" required/></label><label>Password<input type="password" name="password" required minLength={register?8:1}/></label>
 <button className="primary" disabled={busy}>{busy?'Please wait…':register?'Register':'Sign in'} <ArrowRight size={16}/></button>
 <button type="button" className="text-button" onClick={()=>setRegister(!register)}>{register?'Already registered? Sign in':'New to PyLevels? Create an account'}</button></form></div>
 {toast&&<div className="toast">{toast}</div>}</div>
}

