
(() => {
  'use strict';

  const APP_VERSION = '0.98';
  const STORAGE_VERSION = '0.98';
  const DB_KEY = 'dailyBrrr:v0.98';
  const OLD_KEYS = ['dailyBrrr:v0.97','dailyBrrr:v0.96','dailyBrrr:v0.95','dailyBrrr:v0.9.2','dailyBrrr:v0.9.1','dailyBrrr:v0.9','dailyBrrr:v0.8','dailyBrrr:v0.7','dailyBrrr:v0.62','dailyBrrr:v0.61','dailyBrrr:v0.6','dailyBrrr:v0.5','dailyBrrr:v0.2'];
  const DAY_MS = 86400000;
  const CATEGORIES = ['werk','hobby','muziek','ableton','coding','gezondheid','rust','administratie','projecten','life'];
  const PRIORITIES = ['low','normal','high','ritual'];
  const RECURRENCES = ['none','daily','weekdays','weekly'];
  const PROJECT_STATUSES = ['idea','active','paused','polish','done','archived'];
  const SCORE_KEYS = ['energy','focus','motivation','creativity','stress'];
  const DEFAULT_TASK_TEMPLATES = [
    {name:'Studio avond', category:'muziek', priority:'high', title:'Studio avond: 45 min muziek maken', subtasks:['Ableton openen','1 concreet doel kiezen','export/notitie maken']},
    {name:'Coding sprint', category:'coding', priority:'high', title:'Coding sprint: 1 feature vooruit', subtasks:['scope kiezen','bouwen','kort testen','build note schrijven']},
    {name:'Minimum day', category:'life', priority:'normal', title:'Minimum day: 1 kleine stap', subtasks:['5 min hobby','1 taak afvinken','dag kort afsluiten']},
    {name:'Rust reset', category:'rust', priority:'normal', title:'Rust reset: chaos verlagen', subtasks:['scherm pauze','ruimte kort opruimen','volgende mini-stap kiezen']},
    {name:'Admin cleanup', category:'administratie', priority:'normal', title:'Administratie blok', subtasks:['lijst openen','1 item afwerken','volgende actie parkeren']}
  ];
  const DEFAULT_HABIT_TEMPLATES = [
    {title:'5 minuten hobby', category:'hobby', minimum:'5 minuten telt'},
    {title:'Dag plannen', category:'life', minimum:'1 focus-taak kiezen'},
    {title:'Project 1 stap vooruit', category:'projecten', minimum:'1 kleine backlog-stap'},
    {title:'Ableton openen', category:'muziek', minimum:'alleen openen telt'},
    {title:'Rustmoment nemen', category:'rust', minimum:'3 minuten pauze'},
    {title:'Minder doomscrollen', category:'discipline', minimum:'1 keer bewust stoppen'}
  ];
  const DEFAULT_HABITS = [
    ['Meer met hobby’s bezig zijn','hobby','5 minuten telt'],['Iets creatiefs doen','muziek','1 kleine creatieve actie'],['Project 1 stap vooruit helpen','projecten','1 backlog-item bekijken'],['Dag kort plannen','life','1 focus-taak kiezen'],['Rustmoment nemen','rust','3 minuten pauze'],['Minder doomscrollen','discipline','1 bewuste stop']
  ];
  const DEFAULT_PROJECTS = ['Daily Brrr','ClipLauncher','Kick Synth','Ableton / muziek','Sonic Grimoire'];

  const els = {};
  let state = loadState();
  let undoStack = [];
  let currentScreen = 'today';
  let weekStart = startOfWeek(todayKey());
  let selectedDate = todayKey();
  let selectedHabitId = null;
  let selectedProjectId = null;
  let pendingImport = null;
  let fabOpen = false;
  let lastError = null;
  let renderCycle = 0;
  let deferredInstallPrompt = null;
  let installEventSeen = false;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    cacheEls();
    assertEls();
    bindInstallEvents();
    applyUiPrefs();
    seedStaticOptions();
    bindEvents();
    ensureRecurringTasksForRange(addDays(todayKey(), -14), addDays(todayKey(), 42), true);
    if (!selectedProjectId && state.projects.find(p=>!p.archived)) selectedProjectId = state.projects.find(p=>!p.archived).id;
    if (!selectedHabitId && activeHabits()[0]) selectedHabitId = activeHabits()[0].id;
    setInitialValues();
    applyInitialScreenFromUrl();
    renderAll();
    registerServiceWorker();
  }

  function cacheEls(){
    const ids = ['screenTitle','appStatus','autosaveStatus','compactToggle','undoButton','toast','fabButton','fabMenu','levelOrb','gamePanel','dailyQuestPanel','ritualPanel','todayDate','todayFocus','todayStats','todayTasks','todayHabits','todayBuilt','todayPrompt','focusTaskList','chaosPanel','todayFreePanel','weekLabel','weekGrid','weekPrev','weekNext','weekToday','jumpDate','jumpDateButton','taskForm','taskTitle','taskDate','taskCategory','taskPriority','taskStatus','taskRecurrence','taskTemplate','taskSubtasks','taskIsFocus','taskTemplateButtons','taskList','plannerFilterDate','plannerFilterStatus','plannerFilterCategory','showTodayTasks','showAllTasks','habitForm','habitTitle','habitCategory','habitMinimum','habitFocusWeek','habitList','habitDetail','habitTemplateButtons','missedHabitPanel','projectForm','projectNameNew','projectDomain','projectStatusNew','projectGoalNew','projectList','projectDetail','projectGoalForm','projectGoalTitle','backlogForm','backlogTitle','backlogPriority','projectLogForm','projectLogDate','projectLogProject','projectLogType','projectLogDuration','projectLogState','projectLogOutput','projectLogNote','projectLogList','projectNameList','workSchedulePanel','workScheduleForm','workWeekLabel','workScheduleStatus','workQuickWeekdays','workQuickEveryDay','workQuickClear','workHoursGrid','checkinGatePanel','checkinPanel','checkinForm','checkinDate','moodLabel','energyRange','focusRange','motivationRange','creativityRange','stressRange','energyValue','focusValue','motivationValue','creativityValue','stressValue','checkinNote','saveCheckinButton','dashboardLayoutMode','dashboardSummary','dashboardDynamic','globalSearch','searchCategory','searchProject','searchDate','searchResults','clearSearch','exportJson','copyJson','exportCsvTasks','exportCsvHabits','exportCsvProjects','importFile','importPreview','diagnosticsPanel','applyImport','cancelImport','repairData','generateTestData','resetData','storageInfo','installInfo','installGuidePanel','installAppButton','copyAppUrl','forceUpdateApp','clearPwaCache','trashList','clearTrash'];
    ids.forEach(id=>els[id]=document.getElementById(id));
  }
  function assertEls(){const missing=Object.entries(els).filter(([,e])=>!e).map(([k])=>k); if(missing.length) throw new Error('Ontbrekende HTML-ID’s: '+missing.join(', '));}

  function seedStaticOptions(){
    fillSelect(els.taskCategory,CATEGORIES); fillSelect(els.taskPriority,PRIORITIES); fillSelect(els.taskStatus,['open','doing','done']); fillSelect(els.taskRecurrence,RECURRENCES);
    fillSelect(els.taskTemplate,['none',...state.taskTemplates.map(t=>t.id)], v=>v==='none'?'Geen template':templateName(v));
    fillSelect(els.plannerFilterStatus,['all','open','doing','done']); fillSelect(els.plannerFilterCategory,['all',...CATEGORIES], v=>v==='all'?'Alle categorieën':label(v));
    fillSelect(els.habitCategory,['hobby','muziek','coding','gezondheid','rust','discipline','projecten','life']);
    fillSelect(els.projectDomain,['hobby','muziek','coding','werk','life']); fillSelect(els.projectStatusNew,PROJECT_STATUSES);
    fillSelect(els.backlogPriority,PRIORITIES);
    fillSelect(els.projectLogType,['muziek','Ableton','kick design','sound design','coding','app/plugin','research','admin','planning','mixing','export','ui polish','bugfix']);
    fillSelect(els.projectLogState,['leeg','zoeken','flow','agressief productief','technisch bezig','gefrustreerd','rustig vooruit']);
    fillSelect(els.searchCategory,['all',...CATEGORIES], v=>v==='all'?'Alle categorieën':label(v));
    fillSelect(els.searchProject,['all',...activeProjects().map(p=>p.id)], v=>v==='all'?'Alle projecten':projectName(v));
  }
  function fillSelect(select, values, formatter=label){select.replaceChildren(...values.map(v=>{const o=document.createElement('option');o.value=v;o.textContent=formatter(v);return o;}));}
  function setInitialValues(){const t=todayKey(); els.taskDate.value=t; els.plannerFilterDate.value=t; els.projectLogDate.value=t; els.checkinDate.value=t; els.jumpDate.value=t; els.searchDate.value=''; els.todayDate.textContent=formatLongDate(t); els.dashboardLayoutMode.value=state.ui.dashboardLayout||'default'; buildWorkHoursGridForDate(t); loadCheckin(t); renderCheckinGate(t);}

  function bindEvents(){
    document.querySelectorAll('[data-nav]').forEach(btn=>btn.addEventListener('click',()=>setScreen(btn.dataset.nav)));
    els.undoButton.addEventListener('click', undoLast); els.compactToggle.addEventListener('click', toggleCompact);
    els.fabButton.addEventListener('click',()=>toggleFab()); document.querySelectorAll('[data-fab]').forEach(btn=>btn.addEventListener('click',()=>quickAction(btn.dataset.fab)));
    els.weekPrev.addEventListener('click',()=>{weekStart=addDays(weekStart,-7); renderWeek();}); els.weekNext.addEventListener('click',()=>{weekStart=addDays(weekStart,7); renderWeek();}); els.weekToday.addEventListener('click',()=>{selectedDate=todayKey(); weekStart=startOfWeek(todayKey()); renderAll();}); els.jumpDateButton.addEventListener('click',jumpToDate);
    els.taskForm.addEventListener('submit',e=>{e.preventDefault(); addTask();}); els.taskTemplate.addEventListener('change', applyTaskTemplateToForm);
    els.plannerFilterDate.addEventListener('change',()=>{selectedDate=els.plannerFilterDate.value||todayKey(); renderPlanner(); renderChaosPanel();}); els.plannerFilterStatus.addEventListener('change',renderPlanner); els.plannerFilterCategory.addEventListener('change',renderPlanner);
    els.showTodayTasks.addEventListener('click',()=>{els.plannerFilterDate.value=todayKey(); selectedDate=todayKey(); els.plannerFilterStatus.value='all'; els.plannerFilterCategory.value='all'; renderPlanner();}); els.showAllTasks.addEventListener('click',()=>{els.plannerFilterDate.value=''; els.plannerFilterStatus.value='all'; els.plannerFilterCategory.value='all'; renderPlanner();});
    els.habitForm.addEventListener('submit',e=>{e.preventDefault(); addHabit();});
    els.projectForm.addEventListener('submit',e=>{e.preventDefault(); addProject();}); els.projectGoalForm.addEventListener('submit',e=>{e.preventDefault(); addProjectGoal();}); els.backlogForm.addEventListener('submit',e=>{e.preventDefault(); addBacklog();});
    els.projectLogForm.addEventListener('submit',e=>{e.preventDefault(); addProjectLog();});
    els.workScheduleForm.addEventListener('submit',e=>{e.preventDefault(); saveWorkSchedule();}); els.workQuickWeekdays.addEventListener('click',()=>quickFillWorkSchedule('weekdays')); els.workQuickEveryDay.addEventListener('click',()=>quickFillWorkSchedule('everyday')); els.workQuickClear.addEventListener('click',()=>quickFillWorkSchedule('clear')); els.checkinForm.addEventListener('submit',e=>{e.preventDefault(); saveCheckin();}); els.checkinDate.addEventListener('change',()=>renderCheckinScreen(els.checkinDate.value||todayKey())); SCORE_KEYS.forEach(k=>els[k+'Range'].addEventListener('input',()=>els[k+'Value'].textContent=els[k+'Range'].value));
    els.dashboardLayoutMode.addEventListener('change',()=>{pushUndo('dashboard layout'); state.ui.dashboardLayout=els.dashboardLayoutMode.value; commit('Dashboard layout aangepast.');});
    const searchDebounced=debounce(renderSearch,120); ['globalSearch','searchCategory','searchProject','searchDate'].forEach(id=>els[id].addEventListener('input',searchDebounced)); els.clearSearch.addEventListener('click',clearSearch);
    els.exportJson.addEventListener('click',exportJson); els.copyJson.addEventListener('click',copyJson); els.exportCsvTasks.addEventListener('click',()=>exportCsvModule('tasks')); els.exportCsvHabits.addEventListener('click',()=>exportCsvModule('habits')); els.exportCsvProjects.addEventListener('click',()=>exportCsvModule('projects'));
    els.importFile.addEventListener('change',previewImport); els.applyImport.addEventListener('click',applyImport); els.cancelImport.addEventListener('click',cancelImport); els.repairData.addEventListener('click',repairData); els.generateTestData.addEventListener('click',generateTestData); els.resetData.addEventListener('click',resetData); els.clearTrash.addEventListener('click',clearTrash);
    els.installAppButton.addEventListener('click',installPwa);
    els.copyAppUrl.addEventListener('click',copyAppUrl);
    els.forceUpdateApp.addEventListener('click',forceUpdateApp);
    els.clearPwaCache.addEventListener('click',clearPwaCache);
    window.addEventListener('online', renderShell);
    window.addEventListener('offline', renderShell);
  }

  function applyInitialScreenFromUrl(){
    const initial = new URLSearchParams(location.search).get('screen');
    if(initial && document.querySelector(`[data-screen="${CSS.escape(initial)}"]`)){
      currentScreen = initial;
      document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.dataset.screen===initial));
      document.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===initial));
      els.screenTitle.textContent=label(initial);
    }
  }
  function setScreen(name){currentScreen=name; document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.dataset.screen===name)); document.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===name)); els.screenTitle.textContent=label(name); closeFab(); renderAll(); window.scrollTo({top:0,behavior:'smooth'});}
  function renderAll(){renderShell(); renderActiveScreen();}
  function renderShell(){els.undoButton.disabled=!undoStack.length; els.appStatus.textContent='v'+APP_VERSION+' · lokaal · '+(navigator.onLine?'online':'offline'); els.compactToggle.classList.toggle('active',!!state.ui.compact);}
  function renderActiveScreen(){
    const renderers={today:renderToday,week:renderWeek,planner:renderPlanner,habits:renderHabits,projects:renderProjects,checkin:()=>renderCheckinScreen(els.checkinDate.value||todayKey()),dashboard:renderDashboard,search:renderSearch,settings:renderSettings};
    try{
      renderCycle+=1;
      (renderers[currentScreen]||renderToday)();
      lastError=null;
    }catch(err){
      lastError={message:err.message||String(err),screen:currentScreen,at:new Date().toISOString()};
      console.error(err);
      toast('Renderfout opgevangen. Open Backup > Data repair als dit terugkomt.');
    }
  }
  function renderAfterDataChange(){
    renderShell();
    renderActiveScreen();
  }

  function createDefaultState(){const now=new Date().toISOString(); return {version:STORAGE_VERSION,createdAt:now,updatedAt:now,tasks:[],taskTemplates:DEFAULT_TASK_TEMPLATES.map(t=>({...t,id:id('tpl'),createdAt:now})),habits:DEFAULT_HABITS.map(([title,category,minimum],idx)=>({id:id('habit'),title,category,schedule:'flexible',minimum,focusWeek:idx===0,logs:[],createdAt:now,archived:false})),habitTemplates:DEFAULT_HABIT_TEMPLATES.map(t=>({...t,id:id('htpl'),createdAt:now})),projects:DEFAULT_PROJECTS.map((name,i)=>({id:id('project'),name,domain:name.includes('Ableton')?'muziek':(i===0?'coding':'hobby'),status:'active',goals:[],createdAt:now,archived:false})),projectBacklog:[],projectLogs:[],checkins:{},focusByDate:{},workWeeks:{},game:createDefaultGameState(),trash:[],ui:{compact:false,dashboardLayout:'default'},lastExportAt:null,lastImportAt:null,lastRepairAt:null};}
  function loadState(){const fallback=createDefaultState(); try{const raw=localStorage.getItem(DB_KEY); if(raw) return normalizeState(JSON.parse(raw)); for(const key of OLD_KEYS){const old=localStorage.getItem(key); if(old){const migrated=normalizeState(JSON.parse(old)); saveStateObject(migrated); return migrated;}} return fallback;}catch(err){console.warn(err); return fallback;}}
  function normalizeState(input){const base=createDefaultState(); const p=input&&typeof input==='object'?input:{}; const projects=normalizeProjects(p.projects,p.projectLogs); return {...base,...p,version:STORAGE_VERSION,tasks:Array.isArray(p.tasks)?p.tasks.map(normalizeTask):[],taskTemplates:Array.isArray(p.taskTemplates)&&p.taskTemplates.length?p.taskTemplates.map(normalizeTaskTemplate):base.taskTemplates,habits:Array.isArray(p.habits)&&p.habits.length?p.habits.map(normalizeHabit):base.habits,habitTemplates:Array.isArray(p.habitTemplates)&&p.habitTemplates.length?p.habitTemplates.map(normalizeHabitTemplate):base.habitTemplates,projects,projectBacklog:Array.isArray(p.projectBacklog)?p.projectBacklog.map(b=>normalizeBacklog(b,projects)):[],projectLogs:Array.isArray(p.projectLogs)?p.projectLogs.map(l=>normalizeProjectLog(l,projects)):[],checkins:normalizeCheckins(p.checkins),focusByDate:p.focusByDate&&typeof p.focusByDate==='object'?p.focusByDate:{},workWeeks:normalizeWorkWeeks(p.workWeeks),game:normalizeGame(p.game),trash:Array.isArray(p.trash)?p.trash.slice(0,250):[],ui:{...base.ui,...(p.ui||{})},lastExportAt:p.lastExportAt||null,lastImportAt:p.lastImportAt||null,lastRepairAt:p.lastRepairAt||null};}
  function normalizeProjects(projects, logs){let arr=Array.isArray(projects)&&projects.length?projects.map(p=>({id:p.id||id('project'),name:safe(p.name||p.title||'Project',80),domain:CATEGORIES.includes(p.domain)?p.domain:'hobby',status:PROJECT_STATUSES.includes(p.status)?p.status:(p.archived?'archived':'active'),goals:Array.isArray(p.goals)?p.goals.map(g=>({id:g.id||id('goal'),title:safe(g.title||String(g),120),done:Boolean(g.done),createdAt:g.createdAt||new Date().toISOString()})):[],createdAt:p.createdAt||new Date().toISOString(),archived:Boolean(p.archived)||p.status==='archived'})):[]; if(!arr.length){const names=[...new Set([...(logs||[]).map(l=>l.project).filter(Boolean),...DEFAULT_PROJECTS])]; arr=names.map(n=>({id:id('project'),name:safe(n,80),domain:'hobby',status:'active',goals:[],createdAt:new Date().toISOString(),archived:false}));} return arr;}
  function normalizeTask(t){const now=new Date().toISOString(); return {id:t.id||id('task'),title:safe(t.title||'Taak zonder naam',140),date:dateKey(t.date),category:CATEGORIES.includes(t.category)?t.category:'life',priority:PRIORITIES.includes(t.priority)?t.priority:'normal',status:['open','doing','done'].includes(t.status)?t.status:'open',recurrence:RECURRENCES.includes(t.recurrence)?t.recurrence:'none',recurrenceSourceId:t.recurrenceSourceId||null,recurrenceMaster:Boolean(t.recurrenceMaster),templateId:t.templateId||null,projectId:t.projectId||null,isFocus:Boolean(t.isFocus),subtasks:Array.isArray(t.subtasks)?t.subtasks.map(s=>({id:s.id||id('sub'),title:safe(s.title||String(s),120),done:Boolean(s.done)})):[],createdAt:t.createdAt||now,updatedAt:t.updatedAt||now};}
  function normalizeTaskTemplate(t){return {id:t.id||id('tpl'),name:safe(t.name||'Template',80),title:safe(t.title||'Nieuwe taak',140),category:CATEGORIES.includes(t.category)?t.category:'life',priority:PRIORITIES.includes(t.priority)?t.priority:'normal',subtasks:Array.isArray(t.subtasks)?t.subtasks.map(x=>safe(x,120)):[],createdAt:t.createdAt||new Date().toISOString()};}
  function normalizeHabit(h){return {id:h.id||id('habit'),title:safe(h.title||'Gewoonte',90),category:h.category||'hobby',schedule:h.schedule||'flexible',minimum:safe(h.minimum||'',90),focusWeek:Boolean(h.focusWeek),createdAt:h.createdAt||new Date().toISOString(),archived:Boolean(h.archived),logs:Array.isArray(h.logs)?h.logs.filter(x=>x&&x.date).map(x=>({date:dateKey(x.date),done:Boolean(x.done),missReason:safe(x.missReason||'',160)})):[]};}
  function normalizeHabitTemplate(t){return {id:t.id||id('htpl'),title:safe(t.title||'Habit',90),category:t.category||'hobby',minimum:safe(t.minimum||'',90),createdAt:t.createdAt||new Date().toISOString()};}
  function normalizeBacklog(b,projects){const p=projects.find(x=>x.id===b.projectId)||projects.find(x=>x.name===b.project)||projects[0]; return {id:b.id||id('backlog'),projectId:p?.id||null,title:safe(b.title||'Backlog item',140),priority:PRIORITIES.includes(b.priority)?b.priority:'normal',status:['open','done'].includes(b.status)?b.status:'open',createdAt:b.createdAt||new Date().toISOString()};}
  function normalizeProjectLog(l,projects){const p=projects.find(x=>x.id===l.projectId)||projects.find(x=>x.name===l.project)||projects[0]; return {id:l.id||id('plog'),date:dateKey(l.date),projectId:p?.id||null,project:p?.name||safe(l.project||'Project',80),type:safe(l.type||'coding',40),durationMinutes:clamp(num(l.durationMinutes),0,1440),creativeState:safe(l.creativeState||l.state||'',60),outputs:Array.isArray(l.outputs)?l.outputs.map(x=>safe(x,80)):(l.output?safe(l.output,180).split(',').map(x=>x.trim()).filter(Boolean):[]),note:safe(l.note||'',1200),createdAt:l.createdAt||new Date().toISOString()};}
  function normalizeCheckins(c){const out={}; if(c&&typeof c==='object'){Object.entries(c).forEach(([d,v])=>{if(v&&typeof v==='object')out[dateKey(d)]={date:dateKey(v.date||d),moodLabel:safe(v.moodLabel||'',80),energy:clamp(num(v.energy),0,10),focus:clamp(num(v.focus),0,10),motivation:clamp(num(v.motivation),0,10),creativity:clamp(num(v.creativity),0,10),stress:clamp(num(v.stress),0,10),note:safe(v.note||'',1600),createdAt:v.createdAt||new Date().toISOString()};});} return out;}

  function normalizeWorkWeeks(workWeeks){const out={}; if(workWeeks&&typeof workWeeks==='object'){Object.entries(workWeeks).forEach(([wk,w])=>{const key=startOfWeek(dateKey(w?.weekStart||wk)); const days={}; lastNDaysFrom(key,7).forEach(day=>{const src=w?.days?.[day]||{}; days[day]=normalizeWorkDay(src);}); out[key]={weekStart:key,days,updatedAt:w?.updatedAt||new Date().toISOString()};});} return out;}
  function normalizeWorkDay(src){const off=Boolean(src?.off); let start=isValidTime(src?.start)?src.start:'07:00'; let end=isValidTime(src?.end)?src.end:'19:00'; if(timeToMinutes(start)>=timeToMinutes(end)){start='07:00'; end='19:00';} return {off,start,end};}

  function createDefaultGameState(){return {xp:0,level:1,dailyXp:{},badges:[],quests:{},rituals:[],xpEvents:{},chaosHistory:[],lastBadge:null};}
  function normalizeGame(g){const base=createDefaultGameState(); const p=g&&typeof g==='object'?g:{}; const quests={}; if(Array.isArray(p.quests)){p.quests.forEach(q=>{if(q&&q.date)quests[dateKey(q.date)]=normalizeQuest(q);});} else if(p.quests&&typeof p.quests==='object'){Object.entries(p.quests).forEach(([d,q])=>{if(q)quests[dateKey(d)]=normalizeQuest({...q,date:q.date||d});});} const rituals=Array.isArray(p.rituals)?p.rituals.map(normalizeRitual).slice(-250):[]; const xp=Math.max(0,num(p.xp)); return {...base,...p,xp,level:calcLevel(xp).level,dailyXp:p.dailyXp&&typeof p.dailyXp==='object'?p.dailyXp:{},badges:Array.isArray(p.badges)?p.badges.map(normalizeBadge):[],quests,rituals,xpEvents:p.xpEvents&&typeof p.xpEvents==='object'?p.xpEvents:{},chaosHistory:Array.isArray(p.chaosHistory)?p.chaosHistory.slice(-120):[],lastBadge:p.lastBadge||null};}
  function normalizeQuest(q){const steps=Array.isArray(q.steps)?q.steps.map(s=>({id:s.id||id('qstep'),label:safe(s.label||'Stap',120),done:Boolean(s.done)})):[]; return {id:q.id||id('quest'),date:dateKey(q.date),type:q.type||'minimum_day',title:safe(q.title||'Daily Quest',90),subtitle:safe(q.subtitle||'',160),steps,rewardXp:clamp(num(q.rewardXp)||50,0,500),claimed:Boolean(q.claimed),createdAt:q.createdAt||new Date().toISOString()};}
  function normalizeRitual(r){return {id:r.id||id('ritual'),date:dateKey(r.date),type:safe(r.type||'ritual',60),title:safe(r.title||'Ritual',90),durationMinutes:clamp(num(r.durationMinutes),0,720),result:safe(r.result||'',300),xpClaimed:clamp(num(r.xpClaimed),0,500),createdAt:r.createdAt||new Date().toISOString()};}
  function normalizeBadge(b){return {id:b.id||id('badge'),title:safe(b.title||'Badge',80),description:safe(b.description||'',160),unlockedAt:b.unlockedAt||new Date().toISOString(),xpReward:clamp(num(b.xpReward),0,500)};}
  function isValidTime(v){return /^\d{2}:\d{2}$/.test(String(v||'')) && timeToMinutes(v)>=0 && timeToMinutes(v)<1440;}

  function saveStateObject(s){
    try{
      s.updatedAt=new Date().toISOString();
      localStorage.setItem(DB_KEY,JSON.stringify(s));
      lastError=null;
      return true;
    }catch(err){
      lastError={message:'Opslaan mislukt: '+(err.message||String(err)),screen:currentScreen,at:new Date().toISOString()};
      console.warn('Opslaan mislukt',err);
      return false;
    }
  }
  function commit(msg='Opgeslagen.'){
    try{
      state=normalizeState(state);
      const ok=saveStateObject(state);
      showAutosave(ok?'opgeslagen':'opslagprobleem');
      renderAfterDataChange();
      toast(ok?msg:'Data kon niet worden opgeslagen. Maak ruimte of exporteer backup.');
    }catch(err){
      lastError={message:err.message||String(err),screen:currentScreen,at:new Date().toISOString()};
      console.error(err);
      toast('Actie gestopt door fout. Data repair aanbevolen.');
    }
  }
  function pushUndo(labelText){undoStack.push({label:labelText,state:JSON.stringify(state)}); if(undoStack.length>25) undoStack.shift();}
  function undoLast(){const snap=undoStack.pop(); if(!snap)return toast('Niets om ongedaan te maken.'); state=normalizeState(JSON.parse(snap.state)); saveStateObject(state); renderAfterDataChange(); toast('Ongedaan gemaakt: '+snap.label);}
  function showAutosave(text='opgeslagen'){
    els.autosaveStatus.textContent=text+' · '+new Date().toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'});
  }
  function toggleCompact(){pushUndo('compact modus'); state.ui.compact=!state.ui.compact; applyUiPrefs(); commit(state.ui.compact?'Compacte modus aan.':'Compacte modus uit.');}
  function applyUiPrefs(){document.body.classList.toggle('compact',!!state.ui?.compact);}


  function renderCheckinScreen(date){const d=dateKey(date); els.checkinDate.value=d; buildWorkHoursGridForDate(d); loadCheckin(d); renderCheckinGate(d);}
  function buildWorkHoursGridForDate(date){const d=dateKey(date); const wk=startOfWeek(d); const days=lastNDaysFrom(wk,7); const stored=state.workWeeks[wk]; els.workWeekLabel.textContent=`Week ${formatShort(days[0])} → ${formatShort(days[6])}`; els.workHoursGrid.replaceChildren(); days.forEach(day=>{const src=stored?.days?.[day]||defaultWorkDayFor(day); const row=document.createElement('div'); row.className='work-row '+(src.off?'off':''); row.dataset.workDay=day; row.innerHTML=`<div class="work-day-title"><strong>${weekday(day)}</strong><small>${formatShort(day)}</small></div><label class="checkbox-label"><input type="checkbox" data-work-off ${src.off?'checked':''}/> Vrij</label><label>Start<input type="time" data-work-start value="${escapeHtml(src.start)}" /></label><label>Einde<input type="time" data-work-end value="${escapeHtml(src.end)}" /></label>`; const off=row.querySelector('[data-work-off]'); const sync=()=>{row.classList.toggle('off',off.checked); row.querySelectorAll('[data-work-start],[data-work-end]').forEach(inp=>inp.disabled=off.checked);}; off.addEventListener('change',sync); sync(); els.workHoursGrid.append(row);}); updateWorkScheduleStatus(d);}
  function defaultWorkDayFor(day){return {off:false,start:'07:00',end:'19:00'};}
  function quickFillWorkSchedule(mode){els.workHoursGrid.querySelectorAll('.work-row').forEach(row=>{const day=row.dataset.workDay; const dow=new Date(day+'T12:00:00').getDay(); const off=row.querySelector('[data-work-off]'); const start=row.querySelector('[data-work-start]'); const end=row.querySelector('[data-work-end]'); if(mode==='clear'){off.checked=true;} else if(mode==='weekdays'){off.checked=!(dow>=1&&dow<=5);} else {off.checked=false;} start.value='07:00'; end.value='19:00'; row.classList.toggle('off',off.checked); start.disabled=end.disabled=off.checked;}); toast(mode==='clear'?'Week als vrij gezet. Opslaan niet vergeten.':'Werkuren ingevuld. Opslaan niet vergeten.');}
  function readWorkForm(){const d=dateKey(els.checkinDate.value||todayKey()); const wk=startOfWeek(d); const days={}; let valid=true; els.workHoursGrid.querySelectorAll('.work-row').forEach(row=>{const day=row.dataset.workDay; const off=row.querySelector('[data-work-off]').checked; const start=row.querySelector('[data-work-start]').value||'07:00'; const end=row.querySelector('[data-work-end]').value||'19:00'; if(!off && (!isValidTime(start)||!isValidTime(end)||timeToMinutes(start)>=timeToMinutes(end))) valid=false; days[day]={off,start,end};}); return {weekStart:wk,days,valid};}
  function saveWorkSchedule(){const form=readWorkForm(); if(!form.valid){toast('Werkuren ongeldig: start moet vóór einde liggen.'); return;} pushUndo('werkrooster opslaan'); state.workWeeks[form.weekStart]={weekStart:form.weekStart,days:form.days,updatedAt:new Date().toISOString()}; awardXp(10,'werkrooster ingevuld','workschedule:'+form.weekStart); commit('Werkuren opgeslagen. Vrije momenten zijn bijgewerkt.'); renderCheckinGate(els.checkinDate.value||todayKey());}
  function hasWorkScheduleForDate(date){return Boolean(state.workWeeks[startOfWeek(dateKey(date))]);}
  function updateWorkScheduleStatus(date){const d=dateKey(date); const wk=startOfWeek(d); const has=Boolean(state.workWeeks[wk]); els.workScheduleStatus.textContent=has?'ingesteld':'eerst invullen'; els.workScheduleStatus.className='pill '+(has?'fuchsia':'warn');}
  function renderCheckinGate(date){const d=dateKey(date); const has=hasWorkScheduleForDate(d); updateWorkScheduleStatus(d); els.checkinPanel.classList.toggle('checkin-locked',!has); Array.from(els.checkinForm.elements).forEach(el=>{if(el.id!=='checkinDate') el.disabled=!has;}); if(has){const summary=workSummaryForDate(d); els.checkinGatePanel.innerHTML=`<div class="panel-head"><div><p class="eyebrow">VRIJE MOMENTEN ACTIEF</p><h3>${escapeHtml(summary.workLabel)}</h3><p class="muted">Vrij vandaag: ${escapeHtml(summary.freeLabel)}.</p></div><span class="pill fuchsia">planning klaar</span></div>`;} else {els.checkinGatePanel.innerHTML='<div class="panel-head"><div><p class="eyebrow">CHECK-IN GEBLOKKEERD</p><h3>Eerst werkuren van deze week invullen</h3><p class="muted">Daarna toont de homepagina automatisch wanneer je vrij bent en kun je makkelijker plannen.</p></div><span class="pill warn">actie nodig</span></div>';}}

  function calcLevel(xp){xp=Math.max(0,num(xp)); let level=1; let next=120; while(xp>=next && level<99){level++; next+=120+level*45;} const prev=level===1?0:next-(120+level*45); return {level,current:xp-prev,needed:Math.max(1,next-prev),next,total:xp};}
  function levelInfo(){state.game.level=calcLevel(state.game.xp).level; return calcLevel(state.game.xp);}
  function dailyXp(day=todayKey()){return num(state.game.dailyXp?.[day]||0);}
  function awardXp(amount, reason, eventKey=null){amount=clamp(num(amount),0,1000); if(!amount)return false; if(eventKey){if(state.game.xpEvents[eventKey])return false; state.game.xpEvents[eventKey]={at:new Date().toISOString(),amount,reason};} state.game.xp+=amount; state.game.level=calcLevel(state.game.xp).level; const d=todayKey(); state.game.dailyXp[d]=(state.game.dailyXp[d]||0)+amount; flashXp(amount, reason); return true;}
  function flashXp(amount, reason){const node=document.createElement('div'); node.className='xp-float'; node.textContent=`+${amount} XP · ${reason}`; document.body.append(node); setTimeout(()=>node.remove(),1500);}
  function badgeExists(idb){return state.game.badges.some(b=>b.id===idb);}
  function unlockBadge(idb,title,description,xpReward=50){if(badgeExists(idb))return false; state.game.badges.push({id:idb,title,description,unlockedAt:new Date().toISOString(),xpReward}); state.game.lastBadge=title; awardXp(xpReward,'badge '+title,'badge:'+idb); toast('Achievement unlocked: '+title); return true;}
  function syncBadges(){const t=todayKey(); if(state.checkins[t])unlockBadge('daily_brrr_initiate','Daily Brrr Initiate','Eerste check-in gedaan.',40); if(state.game.rituals.length)unlockBadge('first_ritual','First Ritual','Eerste ritual voltooid.',35); const hobbyHits=lastNDays(7).reduce((sum,d)=>sum+tasksForDate(d).filter(x=>x.status==='done'&&['hobby','muziek','ableton'].includes(x.category)).length,0); if(hobbyHits>=3)unlockBadge('hobby_spark','Hobby Spark','3 hobby-acties in een week.',50); if(chaosScoreForDate(t).score<=30)unlockBadge('chaos_slayer','Chaos Slayer','Chaos onder controle.',50); if(state.projectLogs.length>=5)unlockBadge('project_forger','Project Forger','5 projectlogs gemaakt.',50); if(state.tasks.filter(x=>x.isFocus&&x.status==='done').length>=3)unlockBadge('focus_blade','Focus Blade','3 focus-taken voltooid.',50); if(state.projectBacklog.filter(x=>x.status==='done').length>=5)unlockBadge('backlog_burner','Backlog Burner','5 backlog-items omgezet/afgerond.',50);}
  function renderGamePanel(day){
    const info=levelInfo();
    const chaos=chaosScoreForDate(day);
    const creative=creativePower(day);
    const pct=info.needed?Math.round((info.current/info.needed)*100):0;
    els.gamePanel.innerHTML=`<div class="panel-head"><div><p class="eyebrow">BRRR CORE</p><h3>Level ${info.level} · ${state.game.xp} XP</h3><p class="muted">Nog ${Math.max(0,info.needed-info.current)} XP tot volgend level · vandaag +${dailyXp(day)} XP</p></div><span class="pill fuchsia">${pct}%</span></div><div class="xp-track" aria-label="XP progress"><div class="xp-fill" style="width:${pct}%"></div></div><div class="cockpit-metric-row"><div class="cockpit-metric"><strong>${info.current}/${info.needed}</strong><span>level progress</span></div><div class="cockpit-metric"><strong>${Math.max(0,100-chaos.score)}%</strong><span>chaos resistance</span></div><div class="cockpit-metric"><strong>${creative}%</strong><span>creative power</span></div><div class="cockpit-metric"><strong>${state.game.badges.length}</strong><span>badges</span></div></div>`;
  }
  function creativePower(day){const mins=state.projectLogs.filter(l=>l.date===day).reduce((s,l)=>s+l.durationMinutes,0); const c=state.checkins[day]?.creativity||0; return clamp(Math.round(mins/2+c*5),0,100);}
  function ensureDailyQuest(day){if(state.game.quests[day])return state.game.quests[day]; const chaos=chaosScoreForDate(day).score; const ws=workSummaryForDate(day); let q;if(chaos>=65) q=questChaos(day); else if(ws.blocks.length&&state.projectLogs.filter(l=>l.date===day).length===0) q=questCreative(day); else q=questMinimum(day); state.game.quests[day]=q; return q;}
  function questMinimum(day){return normalizeQuest({date:day,type:'minimum_day',title:'Minimum Day Quest',subtitle:'Klein starten, momentum houden.',rewardXp:55,steps:[{id:'plan',label:'Plan minstens 1 taak'},{id:'habit',label:'Vink 1 habit af'},{id:'checkin',label:'Doe je check-in'}]});}
  function questCreative(day){return normalizeQuest({date:day,type:'creative_grind',title:'Creative Grind Quest',subtitle:'Gebruik een vrij blok voor hobby/project.',rewardXp:75,steps:[{id:'project_task',label:'Plan 1 project/hobby taak'},{id:'project_log',label:'Log projectwerk'},{id:'habit',label:'Vink 1 hobby/creatieve habit af'}]});}
  function questChaos(day){return normalizeQuest({date:day,type:'chaos_control',title:'Chaos Control Quest',subtitle:'Versla de dag door te verkleinen.',rewardXp:70,steps:[{id:'focus',label:'Kies 1 focus-taak'},{id:'reduce',label:'Verminder open taken of schuif door'},{id:'checkin',label:'Doe je check-in'}]});}
  function refreshQuestProgress(day){const q=ensureDailyQuest(day); const open=tasksForDate(day).filter(t=>t.status!=='done').length; q.steps.forEach(s=>{if(s.id==='plan')s.done=tasksForDate(day).length>0; if(s.id==='habit')s.done=activeHabits().some(h=>isHabitDone(h,day)); if(s.id==='checkin')s.done=Boolean(state.checkins[day]); if(s.id==='project_task')s.done=tasksForDate(day).some(t=>['projecten','hobby','muziek','ableton','coding'].includes(t.category)); if(s.id==='project_log')s.done=state.projectLogs.some(l=>l.date===day); if(s.id==='focus')s.done=tasksForDate(day).some(t=>t.isFocus&&t.status!=='done'); if(s.id==='reduce')s.done=open<=6;}); return q;}
  function renderDailyQuestPanel(day){
    const q=refreshQuestProgress(day);
    const done=q.steps.filter(s=>s.done).length;
    const complete=done===q.steps.length;
    const pct=q.steps.length?Math.round((done/q.steps.length)*100):0;
    els.dailyQuestPanel.innerHTML=`<div class="panel-head"><div><p class="eyebrow">DAILY QUEST</p><h3>${escapeHtml(q.title)}</h3><p class="muted">${escapeHtml(q.subtitle)}</p></div><span class="pill ${complete?'fuchsia':'warn'}">${q.claimed?'claimed':complete?'claim ready':q.rewardXp+' XP'}</span></div><div class="quest-progress"><i style="width:${pct}%"></i></div><div class="quest-steps">${q.steps.map(s=>`<div class="quest-step ${s.done?'done':''}"><span>${s.done?'✓':'○'}</span><strong>${escapeHtml(s.label)}</strong></div>`).join('')}</div><div class="card-actions"><button class="primary tiny" id="claimQuestBtn" type="button" ${!complete||q.claimed?'disabled':''}>Claim ${q.rewardXp} XP</button><button class="ghost tiny" id="questHelpBtn" type="button">maak eerste stap</button></div>`;
    els.dailyQuestPanel.querySelector('#claimQuestBtn').addEventListener('click',()=>claimQuest(day));
    els.dailyQuestPanel.querySelector('#questHelpBtn').addEventListener('click',()=>questHelp(q));
  }
  function claimQuest(day){const q=refreshQuestProgress(day); if(q.claimed||q.steps.some(s=>!s.done))return; q.claimed=true; awardXp(q.rewardXp,q.title,'quest:'+day+':'+q.type); syncBadges(); commit('Quest geclaimd.');}
  function questHelp(q){if(q.type==='chaos_control')return autoFocusTask(); if(q.type==='creative_grind')return planInFirstFreeBlock(todayKey(),'projecten','Project push in vrij blok'); return createMinimumDay();}
  function renderRitualPanel(day){
    const todays=state.game.rituals.filter(r=>r.date===day);
    const rituals=[
      ['hobby','5-min Hobby Spark','laagste drempel: hobby telt al na 5 min'],
      ['deep','20-min Deep Work','één blok voor project, code of planning'],
      ['studio','Studio Start','muziek/Ableton openen en 1 doel kiezen'],
      ['chaos','Chaos Reset','dag terug beheersbaar maken']
    ];
    els.ritualPanel.innerHTML=`<div class="panel-head"><div><p class="eyebrow">RITUAL MODE</p><h3>Start korte sessie</h3><p class="muted">${todays.length} rituals vandaag · ritual score ${ritualScore(day)}</p></div><span class="pill fuchsia">quick win</span></div><div class="ritual-grid">${rituals.map(r=>`<button class="ritual-card" type="button" data-ritual="${r[0]}"><strong>${r[1]}</strong><small>${r[2]}</small></button>`).join('')}</div>`;
    els.ritualPanel.querySelectorAll('[data-ritual]').forEach(b=>b.addEventListener('click',()=>completeRitual(b.dataset.ritual)));
  }
  function ritualScore(day){return Math.min(100,state.game.rituals.filter(r=>r.date===day).reduce((s,r)=>s+r.durationMinutes,0)*2+dailyXp(day));}
  function completeRitual(type){const presets={hobby:['5-min Hobby Spark',5,30,'hobby'],deep:['20-min Deep Work',20,45,'projecten'],studio:['Studio Start',15,40,'muziek'],chaos:['Chaos Reset',8,35,'rust']}; const p=presets[type]||presets.hobby; pushUndo('ritual'); const r={id:id('ritual'),date:todayKey(),type,title:p[0],durationMinutes:p[1],result:p[0]+' voltooid',xpClaimed:p[2],createdAt:new Date().toISOString()}; state.game.rituals.push(r); if(type==='deep'||type==='studio'){const proj=activeProjects()[0]; if(proj)state.projectLogs.push({id:id('plog'),date:todayKey(),projectId:proj.id,project:proj.name,type:type==='studio'?'Ableton':'coding',durationMinutes:p[1],creativeState:'ritual focus',outputs:[p[0]],note:'Aangemaakt via Ritual Mode.',createdAt:new Date().toISOString()});}
    if(type==='hobby'){let h=activeHabits().find(x=>/hobby|creatief/i.test(x.title)); if(h&&!isHabitDone(h,todayKey()))h.logs.push({date:todayKey(),done:true});}
    if(type==='chaos')postponeLowPriorityTasks(false); awardXp(p[2],p[0],'ritual:'+r.id); syncBadges(); commit(p[0]+' voltooid.');}
  function chaosScoreForDate(day){const tasks=tasksForDate(day); const open=tasks.filter(t=>t.status!=='done'); const high=open.filter(t=>['high','ritual'].includes(t.priority)); const noFocus=!tasks.some(t=>t.isFocus&&t.status!=='done'); const stress=state.checkins[day]?.stress||0; const ws=workSummaryForDate(day); let score=0; score+=Math.min(35,open.length*5); score+=Math.min(20,high.length*6); if(noFocus&&open.length)score+=15; if(stress>=7)score+=15; if(!hasWorkScheduleForDate(day))score+=10; if(!ws.blocks.length)score+=5; return {score:clamp(score,0,100),open:open.length,high:high.length,noFocus,stress,boss:score>=75?'The Task Swarm':score>=50?'The Deadline Wraith':score>=30?'The Fog Imp':'Chaos Tamed'};}
  function autoFocusTask(){const day=todayKey(); const t=tasksForDate(day).find(x=>x.status!=='done'&&!x.isFocus); if(!t){toast('Geen open taak om focus te maken.');return;} pushUndo('auto focus'); state.tasks.forEach(x=>{if(x.date===day)x.isFocus=false;}); t.isFocus=true; awardXp(10,'focus gekozen','focus:'+day+':'+t.id); commit('Focus-taak gekozen.');}
  function postponeLowPriorityTasks(doCommit=true){const day=todayKey(); const items=tasksForDate(day).filter(t=>t.status!=='done'&&!t.isFocus&&['low','normal'].includes(t.priority)).slice(0,3); items.forEach(t=>{t.date=addDays(day,1); t.updatedAt=new Date().toISOString();}); if(doCommit){pushUndo('chaos verlagen'); awardXp(10,'chaos verlaagd','chaos:postpone:'+day); commit(`${items.length} taken doorgeschoven.`);} return items.length;}
  function createMinimumDay(){const day=todayKey(); pushUndo('minimum day'); state.tasks.push({id:id('task'),title:'Minimum day: 1 kleine stap + 5 min hobby',date:day,category:'life',priority:'ritual',status:'open',recurrence:'none',recurrenceMaster:false,recurrenceSourceId:null,isFocus:!tasksForDate(day).some(t=>t.isFocus),subtasks:[{id:id('sub'),title:'5 minuten hobby',done:false},{id:id('sub'),title:'1 taak afronden',done:false}],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); awardXp(10,'minimum day gepland','minimum:'+day); commit('Minimum day toegevoegd.');}
  function planRestBlock(){planInFirstFreeBlock(todayKey(),'rust','Rust reset in vrij blok');}
  function planInFirstFreeBlock(day,category,title){const s=workSummaryForDate(day); const block=s.blocks[0]||'vrij moment'; pushUndo('plan vrij blok'); state.tasks.push({id:id('task'),title:`${title} (${block})`,date:day,category,priority:category==='rust'?'normal':'high',status:'open',recurrence:'none',recurrenceMaster:false,recurrenceSourceId:null,isFocus:false,subtasks:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); awardXp(10,'vrij blok gepland','freeblock:'+day+':'+category+':'+Date.now()); commit('Taak in vrij blok gepland.');}
  function weekDayMini(day){if(!hasWorkScheduleForDate(day)) return '<div class="work-mini">werkuren open</div>'; const s=workSummaryForDate(day); return `<div class="work-mini">Werk: ${escapeHtml(s.workLabel)}</div><div class="free-mini">Vrij: ${escapeHtml(s.freeLabel)}</div>`;}
  function workSummaryForDate(day){const d=dateKey(day); const wk=startOfWeek(d); const entry=state.workWeeks[wk]?.days?.[d]; if(!entry)return {workLabel:'niet ingesteld',freeLabel:'onbekend',blocks:[]}; if(entry.off)return {workLabel:'vrij',freeLabel:'hele dag',blocks:['hele dag']}; const blocks=freeBlocks(entry.start,entry.end); return {workLabel:`${entry.start}–${entry.end}`,freeLabel:blocks.length?blocks.join(' + '):'geen vrij blok',blocks};}
  function freeBlocks(start,end){const dayStart=6*60, dayEnd=23*60; const a=timeToMinutes(start), b=timeToMinutes(end); if(a>=b)return []; const blocks=[]; if(a>dayStart)blocks.push(minutesToTime(dayStart)+'–'+minutesToTime(Math.min(a,dayEnd))); if(b<dayEnd)blocks.push(minutesToTime(Math.max(b,dayStart))+'–'+minutesToTime(dayEnd)); return blocks.filter(x=>!x.includes('NaN'));}
  function timeToMinutes(v){const m=String(v||'').match(/^(\d{2}):(\d{2})$/); if(!m)return -1; const h=Number(m[1]), min=Number(m[2]); if(h<0||h>23||min<0||min>59)return -1; return h*60+min;}
  function minutesToTime(min){const h=Math.floor(min/60); const m=min%60; return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;}
  function renderTodayFreePanel(day){
    const panel=els.todayFreePanel;
    const wk=startOfWeek(day);
    const schedule=state.workWeeks[wk];
    if(!schedule){
      panel.className='panel warning-panel';
      panel.innerHTML='<div class="panel-head"><div><p class="eyebrow">VRIJE MOMENTEN</p><h3>Eerst werkuren instellen</h3><p class="muted">Open Check-in, vul het uurrooster van deze week in en Daily Brrr toont direct je planningruimte.</p></div><span class="pill warn">nodig</span></div>';
      const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn('werkuren invullen',()=>setScreen('checkin'),'primary tiny'));
      panel.append(actions); return;
    }
    panel.className='panel';
    const days=lastNDaysFrom(wk,7);
    const today=workSummaryForDate(day);
    panel.innerHTML=`<div class="panel-head"><div><p class="eyebrow">VRIJE TIJD VANDAAG</p><h3>${escapeHtml(today.freeLabel)}</h3><p class="muted">Werk: ${escapeHtml(today.workLabel)}. Tik een blok om meteen te plannen.</p></div><span class="pill fuchsia">planningruimte</span></div><article class="free-day-card today free-primary" id="freeTodayCard"></article><details class="week-free-details"><summary>Week bekijken</summary><div class="free-stack" id="weekFreeStack"></div></details>`;
    const todayCard=panel.querySelector('#freeTodayCard');
    todayCard.innerHTML=`<div class="card-top"><div><p class="card-title">Vandaag · ${formatShort(day)}</p><p class="card-meta">${tasksForDate(day).filter(t=>t.status!=='done').length} open taken</p></div><span class="badge fuchsia">nu relevant</span></div>`;
    const todayBlocks=document.createElement('div'); todayBlocks.className='free-blocks';
    if(today.blocks.length){today.blocks.forEach(block=>todayBlocks.append(btn(block,()=>openFreeBlockPlanner(day,block),'free-chip-button')));} else todayBlocks.innerHTML='<span class="free-chip warn">geen vrij blok</span>';
    todayCard.append(todayBlocks);
    const actions=document.createElement('div'); actions.className='card-actions';
    actions.append(btn('hobby in vrij blok',()=>planInFirstFreeBlock(day,'hobby','Hobby Spark'),'primary tiny'),btn('projectwerk',()=>planInFirstFreeBlock(day,'projecten','Project Push'),'ghost tiny'),btn('rust',()=>planInFirstFreeBlock(day,'rust','Rust reset'),'ghost tiny'),btn('werkuren aanpassen',()=>setScreen('checkin'),'ghost tiny'));
    todayCard.append(actions);
    const stack=panel.querySelector('#weekFreeStack');
    days.forEach(d=>{
      const s=workSummaryForDate(d); const card=document.createElement('article'); card.className='free-day-card '+(d===day?'today':'');
      card.innerHTML=`<div class="card-top"><div><p class="card-title">${weekdayShort(d)} ${formatShort(d)}</p><p class="card-meta">Werk: ${escapeHtml(s.workLabel)}</p></div><span class="badge ${d===day?'fuchsia':'blue'}">${tasksForDate(d).filter(t=>t.status!=='done').length} open</span></div>`;
      const blocks=document.createElement('div'); blocks.className='free-blocks';
      if(s.blocks.length){s.blocks.forEach(block=>blocks.append(btn(block,()=>openFreeBlockPlanner(d,block),'free-chip-button')));} else blocks.innerHTML='<span class="free-chip warn">geen vrij blok</span>';
      card.append(blocks); stack.append(card);
    });
  }
  function openFreeBlockPlanner(day,block){const pick=prompt(`Vrij blok ${block} op ${formatShort(day)}. Typ: hobby, muziek, coding, rust, admin of eigen tekst`, 'hobby'); if(!pick)return; const raw=pick.trim().toLowerCase(); const map={admin:'administratie',ableton:'ableton',muziek:'muziek',coding:'coding',rust:'rust',hobby:'hobby'}; const category=map[raw]||'life'; const title=map[raw]?`${label(category)} gepland in vrij blok (${block})`:`${safe(pick,80)} (${block})`; pushUndo('vrij blok plannen'); state.tasks.push({id:id('task'),title,date:day,category,priority:['hobby','muziek','coding','ableton','projecten'].includes(category)?'high':'normal',status:'open',recurrence:'none',recurrenceMaster:false,recurrenceSourceId:null,isFocus:false,subtasks:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); awardXp(10,'vrij blok gepland','freeblock:'+day+':'+block+':'+Date.now()); commit('Vrij blok gepland.');}

  function renderToday(){const today=todayKey(); ensureRecurringTasksForRange(today,today,true); ensureDailyQuest(today); refreshQuestProgress(today); syncBadges(); const tasks=tasksForDate(today); const done=tasks.filter(t=>t.status==='done').length; const habits=activeHabits(); const habitsDone=habits.filter(h=>isHabitDone(h,today)).length; const minutes=state.projectLogs.filter(l=>l.date===today).reduce((s,l)=>s+l.durationMinutes,0); const focusTask=tasks.find(t=>t.isFocus)||tasks.find(t=>t.priority==='ritual'&&t.status!=='done'); const level=levelInfo(); els.levelOrb.textContent='L'+level.level; els.todayFocus.textContent=focusTask?.title||state.focusByDate[today]||'Hobby / Project / Rust'; els.todayStats.innerHTML=stat('Taken',`${done}/${tasks.length}`)+stat('Habits',`${habitsDone}/${habits.length}`)+stat('Projectmin',minutes)+stat('XP vandaag',dailyXp(today)); renderGamePanel(today); renderDailyQuestPanel(today); renderRitualPanel(today); renderTodayFreePanel(today); renderTaskCards(els.focusTaskList, focusTask?[focusTask]:[], {compact:false}); if(!focusTask) els.focusTaskList.append(empty('Nog geen focus-taak. Kies er één in Planner.')); renderTaskCards(els.todayTasks,tasks.filter(t=>!t.isFocus).slice(0,6),{compact:true}); renderHabitMini(els.todayHabits,habits); renderTodayBuilt(today); els.todayPrompt.textContent=makeTodayPrompt(today,tasks,habitsDone,minutes); renderChaosPanel();}
  function stat(labelText,value,cls=''){return `<article class="stat-card ${cls}"><span class="stat-label">${escapeHtml(labelText)}</span><strong>${escapeHtml(value)}</strong></article>`;}
  function makeTodayPrompt(day,tasks,habitsDone,minutes){const open=tasks.filter(t=>t.status!=='done').length; const stress=state.checkins[day]?.stress||0; if(open>8)return 'Chaos hoog: kies één focus-taak en schuif de rest door.'; if(stress>=8)return 'Stress hoog: kies minimum day + rust reset.'; if(!minutes)return 'Nog geen projectoutput: 5 minuten hobby telt ook.'; if(!habitsDone)return 'Zachte discipline: vink één minimumversie af.'; return 'Goed ritme. Maak het niet groter dan nodig.';}
  function renderTodayBuilt(day){const logs=state.projectLogs.filter(l=>l.date===day); els.todayBuilt.replaceChildren(); if(!logs.length){els.todayBuilt.append(empty('Nog geen projectlog vandaag.')); return;} logs.forEach(l=>{const card=document.createElement('article'); card.className='log-card'; card.innerHTML=`<div class="card-top"><div><p class="card-title">${escapeHtml(projectName(l.projectId))}</p><p class="card-meta">${l.durationMinutes} min · ${escapeHtml(l.type)} · ${escapeHtml(l.creativeState||'state open')}</p>${l.outputs.length?`<p class="card-meta">Output: ${l.outputs.map(escapeHtml).join(', ')}</p>`:''}${l.note?`<p class="muted" style="margin-top:6px">${escapeHtml(l.note)}</p>`:''}</div><span class="badge fuchsia">built</span></div>`; els.todayBuilt.append(card);});}
  function renderChaosPanel(){const d=(currentScreen==='planner'?(els.plannerFilterDate.value||todayKey()):todayKey()); const c=chaosScoreForDate(d); const levelClass=c.score>=65?'danger':c.score>=35?'warn':'safe'; els.chaosPanel.style.display='block'; els.chaosPanel.className='panel boss-panel '+levelClass; els.chaosPanel.innerHTML=`<div class="panel-head"><div><p class="eyebrow">G7 BOSS BATTLE</p><h3>${escapeHtml(c.boss)}</h3><p class="muted">Open taken ${c.open} · hoge prioriteit ${c.high} · stress ${c.stress}/10</p></div><span class="pill ${c.score>=65?'warn':'fuchsia'}">Chaos ${c.score}%</span></div><div class="boss-track"><div class="boss-fill" style="width:${c.score}%"></div></div><div class="card-actions"><button class="primary tiny" id="bossFocus" type="button">kies focus</button><button class="ghost tiny" id="bossPostpone" type="button">schuif 3 door</button><button class="ghost tiny" id="bossMinimum" type="button">minimum day</button><button class="ghost tiny" id="bossRest" type="button">rustblok</button></div>`; els.chaosPanel.querySelector('#bossFocus').addEventListener('click',autoFocusTask); els.chaosPanel.querySelector('#bossPostpone').addEventListener('click',()=>postponeLowPriorityTasks(true)); els.chaosPanel.querySelector('#bossMinimum').addEventListener('click',createMinimumDay); els.chaosPanel.querySelector('#bossRest').addEventListener('click',planRestBlock);}
  function renderWeek(){const days=lastNDaysFrom(weekStart,7); ensureRecurringTasksForRange(days[0],days[6],true); els.weekLabel.textContent=`${formatShort(days[0])} → ${formatShort(days[6])}`; els.weekGrid.replaceChildren(); days.forEach(day=>{const col=document.createElement('article'); col.className='day-column '+(day===todayKey()?'today ':'')+(day===selectedDate?'selected':''); const tasks=tasksForDate(day); const done=tasks.filter(t=>t.status==='done').length; col.innerHTML=`<div class="day-head"><div><p class="day-name">${weekdayShort(day)}</p><p class="day-date">${formatShort(day)}</p></div><span class="badge ${day===todayKey()?'fuchsia':''}">${done}/${tasks.length}</span></div>${weekDayMini(day)}`; const btnJump=btn('open dag',()=>{selectedDate=day; els.plannerFilterDate.value=day; els.checkinDate.value=day; loadCheckin(day); setScreen('planner');},'ghost tiny'); col.append(btnJump); tasks.slice(0,6).forEach(t=>{const mini=document.createElement('div'); mini.className='mini-task '+t.status; mini.textContent=(t.isFocus?'★ ':'')+t.title; col.append(mini);}); if(!tasks.length) col.append(empty('leeg')); els.weekGrid.append(col);});}
  function jumpToDate(){const d=els.jumpDate.value||todayKey(); selectedDate=d; weekStart=startOfWeek(d); els.plannerFilterDate.value=d; els.checkinDate.value=d; loadCheckin(d); renderAll(); toast('Datum geopend: '+formatShort(d));}

  function renderPlanner(){const filterDate=els.plannerFilterDate.value; const status=els.plannerFilterStatus.value; const cat=els.plannerFilterCategory.value; if(filterDate) ensureRecurringTasksForRange(filterDate,filterDate,true); renderTaskTemplates(); let tasks=[...state.tasks].sort((a,b)=>a.date.localeCompare(b.date)||priorityWeight(b.priority)-priorityWeight(a.priority)); if(filterDate) tasks=tasks.filter(t=>t.date===filterDate); if(status!=='all') tasks=tasks.filter(t=>t.status===status); if(cat!=='all') tasks=tasks.filter(t=>t.category===cat); renderTaskCards(els.taskList,tasks,{compact:false}); renderChaosPanel();}
  function renderTaskTemplates(){els.taskTemplateButtons.replaceChildren(); state.taskTemplates.forEach(t=>{const b=document.createElement('button'); b.type='button'; b.className='template-card'; b.innerHTML=`<strong>${escapeHtml(t.name)}</strong><small>${escapeHtml(t.title)}</small>`; b.addEventListener('click',()=>{applyTemplateObject(t);}); els.taskTemplateButtons.append(b);});}
  function applyTaskTemplateToForm(){const t=state.taskTemplates.find(x=>x.id===els.taskTemplate.value); if(t) applyTemplateObject(t,false);}
  function applyTemplateObject(t,focusTitle=true){els.taskTitle.value=t.title; els.taskCategory.value=t.category; els.taskPriority.value=t.priority; els.taskSubtasks.value=t.subtasks.join('\n'); if(focusTitle) els.taskTitle.focus(); toast('Template geladen: '+t.name);}
  function addTask(){const title=els.taskTitle.value.trim(); if(!validateText(title,'taaknaam'))return; const subtasks=parseSubtasks(els.taskSubtasks.value); pushUndo('taak toevoegen'); const recurrence=els.taskRecurrence.value; const t={id:id('task'),title:safe(title,140),date:els.taskDate.value||todayKey(),category:els.taskCategory.value,priority:els.taskPriority.value,status:els.taskStatus.value,recurrence,recurrenceMaster:recurrence!=='none',recurrenceSourceId:null,templateId:els.taskTemplate.value==='none'?null:els.taskTemplate.value,isFocus:els.taskIsFocus.checked,subtasks,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}; if(t.isFocus) state.tasks.forEach(x=>{if(x.date===t.date)x.isFocus=false;}); state.tasks.push(t); els.taskTitle.value=''; els.taskSubtasks.value=''; els.taskIsFocus.checked=false; els.taskTemplate.value='none'; awardXp(5,'taak gepland','task:add:'+t.id); commit(recurrence==='none'?'Taak toegevoegd.':'Terugkerende taak toegevoegd.');}
  function renderTaskCards(container,tasks,opt={}){container.replaceChildren(); if(!tasks.length){container.append(empty('Geen taken.'));return;} tasks.forEach(t=>container.append(taskCard(t,opt)));}
  function taskCard(t,opt){const card=document.createElement('article'); card.className='task-card '+t.status+(t.isFocus?' focus':''); const rec=t.recurrence&&t.recurrence!=='none'?` · ${label(t.recurrence)}`:''; const progress=t.subtasks.length?` · ${t.subtasks.filter(s=>s.done).length}/${t.subtasks.length} subtaken`:''; card.innerHTML=`<div class="card-top"><div><p class="card-title">${t.isFocus?'★ ':''}${escapeHtml(t.title)}</p><p class="card-meta">${formatShort(t.date)} · ${label(t.category)} · ${label(t.priority)} · ${label(t.status)}${rec}${progress}</p></div><span class="badge ${t.isFocus?'warn':t.priority==='ritual'?'fuchsia':t.priority==='high'?'warn':''}">${t.isFocus?'focus':escapeHtml(t.priority)}</span></div>`; if(t.subtasks.length){const list=document.createElement('div'); list.className='subtasks'; t.subtasks.forEach(s=>{const row=document.createElement('div'); row.className='subtask '+(s.done?'done':''); row.innerHTML=`<button class="ghost tiny" type="button">${s.done?'✓':'○'}</button><span>${escapeHtml(s.title)}</span>`; row.querySelector('button').addEventListener('click',()=>toggleSubtask(t.id,s.id)); list.append(row);}); card.append(list);} const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn(nextStatusLabel(t.status),()=>cycleTask(t.id),'ghost tiny'),btn('+1 dag',()=>postponeTask(t.id),'ghost tiny'),btn(t.isFocus?'focus uit':'focus',()=>setFocusTask(t.id),'ghost tiny'),btn('klaar',()=>setTaskStatus(t.id,'done'),'primary tiny')); if(!opt.compact) actions.append(btn('wis',()=>deleteTask(t.id),'danger tiny')); card.append(actions); return card;}
  function cycleTask(taskId){const t=state.tasks.find(x=>x.id===taskId); if(!t)return; const wasDone=t.status==='done'; pushUndo('taakstatus'); t.status=t.status==='open'?'doing':t.status==='doing'?'done':'open'; t.updatedAt=new Date().toISOString(); if(t.status==='done'&&!wasDone)awardXp(t.isFocus?25:10,t.isFocus?'focus-taak klaar':'taak klaar','taskdone:'+t.id); syncBadges(); commit('Taakstatus aangepast.');}
  function setTaskStatus(taskId,status){const t=state.tasks.find(x=>x.id===taskId); if(!t)return; const wasDone=t.status==='done'; pushUndo('taakstatus'); t.status=status; if(status==='done') t.subtasks.forEach(s=>s.done=true); t.updatedAt=new Date().toISOString(); if(status==='done'&&!wasDone)awardXp(t.isFocus?25:10,t.isFocus?'focus-taak klaar':'taak klaar','taskdone:'+t.id); syncBadges(); commit('Taak op klaar gezet.');}
  function postponeTask(taskId){const t=state.tasks.find(x=>x.id===taskId); if(!t)return; pushUndo('taak doorschuiven'); t.date=addDays(t.date,1); t.isFocus=false; t.updatedAt=new Date().toISOString(); commit('Taak doorgeschoven.');}
  function setFocusTask(taskId){const t=state.tasks.find(x=>x.id===taskId); if(!t)return; pushUndo('focus-taak'); const next=!t.isFocus; state.tasks.forEach(x=>{if(x.date===t.date)x.isFocus=false;}); t.isFocus=next; commit(next?'Focus-taak gekozen.':'Focus-taak uitgezet.');}
  function toggleSubtask(taskId,subId){const t=state.tasks.find(x=>x.id===taskId); const s=t?.subtasks.find(x=>x.id===subId); if(!s)return; pushUndo('subtaak'); s.done=!s.done; if(t.subtasks.length && t.subtasks.every(x=>x.done)){const wasDone=t.status==='done'; t.status='done'; if(!wasDone)awardXp(t.isFocus?25:10,t.isFocus?'focus-taak klaar':'taak klaar','taskdone:'+t.id);} syncBadges(); commit('Subtaak aangepast.');}
  function deleteTask(taskId){const t=state.tasks.find(x=>x.id===taskId); if(!t)return; if(!confirm('Taak naar prullenbak verplaatsen?'))return; pushUndo('taak verwijderen'); trashItem('task',t); state.tasks=state.tasks.filter(x=>x.id!==taskId); commit('Taak naar prullenbak.');}
  function ensureRecurringTasksForRange(start,end,persist=false){let a=dateKey(start), b=dateKey(end); if(daysBetween(a,b)<0){const tmp=a; a=b; b=tmp;} const masters=state.tasks.filter(t=>t.recurrenceMaster&&t.recurrence!=='none').slice(0,100); if(!masters.length)return 0; const days=[]; let guard=0; for(let d=a; daysBetween(d,b)>=0 && guard<120; d=addDays(d,1),guard++) days.push(d); const existing=new Set(state.tasks.filter(t=>t.recurrenceSourceId).map(t=>`${t.recurrenceSourceId}|${t.date}`)); let created=0; masters.forEach(m=>days.forEach(day=>{if(day===m.date||!isDue(m,day))return; const key=`${m.id}|${day}`; if(existing.has(key))return; existing.add(key); state.tasks.push({...m,id:id('task'),date:day,status:'open',isFocus:false,subtasks:m.subtasks.map(s=>({...s,id:id('sub'),done:false})),recurrenceMaster:false,recurrenceSourceId:m.id,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); created++;})); if(created&&persist) saveStateObject(state); return created;}
  function isDue(master,day){const diff=daysBetween(master.date,day); if(diff<0)return false; const dow=new Date(day+'T12:00:00').getDay(); if(master.recurrence==='daily')return true; if(master.recurrence==='weekdays')return dow>=1&&dow<=5; if(master.recurrence==='weekly')return diff%7===0; return false;}

  function renderHabits(){renderHabitTemplates(); const habits=activeHabits(); els.habitList.replaceChildren(); if(!habits.length)els.habitList.append(empty('Nog geen gewoontes.')); habits.forEach(h=>els.habitList.append(habitCard(h))); renderHabitDetail(); renderMissedHabitAnalysis();}
  function renderHabitTemplates(){els.habitTemplateButtons.replaceChildren(); state.habitTemplates.forEach(t=>{const b=document.createElement('button'); b.type='button'; b.className='template-card'; b.innerHTML=`<strong>${escapeHtml(t.title)}</strong><small>${escapeHtml(label(t.category))} · min: ${escapeHtml(t.minimum||'open')}</small>`; b.addEventListener('click',()=>{els.habitTitle.value=t.title; els.habitCategory.value=t.category; els.habitMinimum.value=t.minimum||''; els.habitTitle.focus();}); els.habitTemplateButtons.append(b);});}
  function addHabit(){const title=els.habitTitle.value.trim(); if(!validateText(title,'gewoonte'))return; pushUndo('habit toevoegen'); if(els.habitFocusWeek.checked) state.habits.forEach(h=>h.focusWeek=false); const h={id:id('habit'),title:safe(title,90),category:els.habitCategory.value,schedule:'flexible',minimum:safe(els.habitMinimum.value,90),focusWeek:els.habitFocusWeek.checked,logs:[],createdAt:new Date().toISOString(),archived:false}; state.habits.push(h); selectedHabitId=h.id; els.habitTitle.value=''; els.habitMinimum.value=''; els.habitFocusWeek.checked=false; commit('Gewoonte toegevoegd.');}
  function habitCard(h){const done=isHabitDone(h,todayKey()); const card=document.createElement('article'); card.className='habit-card '+(done?'done':''); card.innerHTML=`<div class="card-top"><div><p class="card-title">${h.focusWeek?'★ ':''}${escapeHtml(h.title)}</p><p class="card-meta">${label(h.category)} · hard ${habitHardStreak(h)} · zacht ${habitSoftStreak(h)}${h.minimum?' · min: '+escapeHtml(h.minimum):''}</p></div><span class="badge ${h.focusWeek?'warn':done?'fuchsia':''}">${done?'done':h.focusWeek?'weekfocus':'open'}</span></div>`; const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn(done?'vandaag uit':'vandaag done',()=>toggleHabit(h.id,todayKey()),'primary tiny'),btn('detail',()=>{selectedHabitId=h.id;renderHabits();},'ghost tiny'),btn(h.focusWeek?'focus uit':'weekfocus',()=>setHabitFocusWeek(h.id),'ghost tiny'),btn('archiveer',()=>archiveHabit(h.id),'danger tiny')); card.append(actions); return card;}
  function renderHabitMini(container,habits){container.replaceChildren(); if(!habits.length){container.append(empty('Geen gewoontes.'));return;} habits.slice(0,8).forEach(h=>{const done=isHabitDone(h,todayKey()); const card=document.createElement('article'); card.className='habit-card '+(done?'done':''); card.innerHTML=`<div class="card-top"><div><p class="card-title">${h.focusWeek?'★ ':''}${escapeHtml(h.title)}</p><p class="card-meta">${label(h.category)}${h.minimum?' · min: '+escapeHtml(h.minimum):''}</p></div><span class="badge ${done?'fuchsia':''}">${done?'done':'open'}</span></div>`; const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn(done?'uit':'done',()=>toggleHabit(h.id,todayKey()),'primary tiny'),btn('detail',()=>{selectedHabitId=h.id;setScreen('habits');},'ghost tiny')); card.append(actions); container.append(card);});}
  function renderHabitDetail(){const h=state.habits.find(x=>x.id===selectedHabitId)||activeHabits()[0]; if(!h){els.habitDetail.innerHTML='<div class="empty">Geen habit geselecteerd.</div>';return;} selectedHabitId=h.id; const days=lastNDays(14).reverse(); const misses=lastNDays(14).filter(d=>!isHabitDone(h,d)).length; els.habitDetail.innerHTML=`<div class="detail-box"><div class="panel-head"><div><p class="eyebrow">HABIT DETAIL</p><h3>${escapeHtml(h.title)}</h3><p class="muted">Minimumversie: ${escapeHtml(h.minimum||'nog niet ingesteld')}.</p></div><span class="pill fuchsia">zacht ${habitSoftStreak(h)}</span></div><div class="stats-grid">${stat('Hard streak',habitHardStreak(h))+stat('Zachte streak',habitSoftStreak(h))+stat('Weekscore',habitWeekCount(h)+'/7')+stat('Misses 14d',misses)}</div><div class="timeline" title="Laatste 14 dagen">${days.map(d=>`<span class="dot ${isHabitDone(h,d)?'on':''}" title="${d}"></span>`).join('')}</div><p class="muted" style="margin-top:12px">Analyse: ${habitMissReason(h)}</p></div>`;}
  function toggleHabit(habitId,date){const h=state.habits.find(x=>x.id===habitId); if(!h)return; pushUndo('habit togglen'); const log=h.logs.find(l=>l.date===date); if(log) log.done=!log.done; else h.logs.push({date,done:true}); if(isHabitDone(h,date))awardXp(10,'habit done','habit:'+habitId+':'+date); syncBadges(); commit('Habit aangepast.');}
  function setHabitFocusWeek(habitId){const h=state.habits.find(x=>x.id===habitId); if(!h)return; pushUndo('habit weekfocus'); const next=!h.focusWeek; state.habits.forEach(x=>x.focusWeek=false); h.focusWeek=next; commit(next?'Habit focus van de week.':'Weekfocus uitgezet.');}
  function archiveHabit(habitId){const h=state.habits.find(x=>x.id===habitId); if(!h)return; if(!confirm('Gewoonte archiveren?'))return; pushUndo('habit archiveren'); h.archived=true; trashItem('habit',h); if(selectedHabitId===habitId) selectedHabitId=null; commit('Gewoonte gearchiveerd.');}
  function activeHabits(){return state.habits.filter(h=>!h.archived);} function isHabitDone(h,d){return h.logs.some(l=>l.date===d&&l.done);} function habitHardStreak(h){let c=0; for(let d=todayKey(),guard=0; guard<365; d=addDays(d,-1),guard++){if(isHabitDone(h,d))c++; else break;} return c;} function habitSoftStreak(h){let c=0,miss=0; for(let d=todayKey(),guard=0; guard<365; d=addDays(d,-1),guard++){if(isHabitDone(h,d)){c++; continue;} miss++; if(miss>1)break; c++;} return c;} function habitWeekCount(h){return lastNDays(7).filter(d=>isHabitDone(h,d)).length;}
  function habitMissReason(h){const week=lastNDays(7); const misses=week.filter(d=>!isHabitDone(h,d)).length; if(misses===0)return 'Deze week volledig raak.'; if(h.minimum)return `${misses} gemist. Minimumversie gebruiken: “${h.minimum}”.`; return `${misses} gemist. Maak een minimumversie zodat de drempel lager wordt.`;}
  function renderMissedHabitAnalysis(){const lines=activeHabits().map(h=>({h,miss:7-habitWeekCount(h)})).filter(x=>x.miss>0).sort((a,b)=>b.miss-a.miss).slice(0,5); els.missedHabitPanel.innerHTML=lines.length?`<ul class="muted">${lines.map(x=>`<li><strong>${escapeHtml(x.h.title)}</strong>: ${x.miss}/7 gemist. ${x.h.minimum?'Minimum: '+escapeHtml(x.h.minimum):'Stel een minimumversie in.'}</li>`).join('')}</ul>`:'<p class="muted">Geen gemiste habits deze week. Goed ritme.</p>';}

  function renderProjects(){renderProjectOptions(); renderProjectList(); renderProjectDetail(); renderProjectLogs();}
  function renderProjectOptions(){const projects=activeProjects(); const opts=projects.map(p=>{const o=document.createElement('option'); o.value=p.name; return o;}); els.projectNameList.replaceChildren(...opts); syncSearchProjectSelect(projects);}
  function syncSearchProjectSelect(projects=activeProjects()){const current=els.searchProject.value||'all'; fillSelect(els.searchProject,['all',...projects.map(p=>p.id)], v=>v==='all'?'Alle projecten':projectName(v)); els.searchProject.value=projects.some(p=>p.id===current)?current:'all';}
  function activeProjects(){return state.projects.filter(p=>!p.archived&&p.status!=='archived');}
  function addProject(){const name=els.projectNameNew.value.trim(); if(!validateText(name,'projectnaam'))return; pushUndo('project toevoegen'); const p={id:id('project'),name:safe(name,80),domain:els.projectDomain.value,status:els.projectStatusNew.value,goals:[],createdAt:new Date().toISOString(),archived:false}; const goal=els.projectGoalNew.value.trim(); if(goal)p.goals.push({id:id('goal'),title:safe(goal,120),done:false,createdAt:new Date().toISOString()}); state.projects.push(p); selectedProjectId=p.id; els.projectNameNew.value=''; els.projectGoalNew.value=''; commit('Project toegevoegd.');}
  function renderProjectList(){els.projectList.replaceChildren(); const projects=activeProjects(); if(!projects.length)els.projectList.append(empty('Geen projecten.')); projects.forEach(p=>{const logs=state.projectLogs.filter(l=>l.projectId===p.id); const card=document.createElement('article'); card.className='project-card'; card.innerHTML=`<div class="card-top"><div><p class="card-title">${escapeHtml(p.name)}</p><p class="card-meta">${label(p.domain)} · ${label(p.status)} · ${logs.length} logs · doelen ${p.goals.filter(g=>g.done).length}/${p.goals.length}</p></div><span class="badge ${p.id===selectedProjectId?'fuchsia':''}">${projectMinutesThisWeek(p.id)} min</span></div>`; const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn('selecteer',()=>{selectedProjectId=p.id; renderProjects();},'primary tiny'),btn('status +',()=>cycleProjectStatus(p.id),'ghost tiny'),btn('archiveer',()=>archiveProject(p.id),'danger tiny')); card.append(actions); els.projectList.append(card);});}
  function renderProjectDetail(){const p=state.projects.find(x=>x.id===selectedProjectId)||activeProjects()[0]; if(!p){els.projectDetail.innerHTML='<div class="empty">Geen project geselecteerd.</div>';return;} selectedProjectId=p.id; const logs=state.projectLogs.filter(l=>l.projectId===p.id); const mins=logs.reduce((s,l)=>s+l.durationMinutes,0); const outputs=[...new Set(logs.flatMap(l=>l.outputs))]; const open=backlogFor(p.id).filter(b=>b.status==='open'); els.projectDetail.innerHTML=`<div class="detail-box"><div class="panel-head"><div><p class="eyebrow">PROJECT DETAIL</p><h3>${escapeHtml(p.name)}</h3><p class="muted">Status: ${label(p.status)} · projectdoelen + backlog + output tracker.</p></div><span class="pill fuchsia">${mins} min</span></div><div class="stats-grid">${stat('Logs',logs.length)+stat('Backlog open',open.length)+stat('Deze week',projectMinutesThisWeek(p.id)+' min')+stat('Outputs',outputs.length)}</div><h3 style="margin-top:14px">Doelen</h3><div class="goal-list" id="selectedGoals"></div><h3 style="margin-top:14px">Backlog</h3><div id="selectedBacklog" class="card-list"></div></div>`; const goalList=els.projectDetail.querySelector('#selectedGoals'); if(!p.goals.length)goalList.append(empty('Nog geen doelen.')); p.goals.forEach(g=>goalList.append(goalRow(p.id,g))); const list=els.projectDetail.querySelector('#selectedBacklog'); const items=backlogFor(p.id); if(!items.length)list.append(empty('Nog geen backlog.')); items.forEach(b=>list.append(backlogCard(b)));}
  function goalRow(projectId,g){const row=document.createElement('div'); row.className='goal '+(g.done?'done':''); row.innerHTML=`<span>${escapeHtml(g.title)}</span>`; row.append(btn(g.done?'open':'done',()=>toggleGoal(projectId,g.id),'ghost tiny')); return row;}
  function addProjectGoal(){const p=state.projects.find(x=>x.id===selectedProjectId); const title=els.projectGoalTitle.value.trim(); if(!p||!validateText(title,'projectdoel'))return; pushUndo('projectdoel'); p.goals.push({id:id('goal'),title:safe(title,120),done:false,createdAt:new Date().toISOString()}); els.projectGoalTitle.value=''; commit('Projectdoel toegevoegd.');}
  function toggleGoal(projectId,goalId){const p=state.projects.find(x=>x.id===projectId); const g=p?.goals.find(x=>x.id===goalId); if(!g)return; pushUndo('projectdoel'); g.done=!g.done; commit('Projectdoel aangepast.');}
  function cycleProjectStatus(projectId){const p=state.projects.find(x=>x.id===projectId); if(!p)return; pushUndo('projectstatus'); const idx=PROJECT_STATUSES.indexOf(p.status); p.status=PROJECT_STATUSES[(idx+1)%PROJECT_STATUSES.length]; if(p.status==='archived')p.archived=true; commit('Projectstatus aangepast.');}
  function addBacklog(){const p=state.projects.find(x=>x.id===selectedProjectId); const title=els.backlogTitle.value.trim(); if(!p||!validateText(title,'backlog-item'))return; pushUndo('backlog toevoegen'); state.projectBacklog.push({id:id('backlog'),projectId:p.id,title:safe(title,140),priority:els.backlogPriority.value,status:'open',createdAt:new Date().toISOString()}); els.backlogTitle.value=''; commit('Backlog toegevoegd.');}
  function backlogCard(b){const card=document.createElement('article'); card.className='backlog-card '+b.status; card.innerHTML=`<div class="card-top"><div><p class="card-title">${escapeHtml(b.title)}</p><p class="card-meta">${projectName(b.projectId)} · ${label(b.priority)} · ${label(b.status)}</p></div><span class="badge ${b.priority==='high'||b.priority==='ritual'?'warn':''}">${escapeHtml(b.priority)}</span></div>`; const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn(b.status==='done'?'open':'klaar',()=>toggleBacklog(b.id),'ghost tiny'),btn('plan vandaag',()=>backlogToTask(b.id,todayKey()),'primary tiny'),btn('wis',()=>deleteBacklog(b.id),'danger tiny')); card.append(actions); return card;}
  function backlogFor(projectId){return state.projectBacklog.filter(b=>b.projectId===projectId).sort((a,b)=>Number(a.status==='done')-Number(b.status==='done')||priorityWeight(b.priority)-priorityWeight(a.priority));}
  function toggleBacklog(idb){const b=state.projectBacklog.find(x=>x.id===idb); if(!b)return; pushUndo('backlog'); b.status=b.status==='done'?'open':'done'; commit('Backlog aangepast.');}
  function backlogToTask(idb,date){const b=state.projectBacklog.find(x=>x.id===idb); if(!b)return; pushUndo('backlog naar taak'); state.tasks.push({id:id('task'),title:b.title,date,category:'projecten',priority:b.priority,status:'open',recurrence:'none',recurrenceMaster:false,recurrenceSourceId:null,projectId:b.projectId,isFocus:false,subtasks:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); b.status='done'; commit('Backlog naar dagtaak gestuurd.');}
  function deleteBacklog(idb){const b=state.projectBacklog.find(x=>x.id===idb); if(!b)return; if(!confirm('Backlog-item naar prullenbak?'))return; pushUndo('backlog verwijderen'); trashItem('backlog',b); state.projectBacklog=state.projectBacklog.filter(x=>x.id!==idb); commit('Backlog naar prullenbak.');}
  function archiveProject(pid){const p=state.projects.find(x=>x.id===pid); if(!p)return; if(!confirm('Project archiveren?'))return; pushUndo('project archiveren'); p.archived=true; p.status='archived'; trashItem('project',p); if(selectedProjectId===pid) selectedProjectId=activeProjects()[0]?.id||null; commit('Project gearchiveerd.');}
  function addProjectLog(){const name=els.projectLogProject.value.trim()||'Daily Brrr'; let p=state.projects.find(x=>x.name.toLowerCase()===name.toLowerCase()); pushUndo('projectlog toevoegen'); if(!p){p={id:id('project'),name:safe(name,80),domain:'hobby',status:'active',goals:[],createdAt:new Date().toISOString(),archived:false}; state.projects.push(p);} const log={id:id('plog'),date:els.projectLogDate.value||todayKey(),projectId:p.id,project:p.name,type:els.projectLogType.value,durationMinutes:clamp(num(els.projectLogDuration.value),0,1440),creativeState:els.projectLogState.value,outputs:els.projectLogOutput.value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>safe(x,80)),note:safe(els.projectLogNote.value,1200),createdAt:new Date().toISOString()}; state.projectLogs.push(log); selectedProjectId=p.id; els.projectLogDuration.value=''; els.projectLogOutput.value=''; els.projectLogNote.value=''; awardXp(20,'projectlog','projectlog:'+log.id); syncBadges(); commit('Projectlog opgeslagen.');}
  function renderProjectLogs(){const logs=[...state.projectLogs].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)).slice(0,30); els.projectLogList.replaceChildren(); if(!logs.length){els.projectLogList.append(empty('Nog geen projectlogs.'));return;} logs.forEach(l=>{const card=document.createElement('article'); card.className='log-card'; card.innerHTML=`<div class="card-top"><div><p class="card-title">${escapeHtml(projectName(l.projectId))}</p><p class="card-meta">${formatShort(l.date)} · ${escapeHtml(l.type)} · ${l.durationMinutes} min · ${escapeHtml(l.creativeState||'')}</p>${l.outputs.length?`<p class="card-meta">Output: ${l.outputs.map(escapeHtml).join(', ')}</p>`:''}${l.note?`<p class="muted" style="margin-top:6px">${escapeHtml(l.note)}</p>`:''}</div><span class="badge fuchsia">log</span></div>`; els.projectLogList.append(card);});}
  function projectMinutesThisWeek(projectId){const days=lastNDaysFrom(startOfWeek(todayKey()),7); return state.projectLogs.filter(l=>l.projectId===projectId&&days.includes(l.date)).reduce((s,l)=>s+l.durationMinutes,0);}
  function projectName(idp){return state.projects.find(p=>p.id===idp)?.name||'Project';}

  function loadCheckin(date){const c=state.checkins[date]||{}; els.checkinDate.value=date; els.moodLabel.value=c.moodLabel||''; SCORE_KEYS.forEach(k=>setRange(k,c[k]??5)); els.checkinNote.value=c.note||'';}
  function setRange(k,v){els[k+'Range'].value=v; els[k+'Value'].textContent=v;}
  function saveCheckin(){const d=els.checkinDate.value||todayKey(); if(!hasWorkScheduleForDate(d)){renderCheckinGate(d); toast('Vul eerst de werkuren van deze week in.'); els.workSchedulePanel.scrollIntoView({behavior:'smooth'}); return;} pushUndo('check-in'); state.checkins[d]={date:d,moodLabel:safe(els.moodLabel.value,80),energy:num(els.energyRange.value),focus:num(els.focusRange.value),motivation:num(els.motivationRange.value),creativity:num(els.creativityRange.value),stress:num(els.stressRange.value),note:safe(els.checkinNote.value,1600),createdAt:state.checkins[d]?.createdAt||new Date().toISOString()}; awardXp(15,'check-in','checkin:'+d); syncBadges(); commit('Check-in opgeslagen.');}

  function renderDashboard(){const days=lastNDays(7); const tasksDone=days.map(d=>tasksForDate(d).filter(t=>t.status==='done').length); const minutes=days.map(d=>state.projectLogs.filter(l=>l.date===d).reduce((s,l)=>s+l.durationMinutes,0)); const habitsDone=days.map(d=>activeHabits().filter(h=>isHabitDone(h,d)).length); const focus=days.map(d=>state.checkins[d]?.focus||0); const totalMin=minutes.reduce((a,b)=>a+b,0); const doneTotal=tasksDone.reduce((a,b)=>a+b,0); els.dashboardSummary.innerHTML=`<div class="stats-grid">${stat('Taken klaar',doneTotal)+stat('Projectminuten',totalMin)+stat('Habit hits',habitsDone.reduce((a,b)=>a+b,0))+stat('Check-ins',days.filter(d=>state.checkins[d]).length+'/7')}</div>`; const sections={weekreport:weekReportSection(days,tasksDone,minutes,habitsDone,focus),charts:chartsSection(days,tasksDone,minutes,habitsDone,focus),heatmap:heatmapSection(),works:worksSection(days,tasksDone,minutes,habitsDone,focus),sabotage:sabotageSection(days,tasksDone,minutes,habitsDone,focus)}; const orders={default:['weekreport','charts','heatmap','works','sabotage'],focus:['works','sabotage','weekreport','charts','heatmap'],project:['weekreport','works','charts','heatmap','sabotage'],compact:['weekreport','works','sabotage']}; const order=orders[state.ui.dashboardLayout||'default']||orders.default; els.dashboardDynamic.replaceChildren(...order.map(k=>sections[k]));}
  function weekReportSection(days,tasksDone,minutes,habitsDone,focus){const avgFocus=avg(focus.filter(Boolean)); const el=document.createElement('section'); el.className='panel'; el.innerHTML=`<div class="panel-head"><div><p class="eyebrow">E14 WEEKRAPPORT</p><h3>Automatische weekreview</h3></div></div><p class="muted">Deze week: ${tasksDone.reduce((a,b)=>a+b,0)} taken klaar, ${minutes.reduce((a,b)=>a+b,0)} projectminuten, ${habitsDone.reduce((a,b)=>a+b,0)} habit hits en gemiddelde focus ${avgFocus}/10. Beste creatieve dag: ${bestDayLabel(days,minutes)}.</p>`; return el;}
  function chartsSection(days,tasksDone,minutes,habitsDone,focus){const wrap=document.createElement('div'); wrap.className='desktop-grid'; wrap.append(chartEl('Taken klaar',days,tasksDone,Math.max(1,...tasksDone)),chartEl('Projectminuten',days,minutes,Math.max(30,...minutes)),chartEl('Habits',days,habitsDone,Math.max(1,activeHabits().length)),chartEl('Focus',days,focus,10)); return wrap;}
  function chartEl(title,days,vals,max){const wrap=document.createElement('section'); wrap.className='panel'; wrap.innerHTML=`<div class="panel-head"><div><p class="eyebrow">E1 WEEKGRAFIEK</p><h3>${escapeHtml(title)}</h3></div></div><div class="chart"></div>`; const chart=wrap.querySelector('.chart'); days.forEach((d,i)=>{const pct=Math.round((vals[i]/max)*100); chart.insertAdjacentHTML('beforeend',`<div class="bar-row"><span>${weekdayShort(d)}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><strong>${vals[i]}</strong></div>`);}); return wrap;}
  function heatmapSection(){const sec=document.createElement('section'); sec.className='panel'; sec.innerHTML='<div class="panel-head"><div><p class="eyebrow">E3 HEATMAP</p><h3>Laatste 35 dagen</h3><p class="muted">Tik een cel om die datum te openen.</p></div></div><div class="heatmap"></div>'; const heat=sec.querySelector('.heatmap'); lastNDays(35).forEach(d=>{const score=tasksForDate(d).filter(t=>t.status==='done').length+activeHabits().filter(h=>isHabitDone(h,d)).length+Math.min(3,Math.floor(state.projectLogs.filter(l=>l.date===d).reduce((s,l)=>s+l.durationMinutes,0)/30)); const level=score===0?0:score<2?1:score<4?2:score<6?3:4; const cell=document.createElement('button'); cell.type='button'; cell.className='heat-cell'; cell.dataset.level=String(level); cell.title=`${d} · score ${score}`; cell.addEventListener('click',()=>{selectedDate=d; weekStart=startOfWeek(d); els.plannerFilterDate.value=d; setScreen('planner');}); heat.append(cell);}); return sec;}
  function worksSection(days,tasksDone,minutes,habitsDone,focus){const maxMin=Math.max(...minutes); const highFocusDays=days.filter(d=>(state.checkins[d]?.focus||0)>=7).length; const el=document.createElement('section'); el.className='panel'; el.innerHTML=`<div class="panel-head"><div><p class="eyebrow">E18 WAT WERKT</p><h3>Wat werkt voor mij?</h3></div><span class="pill fuchsia">regelbasis</span></div><ul class="muted"><li>${maxMin>0?'Projectwerk lukt het best op '+bestDayLabel(days,minutes)+'.':'Nog meer projectlogs nodig voor een patroon.'}</li><li>${highFocusDays?highFocusDays+' dagen hadden focus 7+. Gebruik die dagen voor deep work.':'Nog geen hoge-focus dagen gelogd.'}</li><li>${habitsDone.reduce((a,b)=>a+b,0)>0?'Minimum habits houden momentum vast.':'Start met één minimum habit.'}</li></ul>`; return el;}
  function sabotageSection(days,tasksDone,minutes,habitsDone,focus){const todayOpen=tasksForDate(todayKey()).filter(t=>t.status!=='done').length; const stressDays=days.filter(d=>(state.checkins[d]?.stress||0)>=7).length; const missed=activeHabits().reduce((s,h)=>s+(7-habitWeekCount(h)),0); const el=document.createElement('section'); el.className='panel warning-panel'; el.innerHTML=`<div class="panel-head"><div><p class="eyebrow">E19 SABOTAGE</p><h3>Wat saboteert mij?</h3></div><span class="pill warn">check</span></div><ul class="muted"><li>${todayOpen>7?'Vandaag te veel open taken: '+todayOpen+'.':'Takenload vandaag is beheersbaar.'}</li><li>${stressDays?stressDays+' stressdagen deze week.':'Stress niet opvallend hoog deze week.'}</li><li>${missed?'Gemiste habits: '+missed+'. Gebruik minimumversies.':'Habits lopen strak.'}</li></ul>`; return el;}

  function renderSearch(){syncSearchProjectSelect(); const q=els.globalSearch.value.trim().toLowerCase(); const cat=els.searchCategory.value; const pid=els.searchProject.value; const date=els.searchDate.value; const results=[]; const match=(txt)=>!q||String(txt||'').toLowerCase().includes(q); state.tasks.forEach(t=>{if(cat!=='all'&&t.category!==cat)return; if(date&&t.date!==date)return; if(pid!=='all'&&t.projectId!==pid)return; if(match(t.title)||t.subtasks.some(s=>match(s.title))) results.push({type:'Taak',title:t.title,meta:`${t.date} · ${label(t.category)} · ${label(t.status)}`,open:()=>{els.plannerFilterDate.value=t.date;setScreen('planner');}});}); activeHabits().forEach(h=>{if(cat!=='all'&&h.category!==cat)return; if(match(h.title)||match(h.minimum)) results.push({type:'Habit',title:h.title,meta:`${label(h.category)} · week ${habitWeekCount(h)}/7`,open:()=>{selectedHabitId=h.id;setScreen('habits');}});}); activeProjects().forEach(p=>{if(cat!=='all'&&p.domain!==cat)return; if(pid!=='all'&&p.id!==pid)return; if(match(p.name)||p.goals.some(g=>match(g.title))) results.push({type:'Project',title:p.name,meta:`${label(p.domain)} · ${label(p.status)}`,open:()=>{selectedProjectId=p.id;setScreen('projects');}});}); state.projectBacklog.forEach(b=>{if(pid!=='all'&&b.projectId!==pid)return; if(match(b.title)) results.push({type:'Backlog',title:b.title,meta:`${projectName(b.projectId)} · ${label(b.priority)} · ${label(b.status)}`,open:()=>{selectedProjectId=b.projectId;setScreen('projects');}});}); state.projectLogs.forEach(l=>{if(date&&l.date!==date)return; if(pid!=='all'&&l.projectId!==pid)return; if(match(l.note)||match(l.type)||l.outputs.some(match)) results.push({type:'Projectlog',title:projectName(l.projectId),meta:`${l.date} · ${l.durationMinutes} min · ${l.outputs.join(', ')}`,open:()=>setScreen('projects')});}); Object.values(state.checkins).forEach(c=>{if(date&&c.date!==date)return; if(match(c.note)||match(c.moodLabel)) results.push({type:'Check-in',title:c.moodLabel||'Check-in',meta:`${c.date} · focus ${c.focus}/10`,open:()=>{els.checkinDate.value=c.date;loadCheckin(c.date);setScreen('checkin');}});}); els.searchResults.replaceChildren(); if(!results.length){els.searchResults.append(empty('Geen resultaten.'));return;} results.slice(0,80).forEach(r=>{const card=document.createElement('article'); card.className='result-card'; card.innerHTML=`<div class="card-top"><div><p class="card-title">${escapeHtml(r.title)}</p><p class="card-meta">${escapeHtml(r.type)} · ${escapeHtml(r.meta)}</p></div><span class="badge blue">zoek</span></div>`; card.append(btn('open',r.open,'primary tiny')); els.searchResults.append(card);});}
  function clearSearch(){els.globalSearch.value=''; els.searchCategory.value='all'; els.searchProject.value='all'; els.searchDate.value=''; renderSearch();}

  function renderSettings(){
    const size=new Blob([JSON.stringify(state)]).size;
    els.storageInfo.textContent=`v${APP_VERSION} · ${Math.round(size/1024)} KB lokaal · export ${state.lastExportAt?formatDateTime(state.lastExportAt):'nog niet'} · import ${state.lastImportAt?formatDateTime(state.lastImportAt):'nog niet'} · repair ${state.lastRepairAt?formatDateTime(state.lastRepairAt):'nog niet'}`;
    renderInstallGuide();
    renderDiagnostics(size);
    renderTrash();
  }
  function renderDiagnostics(size){
    if(!els.diagnosticsPanel)return;
    const c=counts(state);
    const issues=diagnoseState();
    const cards=[
      ['Versie',`app ${APP_VERSION} / storage ${state.version||'?'}`,'ok'],
      ['Opslag',`${Math.round(size/1024)} KB lokaal`,'ok'],
      ['Render cycles',String(renderCycle),'ok'],
      ['Data-items',`taken ${c.tasks}, habits ${c.habits}, logs ${c.logs}`,'ok'],
      ['Migratie',`actief: ${DB_KEY}`,'ok'],
      ['Installatie',installStatusText(),'ok'],
      ['Issues',issues.length?issues.join(' · '):'geen gevonden',issues.length?'warn':'ok'],
      ['Laatste fout',lastError?`${lastError.screen}: ${lastError.message}`:'geen','ok'],
      ['Undo',`${undoStack.length} snapshots`,'ok']
    ];
    els.diagnosticsPanel.innerHTML=cards.map(([title,value,type])=>`<div class="diagnostic-card ${type==='warn'?'warn':''}"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(value)}</small></div>`).join('');
  }
  function diagnoseState(){
    const issues=[];
    const taskIds=new Set();
    state.tasks.forEach(t=>{if(taskIds.has(t.id))issues.push('dubbele taak-id'); taskIds.add(t.id); if(!/^\d{4}-\d{2}-\d{2}$/.test(t.date))issues.push('taakdatum');});
    state.projectLogs.forEach(l=>{if(!state.projects.some(p=>p.id===l.projectId))issues.push('projectlog zonder project');});
    Object.keys(state.checkins||{}).forEach(d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d))issues.push('check-in datum');});
    return [...new Set(issues)].slice(0,6);
  }
  function debounce(fn,delay=120){
    let timer=null;
    return (...args)=>{clearTimeout(timer); timer=setTimeout(()=>fn(...args),delay);};
  }

  function backupObject(){const data=normalizeState(state); const json=JSON.stringify(data); return {app:'Daily Brrr',version:APP_VERSION,storageVersion:STORAGE_VERSION,exportedAt:new Date().toISOString(),checksum:checksum(json),counts:counts(data),data};}
  function exportJson(){state.lastExportAt=new Date().toISOString(); saveStateObject(state); const payload=JSON.stringify(backupObject(),null,2); download(`daily-brrr-v0.97-backup-${todayKey()}.json`,payload,'application/json'); renderSettings(); toast('JSON backup gemaakt.');}
  async function copyJson(){try{await navigator.clipboard.writeText(JSON.stringify(backupObject(),null,2)); toast('Backup JSON gekopieerd.');}catch{toast('Kopiëren lukte niet. Gebruik download.');}}
  function exportCsvModule(module){let rows=[]; if(module==='tasks') rows=state.tasks.map(t=>({date:t.date,title:t.title,category:t.category,priority:t.priority,status:t.status,focus:t.isFocus,subtasks:t.subtasks.map(s=>s.title).join('|')})); if(module==='habits') rows=state.habits.map(h=>({title:h.title,category:h.category,minimum:h.minimum,focusWeek:h.focusWeek,weekCount:habitWeekCount(h),archived:h.archived})); if(module==='projects') rows=[...state.projects.map(p=>({type:'project',name:p.name,domain:p.domain,status:p.status,minutes:state.projectLogs.filter(l=>l.projectId===p.id).reduce((s,l)=>s+l.durationMinutes,0),goals:p.goals.map(g=>g.title).join('|')})),...state.projectLogs.map(l=>({type:'log',name:projectName(l.projectId),domain:'',status:l.date,minutes:l.durationMinutes,goals:l.outputs.join('|')}))]; if(!rows.length)return toast('Geen data voor CSV.'); download(`daily-brrr-v0.97-${module}-${todayKey()}.csv`,toCsv(rows),'text/csv;charset=utf-8'); toast('CSV export: '+module);}
  async function previewImport(e){const file=e.target.files?.[0]; if(!file)return; try{const parsed=JSON.parse(await file.text()); const data=parsed.data||parsed; pendingImport=normalizeState(data); const current=counts(state), incoming=counts(pendingImport); els.importPreview.classList.add('active'); els.importPreview.innerHTML=`<div class="panel-head"><div><p class="eyebrow">IMPORT PREVIEW</p><h3>Controle vóór toepassen</h3><p class="muted">I4: import maakt een undo-snapshot vóór overschrijven.</p></div></div><div class="preview-grid">${previewCards('Huidig',current)+previewCards('Import',incoming)}</div>`; toast('Import-preview klaar.');}catch(err){pendingImport=null; toast('Importbestand is niet geldig.'); console.warn(err);} finally{e.target.value='';}}
  function previewCards(title,c){return `<div class="preview-card"><strong>${title}</strong><p class="muted">Taken: ${c.tasks}<br>Habits: ${c.habits}<br>Projecten: ${c.projects}<br>Backlog: ${c.backlog}<br>Logs: ${c.logs}<br>Check-ins: ${c.checkins}<br>Trash: ${c.trash}</p></div>`;}
  function applyImport(){if(!pendingImport)return toast('Geen import klaar.'); pushUndo('import toepassen'); state=pendingImport; state.lastImportAt=new Date().toISOString(); pendingImport=null; els.importPreview.classList.remove('active'); applyUiPrefs(); commit('Import toegepast. Undo beschikbaar.');}
  function cancelImport(){pendingImport=null; els.importPreview.classList.remove('active'); els.importPreview.innerHTML=''; toast('Import geannuleerd.');}
  function repairData(){
    pushUndo('data repair');
    state=normalizeState(state);
    if(selectedHabitId&&!state.habits.some(h=>h.id===selectedHabitId)) selectedHabitId=activeHabits()[0]?.id||null;
    if(selectedProjectId&&!state.projects.some(p=>p.id===selectedProjectId)) selectedProjectId=activeProjects()[0]?.id||null;
    lastError=null;
    state.lastRepairAt=new Date().toISOString();
    commit('Data repair uitgevoerd.');
  }
  function generateTestData(){if(!confirm('Testdata toevoegen aan je huidige lokale data?'))return; pushUndo('testdata toevoegen'); const start=addDays(todayKey(),-6); for(let i=0;i<7;i++){const d=addDays(start,i); state.tasks.push({id:id('task'),title:`Demo taak ${i+1}`,date:d,category:i%2?'hobby':'coding',priority:i%3?'normal':'high',status:i%2?'done':'open',recurrence:'none',recurrenceMaster:false,recurrenceSourceId:null,isFocus:i===6,subtasks:[{id:id('sub'),title:'kleine stap',done:i%2===1}],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); state.checkins[d]={date:d,moodLabel:i%2?'flow':'ok',energy:5+i%4,focus:4+i%5,motivation:5,creativity:6,stress:i%3,note:'demo check-in',createdAt:new Date().toISOString()}; activeHabits().slice(0,3).forEach((h,idx)=>h.logs.push({date:d,done:(i+idx)%2===0})); } const p=activeProjects()[0]; if(p){for(let i=0;i<5;i++)state.projectLogs.push({id:id('plog'),date:addDays(todayKey(),-i),projectId:p.id,project:p.name,type:'coding',durationMinutes:30+i*10,creativeState:'technisch bezig',outputs:['demo output'],note:'demo log',createdAt:new Date().toISOString()});} commit('Testdata toegevoegd.');}
  function resetData(){if(!confirm('Alle Daily Brrr data wissen? Maak eerst een backup als je twijfelt.'))return; pushUndo('reset data'); state=createDefaultState(); selectedHabitId=state.habits[0]?.id||null; selectedProjectId=state.projects[0]?.id||null; applyUiPrefs(); commit('Data gereset. Undo is nog mogelijk zolang deze sessie open is.');}
  function counts(s){return {tasks:s.tasks?.length||0,habits:s.habits?.length||0,projects:s.projects?.length||0,backlog:s.projectBacklog?.length||0,logs:s.projectLogs?.length||0,checkins:Object.keys(s.checkins||{}).length,trash:s.trash?.length||0};}
  function trashItem(type,item){state.trash.unshift({id:id('trash'),type,deletedAt:new Date().toISOString(),item:JSON.parse(JSON.stringify(item))}); state.trash=state.trash.slice(0,250);}
  function renderTrash(){els.trashList.replaceChildren(); if(!state.trash.length){els.trashList.append(empty('Prullenbak is leeg.'));return;} state.trash.slice(0,50).forEach(t=>{const card=document.createElement('article'); card.className='trash-card'; const title=t.item.title||t.item.name||t.type; card.innerHTML=`<div class="card-top"><div><p class="card-title">${escapeHtml(title)}</p><p class="card-meta">${escapeHtml(t.type)} · verwijderd ${formatDateTime(t.deletedAt)}</p></div><span class="badge danger">trash</span></div>`; const actions=document.createElement('div'); actions.className='card-actions'; actions.append(btn('herstel',()=>restoreTrash(t.id),'primary tiny'),btn('definitief wis',()=>deleteTrash(t.id),'danger tiny')); card.append(actions); els.trashList.append(card);});}
  function restoreTrash(trashId){const t=state.trash.find(x=>x.id===trashId); if(!t)return; pushUndo('trash herstellen'); const item=t.item; if(t.type==='task') state.tasks.push(normalizeTask(item)); if(t.type==='habit'){item.archived=false; state.habits.push(normalizeHabit(item));} if(t.type==='project'){item.archived=false; item.status='active'; state.projects.push(normalizeProjects([item],[])[0]);} if(t.type==='backlog') state.projectBacklog.push(normalizeBacklog(item,state.projects)); state.trash=state.trash.filter(x=>x.id!==trashId); commit('Item hersteld.');}
  function deleteTrash(trashId){if(!confirm('Definitief verwijderen?'))return; pushUndo('trash definitief wissen'); state.trash=state.trash.filter(x=>x.id!==trashId); commit('Item definitief verwijderd.');}
  function clearTrash(){if(!state.trash.length)return toast('Prullenbak is al leeg.'); if(!confirm('Prullenbak volledig leegmaken?'))return; pushUndo('prullenbak leegmaken'); state.trash=[]; commit('Prullenbak leeggemaakt.');}

  function quickAction(type){
    closeFab();
    if(type==='task'){setScreen('planner'); els.taskDate.value=todayKey(); els.taskTitle.focus();}
    if(type==='free'){setScreen('today'); setTimeout(()=>els.todayFreePanel.scrollIntoView({behavior:'smooth'}),50);}
    if(type==='ritual'){setScreen('today'); setTimeout(()=>els.ritualPanel.scrollIntoView({behavior:'smooth'}),50);}
    if(type==='checkin'){setScreen('checkin'); els.moodLabel.focus();}
    if(type==='habit'){setScreen('habits'); els.habitTitle.focus();}
    if(type==='project'){setScreen('projects'); els.projectLogProject.focus();}
    if(type==='template'){setScreen('planner'); document.getElementById('taskTemplateButtons')?.scrollIntoView({behavior:'smooth'});}
    if(type==='backlog'){setScreen('projects'); els.backlogTitle.focus();}
    if(type==='search'){setScreen('search'); els.globalSearch.focus();}
  }
  function toggleFab(){fabOpen=!fabOpen; els.fabMenu.classList.toggle('open',fabOpen); els.fabButton.textContent=fabOpen?'×':'+';} function closeFab(){fabOpen=false; els.fabMenu.classList.remove('open'); els.fabButton.textContent='+';}


  function bindInstallEvents(){
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      deferredInstallPrompt = event;
      installEventSeen = true;
      renderShell();
      if(currentScreen === 'settings') renderSettings();
      toast('Daily Brrr kan nu als app geïnstalleerd worden.');
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      installEventSeen = true;
      toast('Daily Brrr is geïnstalleerd.');
      if(currentScreen === 'settings') renderSettings();
    });
  }
  function isStandaloneMode(){return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;}
  function isSecurePwaContext(){return location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';}
  function installStatusText(){
    if(isStandaloneMode()) return 'geïnstalleerd / standalone';
    if(location.protocol === 'file:') return 'testbestand: host via HTTPS om te installeren';
    if(!isSecurePwaContext()) return 'niet veilig: HTTPS nodig';
    if(deferredInstallPrompt) return 'install prompt klaar';
    if(installEventSeen) return 'install prompt gezien';
    return 'HTTPS klaar · Chrome toont installatie wanneer manifest/SW verwerkt zijn';
  }
  async function installPwa(){
    if(isStandaloneMode()) return toast('Daily Brrr draait al als geïnstalleerde app.');
    if(location.protocol === 'file:') return toast('Los HTML-bestand kan niet echt installeren. Gebruik de PWA ZIP via HTTPS.');
    if(!isSecurePwaContext()) return toast('HTTPS is nodig om te installeren als app.');
    if(!deferredInstallPrompt) return toast('Open Chrome menu ⋮ → App installeren / Toevoegen aan startscherm.');
    try{
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      toast(choice?.outcome === 'accepted' ? 'Installatie gestart.' : 'Installatie geannuleerd.');
      renderSettings();
    }catch(err){
      lastError={message:'Install prompt mislukt: '+(err.message||String(err)),screen:currentScreen,at:new Date().toISOString()};
      toast('Install prompt niet beschikbaar. Gebruik Chrome menu ⋮.');
    }
  }
  async function copyAppUrl(){
    const url = location.href;
    try{
      if(navigator.share && isSecurePwaContext()){
        await navigator.share({title:'Daily Brrr',text:'Daily Brrr installeren/testen',url});
        toast('URL gedeeld.');
        return;
      }
      await navigator.clipboard.writeText(url);
      toast('App-URL gekopieerd.');
    }catch(err){
      toast('Kopieer deze URL handmatig: '+url);
    }
  }
  async function clearPwaCache(){
    try{
      if('caches' in window){
        const keys=await caches.keys();
        await Promise.all(keys.filter(k=>k.startsWith('daily-brrr-')).map(k=>caches.delete(k)));
      }
      toast('PWA-cache gewist. Herlaad de app.');
      renderSettings();
    }catch(err){
      lastError={message:'Cache wissen mislukt: '+(err.message||String(err)),screen:currentScreen,at:new Date().toISOString()};
      toast('Cache wissen mislukt.');
    }
  }
  async function forceUpdateApp(){
    try{
      await clearPwaCache();
      if('serviceWorker' in navigator){
        const regs=await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r=>r.update().catch(()=>{})));
      }
      toast('Update geforceerd. App herlaadt zo.');
      setTimeout(()=>location.reload(),500);
    }catch(err){
      lastError={message:'Force update mislukt: '+(err.message||String(err)),screen:currentScreen,at:new Date().toISOString()};
      toast('Force update mislukt. Herlaad manueel.');
    }
  }
  function renderInstallGuide(){
    const standalone=isStandaloneMode();
    const file=location.protocol==='file:';
    const secure=isSecurePwaContext();
    const swSupported='serviceWorker' in navigator;
    const cacheSupported='caches' in window;
    const rows=[
      ['Status', installStatusText(), standalone?'ok':(file||!secure?'warn':'ok')],
      ['Context', file?'file:// testbestand':(secure?'HTTPS / veilig':'geen HTTPS'), file||!secure?'warn':'ok'],
      ['Service worker', swSupported?(file?'beschikbaar, maar file:// blokkeert registratie':'ondersteund'):'niet ondersteund', swSupported?'ok':'warn'],
      ['Offline cache', cacheSupported?'beschikbaar':'niet beschikbaar', cacheSupported?'ok':'warn'],
      ['Data', 'blijft lokaal in deze browser/app zolang dezelfde URL blijft', 'ok']
    ];
    els.installInfo.textContent = standalone ? 'Daily Brrr draait als geïnstalleerde app.' : (file ? 'Dit standalone HTML-bestand is handig om te testen, maar Android installeert pas echt via een HTTPS PWA.' : 'Open deze URL op Android in Chrome en kies App installeren / Toevoegen aan startscherm.');
    els.installGuidePanel.innerHTML = `
      <div class="diagnostics-grid install-grid">${rows.map(([title,value,type])=>`<div class="diagnostic-card ${type==='warn'?'warn':''}"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(value)}</small></div>`).join('')}</div>
      <div class="install-steps">
        <p class="eyebrow">ANDROID INSTALLATIE</p>
        <ol class="muted">
          <li>Zet de PWA ZIP online via GitHub Pages, Vercel of Netlify.</li>
          <li>Open de vaste HTTPS-URL op je Android toestel in Chrome.</li>
          <li>Gebruik de knop <strong>App installeren</strong> of Chrome menu ⋮ → <strong>App installeren</strong>.</li>
          <li>Gebruik daarna altijd dezelfde URL zodat je lokale data behouden blijft.</li>
        </ol>
        <p class="muted"><strong>Belangrijk:</strong> een los standalone HTML-bestand via Downloads/file:// kan niet volwaardig als PWA installeren met offline-cache. Gebruik het als testbestand; gebruik de ZIP voor echte installatie.</p>
      </div>`;
    els.installAppButton.disabled = standalone || file || !secure;
    els.installAppButton.textContent = standalone ? 'Al geïnstalleerd' : (deferredInstallPrompt ? 'App installeren' : 'Installatie via Chrome menu');
  }
  function registerServiceWorker(){
    if(!('serviceWorker' in navigator)) return;
    if(location.protocol==='file:') return;
    navigator.serviceWorker.register('./service-worker.js').then(reg=>{
      reg.update().catch(()=>{});
      if(currentScreen === 'settings') renderSettings();
    }).catch(err=>{
      lastError={message:'Service worker registratie mislukt: '+(err.message||String(err)),screen:currentScreen,at:new Date().toISOString()};
    });
  }

  function btn(text,onClick,cls='ghost'){const b=document.createElement('button'); b.type='button'; b.className=cls; b.textContent=text; b.addEventListener('click',onClick); return b;} function empty(text){const d=document.createElement('div'); d.className='empty'; d.textContent=text; return d;}
  function tasksForDate(d){return state.tasks.filter(t=>t.date===d).sort((a,b)=>Number(a.status==='done')-Number(b.status==='done')||Number(b.isFocus)-Number(a.isFocus)||priorityWeight(b.priority)-priorityWeight(a.priority)||a.createdAt.localeCompare(b.createdAt));}
  function priorityWeight(p){return {low:0,normal:1,high:2,ritual:3}[p]??1;} function nextStatusLabel(s){return s==='open'?'start':s==='doing'?'klaar':'heropen';}
  function parseSubtasks(v){return String(v||'').split(/\n|,/).map(x=>x.trim()).filter(Boolean).slice(0,12).map(title=>({id:id('sub'),title:safe(title,120),done:false}));}
  function validateText(v,labelText){if(!String(v||'').trim()){toast('Vul een '+labelText+' in.'); return false;} return true;}
  function templateName(templateId){return state.taskTemplates.find(t=>t.id===templateId)?.name||'Template';}
  function bestDayLabel(days,vals){const max=Math.max(...vals); if(!max)return 'nog onbekend'; return weekday(days[vals.indexOf(max)])+' ('+max+')';}
  function avg(arr){if(!arr.length)return 0; return Math.round(arr.reduce((a,b)=>a+b,0)/arr.length);}
  function toCsv(rows){const headers=Object.keys(rows[0]||{}); const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"'; return [headers.join(','),...rows.map(r=>headers.map(h=>esc(r[h])).join(','))].join('\n');}
  function label(v){return String(v||'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());} function safe(v,max){return String(v??'').slice(0,max);} function escapeHtml(v){return String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));} function num(v){const n=Number(v); return Number.isFinite(n)?n:0;} function clamp(n,min,max){return Math.max(min,Math.min(max,n));} function id(p){return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;}
  function todayKey(){const n=new Date(); return toDateKey(new Date(n.getTime()-n.getTimezoneOffset()*60000));} function toDateKey(d){return d.toISOString().slice(0,10);} function dateKey(v){return /^\d{4}-\d{2}-\d{2}$/.test(String(v))?String(v):todayKey();} function addDays(d,n){const x=new Date(d+'T12:00:00'); x.setDate(x.getDate()+n); return toDateKey(x);} function daysBetween(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/DAY_MS);} function startOfWeek(d){const x=new Date(d+'T12:00:00'); const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); return toDateKey(x);} function lastNDays(n){return Array.from({length:n},(_,i)=>addDays(todayKey(),i-n+1));} function lastNDaysFrom(start,n){return Array.from({length:n},(_,i)=>addDays(start,i));} function weekday(d){return new Intl.DateTimeFormat('nl-BE',{weekday:'long'}).format(new Date(d+'T12:00:00'));} function weekdayShort(d){return new Intl.DateTimeFormat('nl-BE',{weekday:'short'}).format(new Date(d+'T12:00:00'));} function formatShort(d){return new Intl.DateTimeFormat('nl-BE',{day:'2-digit',month:'2-digit'}).format(new Date(d+'T12:00:00'));} function formatLongDate(d){return new Intl.DateTimeFormat('nl-BE',{weekday:'long',day:'2-digit',month:'long'}).format(new Date(d+'T12:00:00'));} function formatDateTime(iso){try{return new Intl.DateTimeFormat('nl-BE',{dateStyle:'short',timeStyle:'short'}).format(new Date(iso));}catch{return 'onbekend';}}
  function download(name,content,type){const blob=new Blob([content],{type}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);} function checksum(str){let h=0; for(let i=0;i<str.length;i++) h=(h*31+str.charCodeAt(i))>>>0; return h.toString(16);} function toast(msg){els.toast.textContent=msg; els.toast.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(()=>els.toast.classList.remove('show'),2600);} 
})();
