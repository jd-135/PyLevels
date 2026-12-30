import React,{useEffect,useRef,useState} from 'react';
import {api} from './api';
import {EditorPanel} from './components/EditorPanel';
import {LANGUAGE_MAP} from './constants/languages';
import {runCode} from './services/compilerService';
import type {AssessmentProps,AssessmentView} from './assessmentTypes';

export function Assessment({id,go,notify,refresh,completed}:AssessmentProps){
 const [view,setView]=useState<AssessmentView|null>(null),[index,setIndex]=useState(0),[now,setNow]=useState(Date.now()),[busy,setBusy]=useState(false),[input,setInput]=useState(''),[output,setOutput]=useState<{stdout?:string,stderr?:string}|null>(null);
 const [fullscreen,setFullscreen]=useState(false);
 const saveQueue=useRef<Promise<void>>(Promise.resolve());
 const enqueueSave=(questions:AssessmentView['questions'])=>{
  const pending=saveQueue.current.catch(()=>{}).then(async()=>{
   for(const question of questions)await api('assessmentDraft',{id,questionId:question.id,code:question.code})
  });
  saveQueue.current=pending;
  return pending
 };
 useEffect(()=>{api('assessmentGet',{id}).then(setView).catch(e=>notify(e.message));const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[id]);
 useEffect(()=>{const sync=()=>setFullscreen(Boolean(document.fullscreenElement));sync();document.addEventListener('fullscreenchange',sync);return()=>document.removeEventListener('fullscreenchange',sync)},[]);
 useEffect(()=>{
  if(!view||view.attempt.status!=='active'||busy)return;
  const timer=setTimeout(()=>enqueueSave(view.questions).catch((e:unknown)=>notify('Autosave failed: '+String(e))),1200);
  return()=>clearTimeout(timer)
 },[view?.questions,id,busy]);
 if(!view)return <div className="empty">Loading assessment…</div>;
 const q=view.questions[index],attempt=view.attempt;
 const remaining=Math.max(0,Math.ceil((new Date(attempt.started_at).getTime()+3600000-now)/1000));
 function change(code:string){setView(v=>v?({...v,questions:v.questions.map((x,i)=>i===index?{...x,code}:x)}):v)}
 async function save(){if(!view)return;await enqueueSave(view.questions)}
 async function run(){setBusy(true);try{setOutput(await runCode({language:'python',code:q.code,stdin:input}))}catch(e){notify(String(e))}finally{setBusy(false)}}
 async function revealHint(){setBusy(true);try{const result=await api('assessmentHint',{id,questionId:q.id});setView(v=>v?{...v,hint:result.hint,attempt:{...v.attempt,hint_question_id:q.id}}:v)}catch(e){notify(String(e))}finally{setBusy(false)}}
 async function submit(){setBusy(true);try{await save();const r=await api('assessmentSubmit',{id});if(document.fullscreenElement)await document.exitFullscreen();await refresh();if(r.passed)await completed(r.points);else notify(r.pending?'Submitted for review':'Assessment submitted');go('level/'+attempt.level_id)}catch(e){notify(String(e));try{setView(await api('assessmentGet',{id}))}catch{}}finally{setBusy(false)}}
 if(!q)return <div className="panel">This assessment is {attempt.status}. <button className="text-button" onClick={()=>go('level/'+attempt.level_id)}>Return to level</button></div>;
 if(!fullscreen)return <div className="fullscreen-gate" role="alert"><div className="panel fullscreen-card"><div className="eyebrow">ASSESSMENT IN PROGRESS</div><h1>Return to fullscreen</h1><p>The assessment is hidden while fullscreen is off. Your timer is still running.</p><strong className="timer" aria-label="Time remaining">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong><button className="primary" onClick={()=>{if(!document.documentElement.requestFullscreen){notify('This browser does not support fullscreen.');return}document.documentElement.requestFullscreen().catch(()=>notify('Please allow fullscreen in your browser.'))}}>Enter fullscreen</button></div></div>;
 return <div className="assessment-screen" onCopy={e=>e.preventDefault()} onCut={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()}>
  <div className="section-head"><div><div className="eyebrow">LEVEL {attempt.level_id} ASSESSMENT</div><h2>Question {index+1} of 2</h2></div><strong className="timer">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong></div>
  <div className="tabs">{view.questions.map((x,i)=><button key={x.id} className={index===i?'selected':''} onClick={()=>{save().catch(e=>notify(e.message));setIndex(i);setOutput(null)}}>Question {i+1}</button>)}</div>
  <div className="lab-grid"><section className="panel statement"><h2>{q.title}</h2><p>{q.statement}</p><h3>Input format</h3><p>{q.input_format}</p><h3>Output format</h3><p>{q.output_format}</p><h3>Constraints</h3><p>{q.constraints}</p>{q.cases.map((c,i)=><div className="sample" key={i}><b>Sample {i+1}</b><pre>{c.stdin}</pre><pre>{c.stdout}</pre></div>)}{attempt.hint_question_id===q.id?<div className="sample"><b>Hint</b><p>{view.hint}</p></div>:<button className="run-btn" disabled={busy||!!attempt.hint_question_id} onClick={revealHint}>{attempt.hint_question_id?'Hint used on the other question':'Use your one hint'}</button>}</section>
  <section className="panel lab-editor"><div className="editor-toolbar"><strong>Python 3</strong><button className="run-btn" disabled={busy} onClick={run}>Run</button></div><div className="compiler-editor"><EditorPanel selectedLanguage={(LANGUAGE_MAP as Record<string,unknown>).python} files={[{id:'main',name:'main.py'}]} activeFileId="main" code={q.code} onChangeCode={change} settings={{autocomplete:true}} onRunCode={run} isExplorerOpen={true} onAddFile={()=>{}} onCloseFile={()=>{}} onSelectFile={()=>{}} onToggleExplorer={()=>{}} onUpdateCursor={()=>{}}/></div>
  <div className="stdin"><label>Custom input<textarea value={input} onChange={e=>setInput(e.target.value)}/></label><pre>{output?.stdout}{output?.stderr}</pre></div></section></div>
  <div className="assessment-actions"><button className="run-btn" disabled={busy} onClick={()=>save().then(()=>notify('Answers saved')).catch(e=>notify(e.message))}>Save answers</button><button className="primary" disabled={busy||remaining===0} onClick={submit}>{busy?'Submitting…':'Submit both answers'}</button></div>
 </div>
}
