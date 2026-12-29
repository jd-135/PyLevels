import React,{useEffect,useState} from 'react';
import {api} from './api';
import {PageHeading} from './App';
import {AssessmentAdmin} from './AssessmentAdmin';
export function AdminView({notify,refresh}){
 const [data,setData]=useState(null),[tab,setTab]=useState('Grading queue'),[selected,setSelected]=useState(''),[editor,setEditor]=useState(''),[busy,setBusy]=useState(false);
 const [releaseLevel,setReleaseLevel]=useState('1'),[releaseStudent,setReleaseStudent]=useState('');
 const load=()=>api('adminData').then(setData);
 useEffect(()=>{load().catch(e=>notify(e.message))},[]);
 async function action(name,body){setBusy(true);try{await api(name,body);notify('Changes saved');await load();await refresh()}catch(e){notify(e.message)}finally{setBusy(false)}}
 function edit(kind,id){setSelected(id);let item=kind==='Levels'?data.levels.find(l=>String(l.id)===id):data.problems.find(p=>p.id===id);
  if(!item)item=kind==='Levels'?{id:Math.max(0,...data.levels.map(l=>l.id))+1,title:'',topics:[],reward:150,prerequisite:null,assessment:'Programming',max_attempts:2,minutes:30,lessons:[]}:{id:'',level_id:1,title:'',statement:'',input_format:'',output_format:'',constraints:'',difficulty:'Easy',topic:'',cases:[{stdin:'',stdout:'',hidden:false}],reference_code:''};
  setEditor(JSON.stringify(item,null,2))
 }
 if(!data)return <div className="empty">Loading staff workspace…</div>;
 const tabs=['Grading queue',...(data.canManage?['Assessments']:[]),'Student progress',...(data.canManage?['Level access','Levels','Problems']:[])];
 async function review(e,id){e.preventDefault();const f=new FormData(e.currentTarget);await action('review',{id,score:Number(f.get('score')),feedback:f.get('feedback')})}
 async function save(){try{const obj=JSON.parse(editor);await action(tab==='Levels'?'saveLevel':'saveProblem',{[tab==='Levels'?'level':'problem']:obj})}catch(e){notify(e.message)}}
 return <><PageHeading eyebrow="STAFF" title="Staff workspace" subtitle="Review submissions and manage the learning curriculum."/>
 <div className="tabs">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>{setTab(t);setEditor('');setSelected('')}}>{t}</button>)}</div>
 {tab==='Assessments'&&<AssessmentAdmin notify={notify} canManage={data.canManage}/>}
 {tab==='Grading queue'&&<div className="lesson-list">{data.queue.length?data.queue.map(a=><form key={a.id} className="panel lesson" onSubmit={e=>review(e,a.id)}><div className="eyebrow">{a.name} · LEVEL {a.level_id}</div><h2>{a.title}</h2><pre>{a.code}</pre><label>Score (0–100)<input name="score" type="number" min="0" max="100" required/></label><label>Feedback<textarea name="feedback" required/></label><button className="primary" disabled={busy}>Submit review</button></form>):<div className="panel empty">No submissions awaiting review.</div>}</div>}
 {tab==='Student progress'&&<div className="panel board">{data.students.map(s=><div className="student-progress" key={s.id}><div className="board-row"><b>{s.name}</b><span className="muted">{s.email}</span><span className="board-points">{s.completed} levels · {s.points} pts</span></div><details><summary>Assessment history</summary>{s.attempts.map((a,i)=><p key={i}>Level {a.level} · {a.status} {a.score!=null&&'· '+a.score+'%'}</p>)}{!s.attempts.length&&<p>No attempts yet.</p>}</details></div>)}</div>}
 {tab==='Level access'&&<div className="panel assessment-box">
  <h2>Release a level</h2><p>Released levels can be opened before the prerequisite assessment is passed.</p>
  <label>Level<select value={releaseLevel} onChange={e=>setReleaseLevel(e.target.value)}>{data.levels.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
  <p>Global release: {data.levels.find(l=>l.id===Number(releaseLevel))?.released?'Enabled':'Disabled'}</p>
  <button className="run-btn" disabled={busy} onClick={()=>action('setRelease',{levelId:Number(releaseLevel),enabled:!data.levels.find(l=>l.id===Number(releaseLevel))?.released})}>{data.levels.find(l=>l.id===Number(releaseLevel))?.released?'Revoke global release':'Release to all students'}</button>
  <label>Student ID<select value={releaseStudent} onChange={e=>setReleaseStudent(e.target.value)}><option value="">Choose student</option>{data.students.map(s=><option key={s.id} value={s.id}>{s.name} · {s.email} · {s.id}</option>)}</select></label>
  <button className="primary" disabled={busy||!releaseStudent} onClick={()=>action('setRelease',{levelId:Number(releaseLevel),userId:releaseStudent,enabled:!data.access.some(a=>a.level_id===Number(releaseLevel)&&a.user_id===releaseStudent)})}>{data.access.some(a=>a.level_id===Number(releaseLevel)&&a.user_id===releaseStudent)?'Revoke student release':'Release to student'}</button>
  {data.access.filter(a=>a.level_id===Number(releaseLevel)).map(a=><p key={a.user_id}>Individual access · {data.students.find(s=>s.id===a.user_id)?.name||a.user_id}</p>)}
 </div>}
 {['Levels','Problems'].includes(tab)&&<div className="panel admin-editor"><div className="filters"><select value={selected} onChange={e=>edit(tab,e.target.value)}><option value="">Choose an item</option>{(tab==='Levels'?data.levels:data.problems).map(x=><option key={x.id} value={String(x.id)}>{x.title}</option>)}</select><button className="run-btn" onClick={()=>edit(tab,'')}>New {tab==='Levels'?'level':'problem'}</button></div>
 {editor&&<><label>Record JSON<textarea className="json-editor" value={editor} onChange={e=>setEditor(e.target.value)}/></label><button className="primary" disabled={busy} onClick={save}>Save changes</button>{selected&&<button className="danger" disabled={busy} onClick={()=>{if(confirm('Delete this record?'))action(tab==='Problems'?'deleteProblem':'deleteLevel',{id:selected})}}>Delete {tab==='Problems'?'problem':'level'}</button>}</>}</div>}
 </>
}

