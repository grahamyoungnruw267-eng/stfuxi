"use strict";
// 题号与原课件对应，按主题查题不需要打开答案。
const questionById = new Map(RQ_POOL.map(q=>[q.id,q]));
const retry = recall("retry", {});
const retryKeys = () => Object.keys(retry).filter(id=>questionById.has(id));
function retryCount(){return retryKeys().length+gmWrongCount();}
const preview = document.createElement("div");
function plain(html){preview.innerHTML=html;return preview.textContent.trim();}
function qLabel(id){const [type,num]=id.split('-');return {think:'思考题',fill:'填空',kq:'考前答疑'}[type]+' '+pad(num,3);}
function expandedSearch(needles,query){
  const found=(str)=>hitNeedle(str,needles);
  const cards=RQ_POOL.filter(q=>found(plain(q.prompt)+' '+(topicWords[q.id]||'')+' '+qLabel(q.id)));
  const docs=BOOKS.map((b,i)=>({i,tab:i<3?'传记':'圣训',title:b.title,kind:'book'}))
    .concat(LECTURES.map((row,i)=>({i,tab:'课件',title:'第 '+row[0]+' 讲 · '+row[1],kind:'kj'}))).filter(d=>found(d.title+d.tab));
  function result(title,rows){
    if(!rows.length)return '';
    return '<div class="res-group"><div class="rg-head"><span class="sec">'+title+' · '+rows.length+'</span></div><div class="card results">'+rows.join('')+'</div></div>';
  }
  const html=result("相关练习",cards.map(q=>'<button data-one="'+q.id+'"><span>'+qLabel(q.id)+'</span>'+highlight(plain(q.prompt),query)+'</button>'))+
    result("书架",docs.map(d=>'<button data-doc="'+d.kind+'" data-idx="'+d.i+'"><span>'+d.tab+'</span>'+highlight(d.title,query)+'</button>'));
  return {count:cards.length+docs.length,html};
}
[['#quiz-fill [data-qno]','fill'],['#quiz-think .think-card','think'],['#quiz-kq .qa','kq']].forEach(([selector,type])=>{
  document.querySelectorAll(selector).forEach((node,i)=>{
    const n=type==='fill'?node.dataset.qno:type==='think'?i+1:KQ_FLAT[i][0];
    const id=type+'-'+n;
    node.dataset.drillId=id;
    const target=node.querySelector('.fold>div');
    if(target)target.insertAdjacentHTML('beforeend','<div class="after-read"><button class="text-action" data-one="'+id+'">练这道题 →</button>'+feedback(qLabel(id))+'</div>');
  });
});
let session;
const card=byId('workCard'),modal=byId('training');
function startTraining(ids,title){
  const list=[...new Set(ids)].filter(k=>questionById.has(k));
  if(!list.length)return;
  session={list,pos:0,title};
  byId('trainingTitle').textContent=title;
  showQuestion();
  if(!modal.open)modal.showModal();
}
function showQuestion(){
  const {list,pos}=session;
  if(pos===list.length){
    const left=list.filter(id=>Object.hasOwn(retry,id));
    card.innerHTML='<div class="finished">'+STAR(38)+'<h3>本组练习完成</h3><p>已练 '+list.length+' 题，'+
      (left.length?left.length+' 题已存入「重点 · 待重练」。':'本组没有待重练题。')+'</p></div><div class="practice-actions">'+
      (left.length?'<button id="again" class="text-action">重练这 '+left.length+' 题</button>':'')+'<button class="primary close-pop">返回原处</button></div>';
    if(left.length)byId('again').onclick=()=>startTraining(left,'待重练');
    modal.scrollTop=0;
    return;
  }
  const id=list[pos],q=questionById.get(id),isFill=id.startsWith('fill');
  const marked=retry[id]||[];
  const pointList=answerPoints(q);
  card.innerHTML='<div class="practice-meta"><span>'+qLabel(id)+'</span><span>'+(pos+1)+' / '+list.length+'</span></div>'+
    '<div class="prompt">'+q.prompt+'</div>'+
    '<textarea id="draft" rows="'+(isFill?1:4)+'" aria-label="写下你的答案" placeholder="'+(isFill?'回忆答案，也可以口答':'先写出答题提纲，也可以口述')+'"></textarea>'+
    '<button class="primary" id="reveal">'+(isFill?'对照答案':'对照要点')+'</button>'+
    '<section id="solution" hidden>'+
    (isFill?'<p class="solution-key">答案　'+esc(QUIZ_BY_NO[+id.split('-')[1]][2])+'</p>':
    '<div class="point-intro">勾选遗漏的要点，下次优先复习</div>'+pointList.map((s,i)=>'<label class="point"><input type="checkbox" value="'+i+'" '+(marked.includes(s)?'checked':'')+'><span>'+esc(s)+'</span></label>').join(''))+
    '<details><summary>查看完整解析</summary>'+q.answer+
    (id==='fill-75'?'<a href="https://sunnah.com/bukhari:3039" target="_blank" rel="noopener">核对《布哈里圣训实录》3039 ↗</a>':'')+
    (id==='fill-173'?'<a href="https://sunnah.com/bukhari:2731" target="_blank" rel="noopener">核对《布哈里圣训实录》2731–2732 ↗</a>':'')+
    '</details><div class="practice-actions"><button class="secondary" id="later">待重练</button><button class="primary" id="learned">已掌握</button></div></section>'+
    '<div class="feedback-line">'+feedback(qLabel(id))+'</div>';
  modal.scrollTop=0;
  byId('reveal').onclick=()=>{
    byId('solution').hidden=false;byId('reveal').hidden=true;
    byId('draft').readOnly=true;
    byId('solution').scrollIntoView({block:'nearest'});
  };
  function savePoints(force=false){
    retry[id]=[...card.querySelectorAll('input')].filter(c=>c.checked).map(c=>pointList[+c.value]);
    if(!force && !retry[id].length)delete retry[id];
    remember('retry',retry);
  }
  card.querySelectorAll('input').forEach(box=>box.onchange=()=>savePoints());
  function advance(later){
    if(later)savePoints(true);else{delete retry[id];remember('retry',retry);}
    session.pos++;showQuestion();
  }
  byId('later').onclick=()=>advance(true);
  byId('learned').onclick=()=>advance(false);
}
function answerPoints(q){
  if(q.id==='think-7')return ['形势 · 说明守方在兵力上处于劣势。','防御 · 解释壕沟如何限制骑兵。','谋略 · 解释猜疑如何削弱联军协作。'];
  if(q.id.startsWith('fill-'))return [];
  preview.innerHTML=q.answer;
  return [...preview.querySelectorAll('li')].map(item=>{
    const s=item.textContent.trim().split(/[。；]/)[0];
    return s.length>75?s.slice(0,74)+'…':s;
  });
}
function paintRetry(){
  const rows=retryKeys();
  byId('view-retry').innerHTML='<div class="view-head"><h2>待重练</h2><span class="stat">保存在当前浏览器</span></div>'+
    (retryCount()?'<div class="retry-tools">'+
      (rows.length?'<button class="primary" id="retryAll">重练自测题 · '+rows.length+'</button>':'')+
      (gmWrongCount()?'<button class="secondary" id="retryGame">人物错题 · '+gmWrongCount()+'</button>':'')+
      '<button class="text-action" id="clearRetry">清空记录</button></div>':
      '<div class="empty-note">'+STAR(34)+'<p>还没有待重练的题目</p><p>练习时勾选漏点、选择“待重练”，或答错人物题后，可以在这里重新练习。</p></div>')+
    '<div class="retry-list">'+rows.map(id=>'<button class="card" data-one="'+id+'"><span>'+qLabel(id)+'</span>'+
    esc(plain(questionById.get(id).prompt))+(retry[id].length?'<small>上次漏点　'+esc(retry[id].join(' ／ '))+'</small>':'')+'</button>').join('')+'</div>';
  if(byId('retryAll'))byId('retryAll').onclick=()=>startTraining(rows,'待重练');
  if(byId('retryGame'))byId('retryGame').onclick=()=>{quizPart='game';setMode('quiz');gmStartRun('wrong',null);};
  if(byId('clearRetry'))byId('clearRetry').onclick=()=>{
    if(!confirm('清空当前浏览器中的自评漏点和人物错题？你的重点标记会保留。'))return;
    Object.keys(retry).forEach(k=>delete retry[k]);gmWrong={};gmRun=null;
    remember('retry',retry);remember('game-retry',[]);gmRender();paintRetry();paintTabs();
  };
}
modal.onclose=()=>{card.replaceChildren();if(MODE==='marks'){paintTabs();if(marksTab==='retry')paintRetry();}};
byId('exam').onclick=()=>{
  const themes=EVENTS.filter(e=>e.quiz.some(id=>id.startsWith('think-'))&&e.quiz.filter(id=>id.startsWith('fill-')).length>=2);
  const first=themes.find(e=>e.quiz.some(id=>Object.hasOwn(retry,id))) || themes[Math.floor(Math.random()*themes.length)];
  const fill=first.quiz.filter(id=>id.startsWith('fill-')).sort((a,b)=>Number(Object.hasOwn(retry,b))-Number(Object.hasOwn(retry,a)));
  startTraining([first.quiz.find(id=>id.startsWith('think-')),...fill.slice(0,4)],first.name+' · 考前练习');
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(d.jump!=null)jumpEvent(+d.jump);
  if(d.drill!=null){const event=EVENTS[+d.drill];startTraining(event.quiz,event.name+' · 随堂练习');}
  if(d.one)startTraining([d.one],'单题练习');
  if(d.doc)kjOpenDoc(d.doc,+d.idx);
  if(MODE==='marks'&&b.classList.contains('mark-btn'))paintTabs();
});
goTab(0,true);
applyQuiz();
if(reading.id)requestAnimationFrame(keepEventVisible);
