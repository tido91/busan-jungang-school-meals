'use strict';
const $ = (id) => document.getElementById(id);
const schoolName = '부산중앙고등학교';
const dateInput = $('date');
let school = null, apiKey = '', requestNumber = 0, searchController;
const koreaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
const parseDate = (value) => new Date(value + 'T12:00:00+09:00');
const isoDate = (date) => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const prettyDate = (value) => new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', month:'long',day:'numeric',weekday:'long'}).format(parseDate(value));
function element(tag, className, text) { const node = document.createElement(tag); if(className) node.className=className; if(text !== undefined) node.textContent=text; return node; }
function message(text, error=false) { $('status').textContent=text; $('status').classList.toggle('error',error); }
async function api(endpoint, params, signal) {
  const query = new URLSearchParams({Type:'json',pIndex:'1',pSize:apiKey?'100':'5',...params});
  if(apiKey) query.set('KEY',apiKey);
  const timeout = new AbortController();
  const abort = () => timeout.abort();
  signal.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,15000);
  try {
    const response=await fetch('https://open.neis.go.kr/hub/'+endpoint+'?'+query,{signal:timeout.signal,cache:'no-store',referrerPolicy:'no-referrer'});
    if(!response.ok) throw new Error('공식 서버 응답 오류 ('+response.status+')');
    const data=await response.json();
    const result=data.RESULT || data[endpoint]?.[0]?.head?.find(item=>item.RESULT)?.RESULT;
    if(result?.CODE==='INFO-200') return [];
    if(result && result.CODE!=='INFO-000') throw new Error(result.MESSAGE || '데이터 조회가 제한되었습니다.');
    const rows=data[endpoint]?.find(item=>item.row)?.row;
    if(!Array.isArray(rows)) throw new Error('공식 서버의 응답 형식을 확인할 수 없습니다.');
    return rows;
  } finally {clearTimeout(timer);signal.removeEventListener('abort',abort);}
}
function renderWeek() {
  const selected=parseDate(dateInput.value);
  const weekday=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',weekday:'short'}).format(selected);
  const offset=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(weekday);
  const monday=new Date(selected.getTime()-offset*86400000);
  $('week').replaceChildren();
  ['월','화','수','목','금','토','일'].forEach((day,i)=>{
    const value=isoDate(new Date(monday.getTime()+i*86400000));
    const button=element('button','day');button.type='button';button.setAttribute('aria-pressed',String(value===dateInput.value));button.setAttribute('aria-label',prettyDate(value));
    button.append(element('span','',day),element('strong','',String(Number(value.slice(-2)))));
    button.addEventListener('click',()=>selectDate(value));$('week').append(button);
  });
}
const allergyGuide='1 난류 · 2 우유 · 3 메밀 · 4 땅콩 · 5 대두 · 6 밀 · 7 고등어 · 8 게 · 9 새우 · 10 돼지고기 · 11 복숭아 · 12 토마토 · 13 아황산류 · 14 호두 · 15 닭고기 · 16 쇠고기 · 17 오징어 · 18 조개류(굴·전복·홍합 포함) · 19 잣';
function renderMeal(row) {
  const card=element('article','meal');
  const head=element('div','meal-title');const title=element('div');
  const code=String(row.MMEAL_SC_CODE);
  title.append(element('small','',({'1':'BREAKFAST','2':'LUNCH','3':'DINNER'})[code]||'MENU'),element('h3','',row.MMEAL_SC_NM||'급식'));
  const icon=element('button','meal-emoji food-toy');icon.type='button';
  icon.setAttribute('aria-label',(row.MMEAL_SC_NM||'급식')+' 아이콘 움직이기');
  icon.title='클릭하면 통통! 새로고침하면 제자리로 돌아와요.';
  icon.append(element('span','',({'1':'☀️','2':'🍚','3':'🌙'})[code]||'🍽️'));
  head.append(icon,title);card.append(head);
  const list=element('ul','menu');
  String(row.DDISH_NM||'').split(/<br\s*\/?\s*>|\n/i).filter(Boolean).forEach(dish=>{
    const li=element('li');const numbers=dish.match(/\([\d.\s]+\)/g)||[];
    li.append(document.createTextNode(dish.replace(/\([\d.\s]+\)/g,'').trim()));
    if(numbers.length) li.append(element('span','allergen',numbers.join(' ')));list.append(li);
  });card.append(list,element('div','calories',row.CAL_INFO||'칼로리 정보 없음'));
  const guide=element('details');guide.append(element('summary','','알레르기 번호 안내'),element('p','',allergyGuide));card.append(guide);
  if(row.NTR_INFO) {const nutrients=element('details');nutrients.append(element('summary','','영양 정보'),element('p','',row.NTR_INFO.replace(/<br\s*\/?\s*>/gi,'\n')));card.append(nutrients);}
  return card;
}
async function load() {
  window.resetFoodIcons();
  const number=++requestNumber;searchController?.abort();searchController=new AbortController();const signal=searchController.signal;
  $('meals').replaceChildren();$('meals').setAttribute('aria-busy','true');$('refresh').disabled=true;$('updated').textContent='조회 중…';
  message('공식 급식 정보를 가져오고 있어요.');
  try {
    if(!school){
      const rows=await api('schoolInfo',{SCHUL_NM:schoolName,ATPT_OFCDC_SC_CODE:'C10'},signal);
      school=rows.find(row=>row.SCHUL_NM===schoolName && row.ATPT_OFCDC_SC_CODE==='C10');
      if(!school) throw new Error('부산중앙고등학교의 공식 학교 정보를 찾지 못했습니다.');
    }
    const rows=await api('mealServiceDietInfo',{ATPT_OFCDC_SC_CODE:school.ATPT_OFCDC_SC_CODE,SD_SCHUL_CODE:school.SD_SCHUL_CODE,MLSV_YMD:dateInput.value.replaceAll('-','')},signal);
    if(number!==requestNumber)return;
    if(rows.length){$('meals').replaceChildren(...rows.map(renderMeal));message('');}
    else message('이 날짜에는 등록된 급식 정보가 없어요. 다른 날짜를 선택해 보세요.');
    $('updated').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())+' 확인 · 5분마다 자동 조회';
  } catch(error) {
    if(number!==requestNumber)return;
    message(error.name==='AbortError'?'연결 시간이 초과되었어요. 인터넷 연결을 확인하고 새로고침해 주세요.':'급식을 불러오지 못했어요. '+(error instanceof TypeError?'인터넷 연결 또는 공식 API 접근 상태를 확인해 주세요.':error.message)+' 잠시 후 다시 시도하거나 아래 데이터 연결 설정을 확인해 주세요.',true);
    $('updated').textContent='조회 실패 · 새로고침으로 다시 시도';
  } finally {if(number===requestNumber){$('meals').setAttribute('aria-busy','false');$('refresh').disabled=false;}}
}
function selectDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(parseDate(value).getTime()))return;dateInput.value=value;$('date-title').textContent=prettyDate(value);renderWeek();load();}
$('previous').addEventListener('click',()=>selectDate(isoDate(new Date(parseDate(dateInput.value).getTime()-86400000))));
$('next').addEventListener('click',()=>selectDate(isoDate(new Date(parseDate(dateInput.value).getTime()+86400000))));
$('today').addEventListener('click',()=>selectDate(koreaToday()));
dateInput.addEventListener('change',()=>{if(dateInput.value)selectDate(dateInput.value);});
function refreshApp() { window.resetIconScore(); load(); }
$('refresh').addEventListener('click',refreshApp);
$('logo-refresh').addEventListener('click',refreshApp);
$('key-form').addEventListener('submit',event=>{event.preventDefault();apiKey=$('api-key').value.trim();$('api-key').value='';school=null;load();});
setInterval(()=>{if(!document.hidden && !window.isRiceGameActive)load();},300000);
selectDate(koreaToday());
