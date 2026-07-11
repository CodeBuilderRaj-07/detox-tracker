const API='/api';let token=null,usr=null,day=new Date().toISOString().split('T')[0],data=null,tmr=null,tmrS=25*60,tmrTot=25*60,tmrR=false;

// ===== API =====
async function api(ep,m='GET',b=null){
  const h={'Content-Type':'application/json'};if(token)h['Authorization']=`Bearer ${token}`;
  const r=await fetch(`${API}${ep}`,{method:m,headers:h,body:b?JSON.stringify(b):null});
  const t=await r.text();let j;try{j=JSON.parse(t)}catch{j={error:t||'Error'}}
  if(!r.ok){if(r.status===401){token=null;localStorage.clear();location.reload()}throw new Error(j.error||`E${r.status}`)}
  return j;
}

// ===== TOAST =====
function toast(msg,type='i'){
  const c=document.getElementById('toasts');const t=document.createElement('div');t.className=`t ${type}`;
  t.innerHTML=`<span>${msg}</span>`;c.appendChild(t);
  setTimeout(()=>{t.style.opacity='0';t.style.transform='translateX(40px)';setTimeout(()=>t.remove(),300)},3500);
}

// ===== AUTH =====
function swAuth(v){document.querySelectorAll('.a-tab').forEach((t,i)=>t.classList.toggle('act',v==='in'?i===0:i===1));
  document.getElementById('av-in').classList.toggle('act',v==='in');document.getElementById('av-up').classList.toggle('act',v==='up');document.getElementById('a-err').textContent='';}

async function login(){
  const e=document.getElementById('li-email').value.trim(),p=document.getElementById('li-pass').value,er=document.getElementById('a-err');er.textContent='';
  if(!e||!p){er.textContent='Fill in all fields';return}
  try{const d=await api('/auth/login','POST',{email:e,password:p});token=d.token;usr=d.user;localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(usr));enterApp()}catch(x){er.textContent=x.message}
}

async function register(){
  const u=document.getElementById('re-uname').value.trim(),e=document.getElementById('re-email').value.trim(),p=document.getElementById('re-pass').value,er=document.getElementById('a-err');er.textContent='';
  if(!u||!e||!p){er.textContent='Fill in all fields';return}if(p.length<6){er.textContent='Password must be 6+';return}
  try{const d=await api('/auth/register','POST',{username:u,email:e,password:p});token=d.token;usr=d.user;localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(usr));enterApp()}catch(x){er.textContent=x.message}
}

function logout(){token=null;usr=null;localStorage.clear();document.getElementById('app-view').classList.remove('active');document.getElementById('auth-view').classList.add('active');}

async function enterApp(){
  try{await api('/auth/me')}catch{token=null;localStorage.clear();toast('Session expired','e');return}
  document.getElementById('auth-view').classList.remove('active');document.getElementById('app-view').classList.add('active');
  document.getElementById('uname').textContent=usr.username||'User';document.getElementById('av').textContent=(usr.username||'U')[0].toUpperCase();
  const h=new Date().getHours();document.getElementById('greet').textContent=h<12?'Morning':h<17?'Afternoon':'Evening';
  loadAll();
}

// ===== DATE =====
function shiftDay(d){const dt=new Date(day);dt.setDate(dt.getDate()+d);day=dt.toISOString().split('T')[0];refreshDate();loadAll()}
function refreshDate(){
  const t=new Date().toISOString().split('T')[0];
  document.getElementById('dd-day').textContent=day===t?'Today':new Date(day+'T12:00').toLocaleDateString('en-US',{weekday:'short'});
  document.getElementById('dd-full').textContent=new Date(day+'T12:00').toLocaleDateString('en-US',{month:'long',day:'numeric'});
}

// ===== QUOTES =====
const QUOTES=[
  'The secret of getting ahead is getting started. — Mark Twain',
  'We are what we repeatedly do. Excellence is a habit. — Aristotle',
  'The only way to do great work is to love what you do. — Jobs',
  'Discipline is choosing between what you want now and what you want most. — Lincoln',
  'Suffer the pain of discipline or suffer the pain of regret. — Jim Rohn',
  'Your future is created by what you do today, not tomorrow. — Kiyosaki',
  'It is not the mountain we conquer, but ourselves. — Hillary',
  'The mind is everything. What you think you become. — Buddha',
  'The best time to plant a tree was 20 years ago. The second best time is now.',
  'Don\'t trade your soul for cheap dopamine. Stay strong.',
  'Every urge you resist makes you stronger. Every win compounds.',
  'Gold is tested by fire, men by adversity.'
];

// ===== LOAD =====
async function loadAll(){
  try{data=await api(`/tracking/daily/${day}`);await loadSched();loadToday();loadAvoid();loadHabits();loadJournal();loadTrades();loadStats()}catch(e){console.error(e)}
}

// ===== STATS & XP =====
async function loadStats(){
  try{
    const s=await api('/tracking/stats');
    document.getElementById('dash-streak').textContent=s.currentStreak;
    const pct=Math.min(100,s.todayCompletion||0);
    document.getElementById('dash-pct').textContent=pct+'%';
    const circum=106.8;document.getElementById('dash-ring').style.strokeDashoffset=circum-(circum*pct/100);
    
    // Calculate XP from completed tasks + streak
    let xp=0;
    if(data?.completedTasks){xp+=data.completedTasks.filter(t=>t.completed).length*10}
    xp+=s.currentStreak*5;
    if(s.todayCompletion>=80)xp+=25; // Bonus for 80%+ completion
    if(s.todayCompletion===100)xp+=50; // Perfect day bonus
    
    const lvl=Math.floor(xp/100)+1;
    const lvlXp=xp%100;
    document.getElementById('xp-lvl').textContent=`Lvl ${lvl}`;
    document.getElementById('xp-pts').textContent=`${xp} XP`;
    document.getElementById('xp-bar').style.width=Math.min(100,lvlXp)+'%';
    
    // Quote
    const qIdx=new Date().getDate()%QUOTES.length;
    document.getElementById('quote-txt').textContent=QUOTES[qIdx];
  }catch{}
}

// ===== SCHEDULE =====
let curSched=null;
async function loadSched(){
  try{curSched=await api('/schedules/active');const n=document.getElementById('sched-name');
    if(!curSched||!curSched.items?.length){n.textContent='No schedule set';return}
    n.textContent=curSched.name;
  }catch{}}

function renderTimeline(containerId,showNext=true){
  const list=document.getElementById(containerId);
  if(!curSched||!curSched.items?.length){
    list.innerHTML='<div class="empty"><div class="e-ic">📅</div>No schedule. Tap the banner to set one up.</div>';
    return;
  }
  const done={};data?.completedTasks?.forEach(t=>{done[t.task_id]=t.completed===1});
  const now=new Date();const nowMin=now.getHours()*60+now.getMinutes();
  let nextFound=false,nTime='',nName='';
  
  list.innerHTML=curSched.items.map(item=>{
    const[h,m]=item.time.split(':').map(Number);const iMin=h*60+m;
    let cur=false;if(!nextFound&&iMin>=nowMin){cur=true;nextFound=true;nTime=item.time;nName=item.name}
    const key=`schedule_${item.time}`;const d=done[key];
    return `<div class="tl-item ${cur?'cur':''} ${d?'done':''}">
      <span class="tl-time">${fmtT(item.time)}</span>
      <div class="tl-info"><div class="tl-name ${d?'done':''}">${item.name}</div><div class="tl-desc">${item.description||''}</div></div>
      <div class="tl-check ${d?'done':''}" onclick="toggleH('${key}','${esc(item.name)}',${!d})"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
    </div>`;
  }).join('');
  
  if(showNext){
    document.getElementById('next-time').textContent=nTime?fmtT(nTime):'✓';
    document.getElementById('next-name').textContent=nName||'All done! 🎉';
  }
}

function fmtT(t){const[h]=t.split(':').map(Number);return`${h%12||12}:${t.split(':')[1]} ${h>=12?'PM':'AM'}`}
function esc(s){return s.replace(/'/g,"\\'")}

async function toggleH(key,name,completed){
  try{await api('/tracking/complete-task','POST',{date:day,taskId:key,completed,notes:name});loadAll();toast(completed?'Done! ✓':'Undone','s')}catch(e){toast(e.message,'e')}
}

// ===== TODAY PAGE =====
function loadToday(){
  renderTimeline('timeline',true);
  const cnt=data?.avoidedHabits?.filter(h=>h.avoided).length||0;
  document.getElementById('avoid-ct').textContent=`${cnt}/${data?.avoidedHabits?.length||8}`;
}

// ===== AVOID =====
function loadAvoid(){
  const list=document.getElementById('avoid-grid');if(!data)return;
  const cnt=data.avoidedHabits.filter(h=>h.avoided).length;
  document.getElementById('avoid-ct').textContent=`${cnt}/${data.avoidedHabits.length}`;
  list.innerHTML=data.avoidedHabits.map(h=>`<div class="avoid-it">
    <div class="avoid-ic">🚫</div><div class="avoid-txt"><div class="avoid-n">${h.habit_name}</div>
    <div class="avoid-u">${Array(5).fill(0).map((_,i)=>`<span class="u-dot ${i<h.urge_strength?'f':''}"></span>`).join('')}</div></div>
    <div class="avoid-cb ${h.avoided?'done':''}" onclick="toggleAvoid('${esc(h.habit_name)}',${!h.avoided},${h.urge_strength})"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
  </div>`).join('');
}

async function toggleAvoid(n,av,ur){
  try{await api('/tracking/avoid-habit','POST',{date:day,habitName:n,avoided:av,urgeStrength:av?0:Math.min(5,ur+1)});loadAll();toast(av?'Resisted! 💪':'Noted','s')}catch(e){toast(e.message,'e')}
}

// ===== HABITS =====
function loadHabits(){
  const g=document.getElementById('habits-g');if(!data)return;
  const defs=[{id:'med',name:'Meditate',ic:'🧘'},{id:'ex',name:'Exercise',ic:'💪'},{id:'cold',name:'Cold Shower',ic:'🚿'},{id:'journ',name:'Journal',ic:'📝'},{id:'read',name:'Read',ic:'📖'},{id:'h2o',name:'Water 8x',ic:'💧'},{id:'nat',name:'Nature',ic:'🌳'},{id:'slp',name:'Sleep 10PM',ic:'😴'}];
  const all=[...defs,...data.customHabits];const done={};data.completedTasks.forEach(t=>done[t.task_id]=t.completed===1);
  g.innerHTML=all.map(h=>`<div class="hab-c ${done[h.id]?'done':''}" onclick="toggleH('${h.id}','${esc(h.name)}',${!done[h.id]})"><span class="hab-ic">${h.ic||h.icon}</span><span class="hab-n">${h.name}</span></div>`).join('');
}

// ===== JOURNAL =====
function loadJournal(){
  if(!data?.dailyLog)return;
  document.getElementById('j-txt').value=data.dailyLog.journal||'';
  const m=data.dailyLog.mood,e=data.dailyLog.energy;
  if(m)document.querySelector(`#mood-r button[data-v="${m}"]`)?.classList.add('sel');
  if(e)document.querySelector(`#energy-r button[data-v="${e}"]`)?.classList.add('sel');
}

function setMood(v){
  document.querySelectorAll('#mood-r button').forEach(b=>b.classList.toggle('sel',parseInt(b.dataset.v)===v));
  api('/tracking/mood','POST',{date:day,mood:v}).then(()=>toast('Mood saved','s')).catch(()=>{});}
function setEnergy(v){
  document.querySelectorAll('#energy-r button').forEach(b=>b.classList.toggle('sel',parseInt(b.dataset.v)===v));
  api('/tracking/mood','POST',{date:day,energy:v}).then(()=>toast('Energy saved','s')).catch(()=>{});}
async function saveJournal(){
  try{await api('/tracking/journal','POST',{date:day,journal:document.getElementById('j-txt').value});toast('Journal saved','s')}catch(e){toast(e.message,'e')}
}

// ===== TRADES =====
function loadTrades(){
  const l=document.getElementById('trades-l');
  if(!data?.trades?.length){l.innerHTML='<div class="empty"><div class="e-ic">📈</div>No trades today</div>';return}
  l.innerHTML=data.trades.map(t=>`<div class="trade-c"><div class="trade-top"><span class="trade-p">${t.pair}</span><span class="trade-d ${t.direction}">${t.direction||'—'}</span><span class="trade-pnl ${(t.profit_loss||0)>=0?'p':'n'}">${(t.profit_loss||0)>=0?'+':''}${(t.profit_loss||0).toFixed(2)}</span></div><div class="trade-m"><span>Entry: ${t.entry_price||'-'}</span><span>Exit: ${t.exit_price||'-'}</span><span>${t.emotion||''}</span></div></div>`).join('');
}

// ===== NAV =====
function goPage(p){
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('act',n.dataset.page===p));
  document.querySelectorAll('.page').forEach(n=>n.classList.toggle('act',n.id===`pg-${p}`));
  if(p==='schedule')renderTimeline('sched-tl',false);
}

// ===== TIMER =====
function setTmr(m,el){tmrS=m*60;tmrTot=m*60;updTmr();document.querySelectorAll('.tmr-m').forEach(b=>b.classList.remove('act'));el.classList.add('act')}
function updTmr(){
  const m=Math.floor(tmrS/60),s=tmrS%60;
  document.getElementById('tmr-t').textContent=`${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
  const pct=1-(tmrS/tmrTot);document.getElementById('tmr-fg').style.strokeDashoffset=339.292*(1-pct);
  document.getElementById('tmr-l').textContent=tmrR?'Focusing...':tmrS===tmrTot?'Ready':'Paused';
}
function toggleTmr(){
  if(tmrR){clearInterval(tmr);tmrR=false;document.getElementById('tmr-btn').innerHTML='<span>Resume</span>'}
  else{tmr=setInterval(()=>{if(tmrS>0){tmrS--;updTmr()}else{clearInterval(tmr);tmrR=false;document.getElementById('tmr-btn').innerHTML='<span>Start</span>';toast('Focus complete! 🎉','s');if(Notification.permission==='granted')new Notification('Focus complete!')}},1000);tmrR=true;document.getElementById('tmr-btn').innerHTML='<span>Pause</span>'}
}
function resetTmr(){clearInterval(tmr);tmrR=false;tmrS=tmrTot;updTmr();document.getElementById('tmr-btn').innerHTML='<span>Start</span>'}

// ===== MODALS =====
function openModal(t,html){document.getElementById('modal-t').textContent=t;document.getElementById('modal-b').innerHTML=html;document.getElementById('modal').classList.add('act')}
function closeModal(){document.getElementById('modal').classList.remove('act')}

// SCHEDULE MANAGER
function openScheds(){
  openModal('Schedule','<div id="tpl-c"><p style="color:var(--tx3);font-size:14px">Loading...</p></div>');loadTpls();}
async function loadTpls(){
  try{
    const[tpls,scheds]=await Promise.all([api('/schedules/templates'),api('/schedules')]);
    const act=scheds.find(s=>s.is_active);
    let h='<div style="margin-bottom:12px">';
    tpls.forEach(t=>{const isA=act?.template_key===t.key;
      h+=`<div class="tpl-c ${isA?'act':''}"><div class="tpl-top"><span class="tpl-ic">${t.icon}</span><span class="tpl-n">${t.name}</span></div><div class="tpl-d">${t.description}</div><div class="tpl-m"><span>${t.items.length} items</span>${isA?'<span class="act-bd">● Active</span>':''}</div><div class="tpl-acts"><button class="glow-btn" style="font-size:13px;padding:10px 20px;width:auto" onclick="useTpl(\'${t.key}\')">${isA?'Active':'Use'}</button></div></div>`;
    });
    h+='</div>';
    h+=`<div style="border-top:1px solid var(--bd);padding-top:14px"><div class="pg-head"><h3 style="font-size:15px">Custom</h3><button class="icn" onclick="openCreateSched()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button></div>`;
    if(scheds.length){
      scheds.forEach(s=>{const isA=s.is_active;
        h+=`<div class="tpl-c ${isA?'act':''}" style="margin-bottom:6px"><div class="tpl-top"><span class="tpl-ic">${isA?'📅':'📋'}</span><span class="tpl-n">${s.name}</span></div><div class="tpl-acts">${isA?'<span style="color:var(--gr);font-size:12px;font-weight:600">● Active</span>':`<button class="ghost-btn" style="font-size:12px;padding:6px 14px" onclick="actSched('${s.id}')">Activate</button>`}<button class="ghost-btn" style="font-size:12px;padding:6px 14px;color:var(--rd)" onclick="delSched('${s.id}','${esc(s.name)}')">×</button></div></div>`;
      });
    }else{h+='<p style="color:var(--tx4);font-size:13px;text-align:center;padding:12px">No custom schedules</p>'}
    h+='</div>';
    document.getElementById('tpl-c').innerHTML=h;
  }catch{e=>document.getElementById('tpl-c').innerHTML='<p style="color:var(--rd)">Error</p>'}
}

async function useTpl(k){try{await api('/schedules/from-template','POST',{templateKey:k});closeModal();loadAll();toast('Schedule activated!','s')}catch(e){toast(e.message,'e')}}
async function actSched(id){try{await api(`/schedules/${id}/activate`,'PUT');closeModal();loadAll();toast('Activated!','s')}catch(e){toast(e.message,'e')}}
async function delSched(id,nm){if(!confirm(`Delete "${nm}"?`))return;try{await api(`/schedules/${id}`,'DELETE');closeModal();loadTpls();loadAll();toast('Deleted','s')}catch(e){toast(e.message,'e')}}

function openCreateSched(){
  openModal('Create Schedule',`
    <label>Name</label><input type="text" id="cs-n" placeholder="My Schedule">
    <label>Activities</label><div class="ed-r" id="cs-ed"><div class="ed-row"><input type="time" value="06:00"><input type="text" placeholder="Activity"><button class="rm-btn" onclick="this.parentElement.remove()">×</button></div><div class="ed-row"><input type="time" value="07:00"><input type="text" placeholder="Activity"><button class="rm-btn" onclick="this.parentElement.remove()">×</button></div></div>
    <button class="ghost-btn" style="width:100%;margin:12px 0" onclick="addCS()">+ Add</button>
    <button class="glow-btn" onclick="saveCS()"><span>Save</span></button>
  `);
}
function addCS(){const ed=document.getElementById('cs-ed');const r=document.createElement('div');r.className='ed-row';r.innerHTML='<input type="time" value="08:00"><input type="text" placeholder="Activity"><button class="rm-btn" onclick="this.parentElement.remove()">×</button>';ed.appendChild(r)}
async function saveCS(){
  const n=document.getElementById('cs-n').value.trim();if(!n){toast('Enter a name','e');return}
  const items=[];document.querySelectorAll('#cs-ed .ed-row').forEach(r=>{const t=r.querySelector('input[type="time"]').value,na=r.querySelector('input[type="text"]').value;if(t&&na)items.push({time:t,name:na,description:'',category:'custom'})});
  if(!items.length){toast('Add at least one activity','e');return}
  try{await api('/schedules','POST',{name:n,items});closeModal();loadAll();toast('Created!','s')}catch(e){toast(e.message,'e')}
}

// ADD HABIT
function openAddHabit(){
  openModal('Add Habit','<label>Name</label><input type="text" id="ah-n" placeholder="e.g., No sugar"><label>Icon</label><input type="text" id="ah-ic" value="✓" maxlength="4"><button class="glow-btn" onclick="addHabit()"><span>Add</span></button>');
}
async function addHabit(){const n=document.getElementById('ah-n').value.trim(),i=document.getElementById('ah-ic').value||'✓';if(!n){toast('Enter name','e');return}try{await api('/tracking/custom-habit','POST',{name:n,icon:i});closeModal();loadAll();toast('Habit added!','s')}catch(e){toast(e.message,'e')}}

// ADD TRADE
function openAddTrade(){
  openModal('Log Trade',`
    <label>Pair</label><select id="at-p"><option>XAUUSD</option><option>EURUSD</option><option>GBPUSD</option><option>USDJPY</option><option>BTCUSD</option><option>ETHUSD</option><option>OTHER</option></select>
    <label>Direction</label><select id="at-d"><option value="buy">Buy (Long)</option><option value="sell">Sell (Short)</option></select>
    <label>Entry</label><input type="number" id="at-en" step="any" placeholder="0.00">
    <label>Exit</label><input type="number" id="at-ex" step="any" placeholder="0.00">
    <label>P/L ($)</label><input type="number" id="at-pnl" step="any" placeholder="0.00">
    <label>Emotion</label><select id="at-em"><option value="">Select...</option><option>Confident</option><option>Calm</option><option>FOMO</option><option>Fearful</option><option>Greedy</option><option>Revenge</option><option>Neutral</option></select>
    <label>Notes</label><textarea id="at-nt" rows="2" placeholder="What happened..."></textarea>
    <button class="glow-btn" onclick="saveTrade()"><span>Save</span></button>
  `);
}
async function saveTrade(){
  const t={date:day,pair:document.getElementById('at-p').value,direction:document.getElementById('at-d').value,
    entryPrice:parseFloat(document.getElementById('at-en').value)||null,exitPrice:parseFloat(document.getElementById('at-ex').value)||null,
    profitLoss:parseFloat(document.getElementById('at-pnl').value)||null,emotion:document.getElementById('at-em').value,notes:document.getElementById('at-nt').value};
  try{await api('/tracking/trading','POST',t);closeModal();loadAll();toast('Trade logged!','s')}catch(e){toast(e.message,'e')}
}

// STATS MODAL
function showStats(){
  api('/tracking/stats').then(s=>{
    openModal('Stats',`
      <div style="text-align:center;padding:24px 0">
        <div style="font-size:56px;margin-bottom:8px">🔥</div>
        <div style="font-size:44px;font-weight:900;background:linear-gradient(135deg,var(--yw),var(--rd));-webkit-background-clip:text;-webkit-text-fill-color:transparent">${s.currentStreak}</div>
        <div style="color:var(--tx2);font-size:14px">Day Streak</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div style="text-align:center;padding:16px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:24px;font-weight:800">${s.totalDays}</div><div style="font-size:10px;color:var(--tx3)">Total Days</div></div>
        <div style="text-align:center;padding:16px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:24px;font-weight:800;color:var(--ac)">${s.todayCompletion}%</div><div style="font-size:10px;color:var(--tx3)">Today</div></div>
        <div style="text-align:center;padding:16px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:24px;font-weight:800">${s.trading?.totalTrades||0}</div><div style="font-size:10px;color:var(--tx3)">Trades</div></div>
        <div style="text-align:center;padding:16px;background:var(--bg);border-radius:var(--rs)"><div style="font-size:24px;font-weight:800;color:${(s.trading?.totalPnL||0)>=0?'var(--gr)':'var(--rd)'}">$${(s.trading?.totalPnL||0).toFixed(0)}</div><div style="font-size:10px;color:var(--tx3)">P&L</div></div>
      </div>
    `);
  });
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded',()=>{
  const p=new URLSearchParams(location.search),ot=p.get('token'),ou=p.get('user');
  if(ot&&ou){token=ot;try{usr=JSON.parse(decodeURIComponent(ou))}catch{}localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(usr));history.replaceState({},'','/');enterApp()}
  else{const st=localStorage.getItem('token'),su=localStorage.getItem('user');if(st&&su){token=st;try{usr=JSON.parse(su)}catch{}enterApp()}}
  if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();
  refreshDate();updTmr();
});
