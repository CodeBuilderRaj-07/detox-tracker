/* ========== STATE ========== */
const API='/api';
let token=null,user=null,today=new Date().toISOString().split('T')[0],
    data=null,timer=null,timerSec=25*60,timerRunning=false,totalTimerSec=25*60;

/* ========== API ========== */
async function api(ep,method='GET',body=null){
    const h={'Content-Type':'application/json'};
    if(token)h['Authorization']=`Bearer ${token}`;
    const r=await fetch(`${API}${ep}`,{method,headers:h,body:body?JSON.stringify(body):null});
    const txt=await r.text();let json;try{json=JSON.parse(txt)}catch{json={error:txt||'Error'}}
    if(!r.ok){
        if(r.status===401){token=null;user=null;localStorage.removeItem('token');localStorage.removeItem('user');location.reload()}
        throw new Error(json.error||`Error ${r.status}`);
    }
    return json;
}

/* ========== TOAST ========== */
function toast(msg,type='info'){
    const c=document.getElementById('toast-container');
    const t=document.createElement('div');t.className=`toast ${type}`;
    t.innerHTML=`<span>${msg}</span>`;c.appendChild(t);
    setTimeout(()=>{t.style.opacity='0';t.style.transform='translateX(40px)';setTimeout(()=>t.remove(),300)},3000);
}

/* ========== AUTH TABS ========== */
function switchAuthTab(tab){
    document.querySelectorAll('.auth-tab').forEach((t,i)=>{
        t.classList.toggle('active',(tab==='login'?i===0:i===1));
    });
    document.getElementById('login-view').classList.toggle('active',tab==='login');
    document.getElementById('register-view').classList.toggle('active',tab==='register');
    document.getElementById('auth-error').textContent='';
}

async function doLogin(){
    const email=document.getElementById('login-email').value.trim();
    const pass=document.getElementById('login-password').value;
    const err=document.getElementById('auth-error');
    err.textContent='';
    if(!email||!pass){err.textContent='Fill in all fields';return}
    try{
        const d=await api('/auth/login','POST',{email,password:pass});
        token=d.token;user=d.user;
        localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(user));
        enterApp();
    }catch(e){err.textContent=e.message}
}

async function doRegister(){
    const u=document.getElementById('reg-username').value.trim();
    const e=document.getElementById('reg-email').value.trim();
    const p=document.getElementById('reg-password').value;
    const err=document.getElementById('auth-error');
    err.textContent='';
    if(!u||!e||!p){err.textContent='Fill in all fields';return}
    if(p.length<6){err.textContent='Password must be 6+ characters';return}
    try{
        const d=await api('/auth/register','POST',{username:u,email:e,password:p});
        token=d.token;user=d.user;
        localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(user));
        enterApp();
    }catch(e){err.textContent=e.message}
}

function doLogout(){
    token=null;user=null;localStorage.removeItem('token');localStorage.removeItem('user');
    document.getElementById('app-screen').classList.remove('active');
    document.getElementById('auth-screen').classList.add('active');
}

async function enterApp(){
    try{await api('/auth/me')}
    catch{token=null;user=null;localStorage.removeItem('token');localStorage.removeItem('user');toast('Session expired','error');return}
    document.getElementById('auth-screen').classList.remove('active');
    document.getElementById('app-screen').classList.add('active');
    document.getElementById('display-name').textContent=user.username||'User';
    document.getElementById('avatar').textContent=(user.username||'U')[0].toUpperCase();
    greet();loadAll();
}

function greet(){
    const h=new Date().getHours();
    document.getElementById('greeting').textContent=h<12?'Good morning':h<17?'Good afternoon':'Good evening';
}

/* ========== DATE ========== */
function shiftDate(d){const dt=new Date(today);dt.setDate(dt.getDate()+d);today=dt.toISOString().split('T')[0];refreshDate();loadAll()}
function refreshDate(){
    const now=new Date().toISOString().split('T')[0];
    document.getElementById('date-day').textContent=today===now?'Today':new Date(today+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'});
    document.getElementById('date-full').textContent=new Date(today+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
}

/* ========== LOAD ALL ========== */
async function loadAll(){
    try{
        data=await api(`/tracking/daily/${today}`);
        await loadSchedule();renderHabits();renderAvoid();renderTrades();loadJournal();loadStats();
    }catch(e){console.error(e)}
}

/* ========== SCHEDULE ========== */
async function loadSchedule(){
    try{
        const sched=await api('/schedules/active');
        const nameEl=document.getElementById('active-sched-name');
        const list=document.getElementById('schedule-list');
        if(!sched||!sched.items?.length){
            nameEl.textContent='Set up your schedule';
            list.innerHTML=`<div class="empty-state"><div class="empty-icon">📅</div><div class="empty-text"><strong>No schedule active</strong><br>Tap the banner above to choose a template</div></div>`;
            return;
        }
        nameEl.textContent=sched.name;
        const done={};data?.completedTasks?.forEach(t=>{done[t.task_id]=t.completed===1});
        const now=new Date();const nowMin=now.getHours()*60+now.getMinutes();
        let currentFound=false;
        list.innerHTML=sched.items.map((item,i)=>{
            const [h,m]=item.time.split(':').map(Number);const itemMin=h*60+m;
            const isPast=itemMin<nowMin;
            let isCurrent=false;
            if(!currentFound&&itemMin>=nowMin){isCurrent=true;currentFound=true}
            const key=`schedule_${item.time}`;const d=done[key];
            return `<div class="sched-item ${isCurrent?'current':''} ${d?'done':''}">
                <span class="sched-time">${fmtTime(item.time)}</span>
                <div class="sched-info"><div class="sched-name ${d?'done':''}">${item.name}</div><div class="sched-desc">${item.description||''}</div></div>
                <div class="sched-check ${d?'checked':''}" onclick="toggleTask('${key}','${esc(item.name)}',${!d})"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
            </div>`;
        }).join('');
    }catch(e){console.error(e)}
}

function fmtTime(t){const[h,m]=t.split(':').map(Number);return`${h%12||12}:${m.toString().padStart(2,'0')}`}
function esc(s){return s.replace(/'/g,"\\'")}

async function toggleTask(key,name,completed){
    try{await api('/tracking/complete-task','POST',{date:today,taskId:key,completed,notes:name});loadAll();toast(completed?'Completed!':'Uncompleted','success')}catch(e){toast(e.message,'error')}
}

/* ========== HABITS ========== */
function renderHabits(){
    const grid=document.getElementById('habits-grid');if(!data)return;
    const defs=[{id:'meditation',name:'Meditate',icon:'🧘'},{id:'exercise',name:'Exercise',icon:'💪'},{id:'cold_shower',name:'Cold Shower',icon:'🚿'},{id:'journal_h',name:'Journal',icon:'📝'},{id:'read',name:'Read',icon:'📖'},{id:'water',name:'Water 8x',icon:'💧'},{id:'nature',name:'Nature',icon:'🌳'},{id:'sleep',name:'Sleep 10PM',icon:'😴'}];
    const all=[...defs,...data.customHabits];
    const done={};data.completedTasks.forEach(t=>done[t.task_id]=t.completed===1);
    grid.innerHTML=all.map(h=>`<div class="habit-card ${done[h.id]?'done':''}" onclick="toggleTask('${h.id}','${esc(h.name)}',${!done[h.id]})"><span class="habit-icon">${h.icon}</span><span class="habit-name">${h.name}</span></div>`).join('');
}

/* ========== TIMER ========== */
function setTimerMode(m,el){
    timerSec=m*60;totalTimerSec=m*60;updateTimerUI();
    document.querySelectorAll('.timer-mode').forEach(b=>b.classList.remove('active'));
    el.classList.add('active');
}

function updateTimerUI(){
    const m=Math.floor(timerSec/60),s=timerSec%60;
    document.getElementById('timer-display').textContent=`${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
    const pct=1-(timerSec/totalTimerSec);
    document.getElementById('timer-fill').style.strokeDashoffset=339.292*(1-pct);
    document.getElementById('timer-label').textContent=timerRunning?'Focusing...':'Focus';
}

function toggleTimer(){
    if(timerRunning){clearInterval(timer);timerRunning=false;document.getElementById('timer-btn').textContent='Resume'}
    else{timer=setInterval(()=>{if(timerSec>0){timerSec--;updateTimerUI()}else{clearInterval(timer);timerRunning=false;document.getElementById('timer-btn').textContent='Start';toast('Focus session complete! 🎉','success');if(Notification.permission==='granted')new Notification('Focus complete!')}},1000);timerRunning=true;document.getElementById('timer-btn').textContent='Pause'}
}

function resetTimer(){clearInterval(timer);timerRunning=false;timerSec=totalTimerSec;updateTimerUI();document.getElementById('timer-btn').textContent='Start'}

/* ========== AVOID ========== */
function renderAvoid(){
    const list=document.getElementById('avoid-list');if(!data)return;
    const avoided=data.avoidedHabits.filter(h=>h.avoided).length;
    document.getElementById('avoid-counter').textContent=`${avoided}/${data.avoidedHabits.length}`;
    list.innerHTML=data.avoidedHabits.map(h=>`<div class="avoid-item">
        <div class="avoid-icon-box">🚫</div>
        <div class="avoid-info"><div class="avoid-name">${h.habit_name}</div><div class="avoid-urge">${Array(5).fill(0).map((_,i)=>`<span class="urge-dot ${i<h.urge_strength?'filled':''}"></span>`).join('')} urge</div></div>
        <div class="avoid-btn ${h.avoided?'checked':''}" onclick="toggleAvoid('${esc(h.habit_name)}',${!h.avoided},${h.urge_strength})"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></div>
    </div>`).join('');
}

async function toggleAvoid(name,avoided,urge){
    try{await api('/tracking/avoid-habit','POST',{date:today,habitName:name,avoided,urgeStrength:avoided?0:Math.min(5,urge+1)});loadAll();toast(avoided?'Resisted! 💪':'Urge noted','success')}catch(e){toast(e.message,'error')}
}

/* ========== MOOD ========== */
function setMood(v){
    document.querySelectorAll('#mood-row button').forEach(b=>b.classList.toggle('selected',parseInt(b.dataset.val)===v));
    api('/tracking/mood','POST',{date:today,mood:v}).then(()=>toast('Mood saved','success')).catch(()=>{});
}
function setEnergy(v){
    document.querySelectorAll('#energy-row button').forEach(b=>b.classList.toggle('selected',parseInt(b.dataset.val)===v));
    api('/tracking/mood','POST',{date:today,energy:v}).then(()=>toast('Energy saved','success')).catch(()=>{});
}
function loadJournal(){
    if(!data?.dailyLog)return;
    document.getElementById('journal-input').value=data.dailyLog.journal||'';
    const m=data.dailyLog.mood,e=data.dailyLog.energy;
    if(m)document.querySelector(`#mood-row button[data-val="${m}"]`)?.classList.add('selected');
    if(e)document.querySelector(`#energy-row button[data-val="${e}"]`)?.classList.add('selected');
}
async function saveJournal(){
    try{await api('/tracking/journal','POST',{date:today,journal:document.getElementById('journal-input').value});toast('Journal saved','success')}catch(e){toast(e.message,'error')}
}

/* ========== TRADES ========== */
function renderTrades(){
    const list=document.getElementById('trades-list');
    if(!data?.trades?.length){list.innerHTML=`<div class="empty-state"><div class="empty-icon">📈</div><div class="empty-text">No trades logged today</div></div>`;return}
    list.innerHTML=data.trades.map(t=>`<div class="trade-card">
        <div class="trade-top"><span class="trade-pair">${t.pair}</span><span class="trade-badge ${t.direction}">${t.direction||'—'}</span><span class="trade-pnl ${(t.profit_loss||0)>=0?'pos':'neg'}">${(t.profit_loss||0)>=0?'+':''}${(t.profit_loss||0).toFixed(2)}</span></div>
        <div class="trade-meta"><span>Entry: ${t.entry_price||'-'}</span><span>Exit: ${t.exit_price||'-'}</span><span>${t.emotion||''}</span></div>
    </div>`).join('');
}

/* ========== STATS ========== */
async function loadStats(){
    try{const s=await api('/tracking/stats');
        document.getElementById('s-streak').textContent=s.currentStreak;
        document.getElementById('s-done').textContent=s.todayCompletion+'%';
        const moods=['—','😫','😔','😐','🙂','😊'];document.getElementById('s-mood').textContent=moods[s.moodAverage]||'—';
        document.getElementById('s-pnl').textContent='$'+(s.trading?.totalPnL||0).toFixed(0);
    }catch{}
}

/* ========== MODALS ========== */
function openModal(title,html){
    document.getElementById('modal-title').textContent=title;
    document.getElementById('modal-body').innerHTML=html;
    document.getElementById('modal-backdrop').classList.add('active');
}
function closeModal(){document.getElementById('modal-backdrop').classList.remove('active')}

/* Schedule Manager */
function openSchedules(){
    openModal('Schedules','<div id="tpl-container"><p style="color:var(--text3);font-size:14px">Loading...</p></div>');
    loadSchedules();
}
async function loadSchedules(){
    try{
        const[tpls,scheds]=await Promise.all([api('/schedules/templates'),api('/schedules')]);
        const active=scheds.find(s=>s.is_active);
        let h='<div style="margin-bottom:16px">';
        tpls.forEach(t=>{
            const isA=active?.template_key===t.key;
            h+=`<div class="tpl-card ${isA?'active':''}">
                <div class="tpl-top"><span class="tpl-icon">${t.icon}</span><span class="tpl-name">${t.name}</span></div>
                <div class="tpl-desc">${t.description}</div>
                <div class="tpl-meta"><span>${t.items.length} activities</span>${isA?'<span class="active-badge">● Active</span>':''}</div>
                <div class="tpl-actions"><button class="btn-primary" style="font-size:13px;padding:10px 20px" onclick="useTpl('${t.key}')">${isA?'Active':'Use'}</button></div>
            </div>`;
        });
        h+='</div>';
        h+=`<div style="border-top:1px solid var(--border);padding-top:16px;margin-top:8px"><div class="panel-header"><h2 style="font-size:15px">Your Schedules</h2><button class="add-btn" onclick="openCreateSched()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button></div>`;
        if(scheds.length){
            scheds.forEach(s=>{
                h+=`<div class="tpl-card ${s.is_active?'active':''}" style="margin-bottom:8px">
                    <div class="tpl-top"><span class="tpl-icon">${s.is_active?'📅':'📋'}</span><span class="tpl-name">${s.name}</span></div>
                    <div class="tpl-actions">${s.is_active?'<span style="color:var(--green);font-size:12px;font-weight:600">● Active</span>':`<button class="btn-ghost" style="font-size:12px;padding:6px 14px" onclick="activateSched('${s.id}')">Activate</button>`}<button class="btn-ghost" style="font-size:12px;padding:6px 14px;color:var(--red)" onclick="delSched('${s.id}','${esc(s.name)}')">Delete</button></div>
                </div>`;
            });
        }else{h+='<p style="color:var(--text4);font-size:13px;text-align:center;padding:16px">No custom schedules</p>'}
        h+='</div>';
        document.getElementById('tpl-container').innerHTML=h;
    }catch(e){document.getElementById('tpl-container').innerHTML='<p style="color:var(--red)">Error loading</p>'}
}

async function useTpl(key){
    try{await api('/schedules/from-template','POST',{templateKey:key});closeModal();loadAll();toast('Schedule activated!','success')}catch(e){toast(e.message,'error')}
}
async function activateSched(id){
    try{await api(`/schedules/${id}/activate`,'PUT');closeModal();loadAll();toast('Activated!','success')}catch(e){toast(e.message,'error')}
}
async function delSched(id,name){
    if(!confirm(`Delete "${name}"?`))return;
    try{await api(`/schedules/${id}`,'DELETE');closeModal();loadSchedules();loadAll();toast('Deleted','success')}catch(e){toast(e.message,'error')}
}

function openCreateSched(){
    openModal('Create Schedule',`
        <label>Schedule Name</label><input type="text" id="cs-name" placeholder="My Schedule">
        <label>Activities</label>
        <div class="sched-editor" id="cs-editor">
            <div class="sched-row"><input type="time" value="06:00"><input type="text" placeholder="Activity name"><button class="del-btn" onclick="this.parentElement.remove()">×</button></div>
            <div class="sched-row"><input type="time" value="07:00"><input type="text" placeholder="Activity name"><button class="del-btn" onclick="this.parentElement.remove()">×</button></div>
        </div>
        <button class="btn-ghost" style="width:100%;margin:12px 0" onclick="addCSRow()">+ Add Activity</button>
        <button class="btn-primary" style="width:100%" onclick="saveCS()">Save</button>
    `);
}
function addCSRow(){
    const ed=document.getElementById('cs-editor');
    const r=document.createElement('div');r.className='sched-row';
    r.innerHTML='<input type="time" value="08:00"><input type="text" placeholder="Activity name"><button class="del-btn" onclick="this.parentElement.remove()">×</button>';
    ed.appendChild(r);
}
async function saveCS(){
    const name=document.getElementById('cs-name').value.trim();
    if(!name){toast('Enter a name','error');return}
    const items=[];document.querySelectorAll('#cs-editor .sched-row').forEach(r=>{
        const t=r.querySelector('input[type="time"]').value;const n=r.querySelector('input[type="text"]').value;
        if(t&&n)items.push({time:t,name:n,description:'',category:'custom'});
    });
    if(!items.length){toast('Add at least one activity','error');return}
    try{await api('/schedules','POST',{name,items});closeModal();loadAll();toast('Schedule created!','success')}catch(e){toast(e.message,'error')}
}

/* Add Habit */
function openAddHabit(){
    openModal('Add Habit',`
        <label>Name</label><input type="text" id="ah-name" placeholder="e.g., No sugar">
        <label>Icon</label><input type="text" id="ah-icon" value="✓" maxlength="4">
        <button class="btn-primary" style="width:100%" onclick="addHabit()">Add</button>
    `);
}
async function addHabit(){
    const name=document.getElementById('ah-name').value.trim();const icon=document.getElementById('ah-icon').value||'✓';
    if(!name){toast('Enter name','error');return}
    try{await api('/tracking/custom-habit','POST',{name,icon});closeModal();loadAll();toast('Habit added!','success')}catch(e){toast(e.message,'error')}
}

/* Add Trade */
function openAddTrade(){
    openModal('Log Trade',`
        <label>Pair</label><select id="at-pair"><option>XAUUSD</option><option>EURUSD</option><option>GBPUSD</option><option>USDJPY</option><option>BTCUSD</option><option>ETHUSD</option><option>OTHER</option></select>
        <label>Direction</label><select id="at-dir"><option value="buy">Buy (Long)</option><option value="sell">Sell (Short)</option></select>
        <label>Entry Price</label><input type="number" id="at-entry" step="any" placeholder="0.00">
        <label>Exit Price</label><input type="number" id="at-exit" step="any" placeholder="0.00">
        <label>Profit/Loss ($)</label><input type="number" id="at-pnl" step="any" placeholder="0.00">
        <label>Emotion</label><select id="at-emo"><option value="">Select...</option><option>Confident</option><option>Calm</option><option>FOMO</option><option>Fearful</option><option>Greedy</option><option>Revenge</option><option>Neutral</option></select>
        <label>Notes</label><textarea id="at-notes" rows="2" placeholder="What happened..."></textarea>
        <button class="btn-primary" style="width:100%" onclick="saveTrade()">Save</button>
    `);
}
async function saveTrade(){
    const t={date:today,pair:document.getElementById('at-pair').value,direction:document.getElementById('at-dir').value,
        entryPrice:parseFloat(document.getElementById('at-entry').value)||null,exitPrice:parseFloat(document.getElementById('at-exit').value)||null,
        profitLoss:parseFloat(document.getElementById('at-pnl').value)||null,emotion:document.getElementById('at-emo').value,notes:document.getElementById('at-notes').value};
    try{await api('/tracking/trading','POST',t);closeModal();loadAll();toast('Trade logged!','success')}catch(e){toast(e.message,'error')}
}

/* Stats */
function openStats(){
    api('/tracking/stats').then(s=>{
        openModal('Your Stats',`
            <div style="text-align:center;padding:20px 0">
                <div style="font-size:56px;margin-bottom:8px">🔥</div>
                <div style="font-size:48px;font-weight:900;background:linear-gradient(135deg,var(--yellow),var(--red));-webkit-background-clip:text;-webkit-text-fill-color:transparent">${s.currentStreak}</div>
                <div style="color:var(--text2);font-size:14px;font-weight:500">Day Streak</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                <div style="text-align:center;padding:18px;background:var(--bg);border-radius:var(--r)"><div style="font-size:28px;font-weight:800">${s.totalDays}</div><div style="font-size:11px;color:var(--text3)">Total Days</div></div>
                <div style="text-align:center;padding:18px;background:var(--bg);border-radius:var(--r)"><div style="font-size:28px;font-weight:800;color:var(--accent)">${s.todayCompletion}%</div><div style="font-size:11px;color:var(--text3)">Today</div></div>
                <div style="text-align:center;padding:18px;background:var(--bg);border-radius:var(--r)"><div style="font-size:28px;font-weight:800">${s.trading?.totalTrades||0}</div><div style="font-size:11px;color:var(--text3)">Trades</div></div>
                <div style="text-align:center;padding:18px;background:var(--bg);border-radius:var(--r)"><div style="font-size:28px;font-weight:800;color:${(s.trading?.totalPnL||0)>=0?'var(--green)':'var(--red)'}">$${(s.trading?.totalPnL||0).toFixed(0)}</div><div style="font-size:11px;color:var(--text3)">P&L</div></div>
            </div>
        `);
    });
}

/* ========== TABS ========== */
function switchTab(tab){
    document.querySelectorAll('.tab-item').forEach(t=>t.classList.toggle('active',t.dataset.tab===tab));
    document.querySelectorAll('.tab-panel').forEach(p=>p.classList.toggle('active',p.id===`tab-${tab}`));
}

/* ========== INIT ========== */
document.addEventListener('DOMContentLoaded',()=>{
    const p=new URLSearchParams(location.search);
    const ot=p.get('token'),ou=p.get('user');
    if(ot&&ou){
        token=ot;try{user=JSON.parse(decodeURIComponent(ou))}catch{user={username:'User'}}
        localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(user));
        history.replaceState({},'',/);enterApp();
    }else{
        const st=localStorage.getItem('token'),su=localStorage.getItem('user');
        if(st&&su){token=st;try{user=JSON.parse(su)}catch{user={username:'User'}};enterApp()}
    }
    if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();
    refreshDate();updateTimerUI();
});
