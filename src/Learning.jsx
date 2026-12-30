import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpen,Code2,Play,Send,Clock,CheckCircle2,Lock,Terminal,Search,FileCode,Loader2} from 'lucide-react';
import {api} from './api';
import {PageHeading,levelState} from './App';
import {EditorPanel} from './components/EditorPanel';
import {TerminalPanel} from './components/TerminalPanel';
import {LANGUAGE_MAP} from './constants/languages';
import {runCode} from './services/compilerService';
const python=LANGUAGE_MAP.python;
export function LevelView({id,data,go,refresh,notify}){
 const [detail,setDetail]=useState(null),[tab,setTab]=useState('Learn'),[selected,setSelected]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{api('level',{id}).then(d=>{setDetail(d);setSelected(d.problems[0]?.id||'')}).catch(e=>notify(e.message))},[id]);
 if(!detail)return <div className="empty">Loading level…</div>;
 const {level:l,problems}=detail;
 const active=data.attempts.find(a=>a.level_id===l.id&&['active','grading','pending'].includes(a.status));
 const used=data.attempts.filter(a=>a.level_id===l.id).length;
 async function start(){setBusy(true);try{if(!document.fullscreenElement){if(!document.documentElement.requestFullscreen)throw new Error('This browser does not support fullscreen. Please use a supported browser.');await document.documentElement.requestFullscreen()}const {attempt}=await api('assessmentStart',{levelId:l.id});await refresh();go('assessment/'+attempt.id)}catch(e){notify(e.message||'Fullscreen is required to start the assessment');await refresh()}finally{setBusy(false)}}
 return <>
 <button className="back" onClick={()=>go('levels')}><ArrowLeft size={16}/> Learning levels</button>
 <PageHeading eyebrow={'LEVEL '+String(l.id).padStart(2,'0')} title={l.title} subtitle={l.topics.join(' · ')}/>
 <div className="tabs">{['Learn','Practice','Assessment'].map(t=><button className={t===tab?'selected':''} onClick={()=>setTab(t)} key={t}>{t}</button>)}</div>
 {tab==='Learn'&&<div className="lesson-list">{l.lessons.map((lesson,i)=><article className="panel lesson" key={i}><div className="eyebrow">LESSON {String(i+1).padStart(2,'0')}</div><h2>{lesson.title}</h2><p>{lesson.body}</p><pre>{lesson.example}</pre></article>)}<button className="primary" onClick={()=>setTab('Practice')}>Explore practice <ArrowRight size={16}/></button></div>}
 {tab==='Practice'&&<ProblemList problems={problems} go={go}/>}
 {tab==='Assessment'&&<div className="panel assessment-box"><div className="stat-icon blue"><Clock size={20}/></div><h2>Level assessment</h2><p>Answer two randomly selected questions in one hour. A score of 90% or higher completes the level.</p>
 <div className="facts"><span>60 minutes</span><span>{used}/{l.max_attempts} attempts used</span><span>{l.assessment}</span></div>
 {levelState(l,data)==='Completed'?<p className="success-text">Level completed. Your points have been awarded.</p>:active?.status==='pending'?<p>Submission is awaiting faculty review.</p>:active?.status==='active'?<button className="primary" onClick={()=>go(active.kind==='assessment'?'assessment/'+active.id:'problem/'+active.problem_id+'/'+active.id)}>Resume assessment <ArrowRight size={16}/></button>:<>
 <button className="primary" disabled={busy||used>=l.max_attempts} onClick={start}>{used>=l.max_attempts?'No attempts remaining':'Start assessment'} <ArrowRight size={16}/></button></>}
 {data.attempts.filter(a=>a.level_id===l.id&&a.feedback).map(a=><p key={a.id}>Score: {a.score}% · {a.feedback}</p>)}
 </div>}
 </>
}
function ProblemList({problems,go}){return <div className="problem-list">{problems.map(p=><button className="problem-row" key={p.id} onClick={()=>go('problem/'+p.id)}><span className="level-icon"><FileCode size={20}/></span><span className="problem-name"><b>{p.title}</b><small>{p.topic}</small></span><span className={'difficulty '+p.difficulty.toLowerCase()}>{p.difficulty}</span><ArrowRight size={17}/></button>)}</div>}
export function PracticeView({data,go,notify}){
 const [problems,setProblems]=useState([]),[search,setSearch]=useState(''),[filter,setFilter]=useState('All');
 useEffect(()=>{let live=true;Promise.all(data.levels.filter(l=>levelState(l,data)!=='Locked').map(l=>api('level',{id:l.id}))).then(ds=>{if(live)setProblems(ds.flatMap(d=>d.problems))}).catch(e=>notify(e.message));return()=>{live=false}},[data]);
 return <><PageHeading eyebrow="CODE LAB" title="Practice problems" subtitle="Solve challenges from your unlocked Python levels."/>
 <div className="filters"><label className="search"><Search size={17}/><input placeholder="Search problems" value={search} onChange={e=>setSearch(e.target.value)}/></label><select value={filter} onChange={e=>setFilter(e.target.value)}>{['All','Easy','Medium','Hard'].map(x=><option key={x}>{x}</option>)}</select></div>
 <ProblemList go={go} problems={problems.filter(p=>p.title.toLowerCase().includes(search.toLowerCase())&&(filter==='All'||filter===p.difficulty))}/></>
}
export function ProblemView({id,attemptId,user,data,go,notify,refresh,completed}){
 const [problem,setProblem]=useState(null),[attempt,setAttempt]=useState(null),[code,setCode]=useState(''),[stdin,setStdin]=useState(''),[tab,setTab]=useState('Output'),[execution,setExecution]=useState(null),[results,setResults]=useState(null),[solution,setSolution]=useState(''),[busy,setBusy]=useState(''),[cursor,setCursor]=useState({line:1,col:1}),[now,setNow]=useState(Date.now());
 const saveTimer=useRef(null),latest=useRef(''),running=useRef(false);
 const draftKey='py-draft-'+user.id+'-'+id;
 const [expanded,setExpanded]=useState(false);
 const [hint,setHint]=useState('');
 useEffect(()=>{let live=true;api('problem',{id}).then(async d=>{
  let a=null;if(attemptId){a=(await api('attempt',{id:attemptId})).attempt;if(a.problem_id!==id)throw Error('Assessment problem does not match')}
  if(!live)return;setProblem(d.problem);setAttempt(a);
  const initial=localStorage.getItem(draftKey)??(a?.code||d.draft||'# Write your Python solution here\n');
  setCode(initial);latest.current=initial
 }).catch(e=>notify(e.message));return()=>{live=false;clearTimeout(saveTimer.current);if(latest.current)api('draft',{id,code:latest.current}).catch(()=>{})}},[id,attemptId]);
 useEffect(()=>{if(!attempt)return;const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[attempt]);
 function change(v){setCode(v);latest.current=v;try{localStorage.setItem(draftKey,v)}catch{}clearTimeout(saveTimer.current);saveTimer.current=setTimeout(()=>api('draft',{id,code:v}).catch(e=>notify(e.message)),650)}
 async function run(input=stdin){if(running.current)return;running.current=true;setBusy('run');setTab('Output');try{const r=await runCode({language:'python',code,stdin:input});setExecution(r)}catch(e){notify(e.message)}finally{running.current=false;setBusy('')}}
 useEffect(()=>{const key=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='l'&&e.target.closest('.lab-editor')){e.preventDefault();setExecution(null);setTab('Output')}};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)});
 async function submit(){if(running.current)return;running.current=true;setBusy('submit');try{
  if(attemptId){const r=await api('submit',{id:attemptId,code});setResults(r.results||[]);setTab('Results');setAttempt({...attempt,status:r.pending?'pending':'finished'});if(r.passed)await completed(r.points);else notify(r.pending?'Submitted for faculty review':'Assessment graded');await refresh()}
  else{const r=await api('practice',{id,code});setResults(r.results);setSolution(r.solution||'');setTab('Results');notify(r.results.every(x=>x.passed)?'All test cases passed':'Some test cases failed')}
 }catch(e){notify(e.message)}finally{running.current=false;setBusy('')}}
 async function showSolution(){try{setSolution((await api('solution',{id})).solution);setTab('Solution')}catch(e){notify(e.message)}}
 async function showHint(){try{setHint((await api('practiceHint',{id})).hint)}catch(e){notify(e.message)}}
 if(!problem)return <div className="empty">Loading problem…</div>;
 const remaining=attempt?Math.max(0,Math.ceil((new Date(attempt.started_at).getTime()+attempt.minutes*60000-now)/1000)):0;
 const level=data.levels.find(l=>l.id===problem.level_id);
 const files=[{id:'main',name:'main.py',language:'python'}];
 return <>
 <button className="back" onClick={()=>go('level/'+problem.level_id)}><ArrowLeft size={16}/> Level {problem.level_id}</button>
 <PageHeading eyebrow={attemptId?'TIMED ASSESSMENT':'PRACTICE LAB'} title={problem.title} subtitle={'Level '+problem.level_id+' · '+problem.topic}/>
 <div className="lab-grid"><section className="panel statement"><div className="statement-head"><BookOpen size={18}/> Problem statement</div>
 <span className={'difficulty '+problem.difficulty.toLowerCase()}>{problem.difficulty}</span><p>{problem.statement}</p>
 {[['Input format',problem.input_format],['Output format',problem.output_format],['Constraints',problem.constraints]].map(([h,t])=><div key={h}><h3>{h}</h3><p>{t}</p></div>)}
 <h3>Sample cases</h3>{problem.cases.map((c,i)=><div className="sample" key={i}><b>Sample {i+1}</b><small>Input</small><pre>{c.stdin}</pre><small>Output</small><pre>{c.stdout}</pre></div>)}
 <p className="muted">{problem.hidden_count} hidden test cases</p>{hint?<div className="sample"><b>Hint</b><p>{hint}</p></div>:<button className="run-btn" onClick={showHint}>Show hint</button>}
 </section>
 <section className="lab-editor panel">
 <div className="editor-toolbar"><span><Terminal size={17}/> Python editor</span><div>{attempt&&<span className="timer"><Clock size={14}/> {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</span>}
 <button className="run-btn" onClick={()=>run()} disabled={!!busy}>{busy==='run'?<Loader2 className="spin" size={15}/>:<Play size={15}/>} Run</button>
 <button className="primary compact" disabled={!!busy||!!attemptId&&(remaining===0||attempt?.status!=='active')} onClick={submit}>{busy==='submit'?<Loader2 className="spin" size={15}/>:<Send size={15}/>} Submit</button></div></div>
 <div className="compiler-editor"><EditorPanel selectedLanguage={python} files={files} activeFileId="main" code={code} onChangeCode={change} settings={{autocomplete:true}} onUpdateCursor={setCursor} onRunCode={()=>run()} isExplorerOpen={true}/></div>
 <div className="editor-status">Python 3.12 <span>Ln {cursor.line}, Col {cursor.col}</span><span>Ctrl + Enter to run</span></div>
 <div className="tabs lab-tabs">{['Output','Custom Stdin','Results',...(solution?['Solution']:[])].map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
 <div className={'output-area '+(expanded?'expanded':'')}>
 {tab==='Output'&&<TerminalPanel executionResult={execution} isRunning={busy==='run'} onRunCodeWithInput={run} onClearOutput={()=>setExecution(null)} isExpanded={expanded} onToggleExpand={()=>setExpanded(!expanded)} selectedLanguage={python} code={code}/>}
 {tab==='Custom Stdin'&&<div className="stdin"><label>Input for Run<textarea value={stdin} onChange={e=>setStdin(e.target.value)} placeholder="Enter input here, one line at a time"/></label><button className="run-btn" disabled={!!busy} onClick={()=>run()}>Run with input</button></div>}
 {tab==='Results'&&(results?.length?results.map((r,i)=><div className="result" key={i}><b className={r.passed?'success-text':'error-text'}>Case {i+1} · {r.status}{r.hidden?' · Hidden':''}</b><small>{r.runtime}</small>{!r.hidden&&<pre>Expected: {r.expected}{'\n'}Actual: {r.actual}{r.stderr?'\n'+r.stderr:''}</pre>}</div>):<p>{attempt?.status==='pending'?'Awaiting faculty review.':'No results yet.'}</p>)}
 {tab==='Solution'&&<pre>{solution}</pre>}
 </div>
 <div className="solution-bar">{solution?<button className="text-button" onClick={()=>setTab('Solution')}>View reference solution</button>:data.progress.some(p=>p.level_id===problem.level_id&&p.passed)?<button className="text-button" onClick={showSolution}>View reference solution</button>:<small>Reference solution appears after passing practice.</small>}</div>
 </section></div></>
}

