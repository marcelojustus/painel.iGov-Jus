'use strict';
const $=id=>document.getElementById(id);
const PORTES=['Grande','Médio','Pequeno'], CORES={Grande:'#245b85','Médio':'#e08a2c',Pequeno:'#2f9e77'};
const INDEX={'IPC-Jus (CNJ)':'ipc','IPC-Jus (modificado)*':'ipc_mod','“ITP-Jus”':'itp','iGovTIC-JUD':'igovtic','EGAG-Jus':'egag','EGFP-Jus':'egfp','iGov-Jus':'igov'};
const SERIES={'Processos baixados por 100 mil hab.':'tbaix.sus.fisc.penal.pop','Processos pendentes por 100 mil hab.':'cp.sus.fisc.penal.pop','Magistrados por 100 mil hab.':'mag.pop','Servidores por 100 mil hab.':'serv.pop','Despesas por 100 mil hab. (R$ 2024)':'dpjio.pop','Taxa de congestionamento líquida (%)':'tcl_pct','Processos baixados':'tbaix.sus.fisc.penal','Processos pendentes':'cp.sus.fisc.penal','Magistrados':'mag','Servidores':'serv','Despesas (R$ 2024)':'dpjio.defla'};
const LABELS={...Object.fromEntries(Object.entries(INDEX).map(([k,v])=>[v,k])),...Object.fromEntries(Object.entries(SERIES).map(([k,v])=>[v,k])),ipc:'IPC-Jus (CNJ)',ipc_mod:'IPC-Jus (modificado)*',itp:'“ITP-Jus”',igovtic:'iGovTIC-JUD',egag:'EGAG-Jus',egfp:'EGFP-Jus',igov:'iGov-Jus',eff:'IPC-Jus',dpjio:'Despesas',populacao:'População', 'cp.sus.fisc.penal':'Processos pendentes','tbaix.sus.fisc.penal':'Processos baixados','dpjio.defla':'Despesas (R$ 2024)'};
const NONE='none';let rows=[],geojson=null,map=null,mapLayer=null,bubbleLayer=null,mapFitted=false;
const label=v=>LABELS[v]||v;
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* Bibliotecas externas carregadas sob demanda: a página inicial não baixa ECharts (~1 MB) nem Leaflet */
const LIB={echarts:'https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js',leaflet:'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',leafletCss:'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'};
const _lib={};
function loadScript(src){return _lib[src]||(_lib[src]=new Promise((ok,ko)=>{const el=document.createElement('script');el.src=src;el.async=true;el.onload=ok;el.onerror=()=>{delete _lib[src];ko(Error('Não foi possível carregar '+src))};document.head.append(el)}))}
function loadCss(href){if(_lib[href])return;const l=document.createElement('link');l.rel='stylesheet';l.href=href;document.head.append(l);_lib[href]=1}
const needEcharts=()=>window.echarts?Promise.resolve():loadScript(LIB.echarts);
async function ensureMap(){if(map)return;loadCss(LIB.leafletCss);await loadScript(LIB.leaflet);if(map)return;map=L.map('p_mapa',{zoomSnap:.25,zoomControl:true,attributionControl:false}).setView([-14.5,-52],4)}
/* Endereço por aba (#rankings, #mapa…): permite compartilhar o link de uma seção e usar o botão Voltar */
const isView=v=>[...document.querySelectorAll('.tab')].some(b=>b.dataset.view===v);
const viewFromHash=()=>{let v='';try{v=decodeURIComponent(location.hash.slice(1))}catch(e){}if(v==='team'){setTimeout(()=>$('cap-equipe')?.scrollIntoView(),60);return 'intro'}return isView(v)?v:null};
function go(view){if(location.hash.slice(1)!==view)history.pushState(null,'','#'+view);activate(view);const t=document.querySelector('.topbar').offsetHeight;if(scrollY>t)scrollTo({top:t})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
(function(){const t=$('tabs');const f=()=>{t.classList.toggle('fl',t.scrollLeft>4);t.classList.toggle('fr',t.scrollLeft+t.clientWidth<t.scrollWidth-4)};t.addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f()})();
addEventListener('popstate',()=>{const v=viewFromHash();if(v)activate(v);else if(!location.hash)activate('intro')});
const num=v=>(v===null||v===undefined||v===''||!Number.isFinite(Number(v)))?null:Number(v);
const unique=a=>[...new Set(a.filter(x=>x!==null&&x!==undefined))];
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:NaN;
const sd=a=>{if(a.length<2)return NaN;const m=avg(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1))};
const zscore=a=>{const m=avg(a),s=sd(a);return a.map(v=>s&&Number.isFinite(s)?(v-m)/s:0)};
function pearson(a,b){const p=a.map((x,i)=>[x,b[i]]).filter(q=>Number.isFinite(q[0])&&Number.isFinite(q[1]));if(p.length<3)return NaN;const x=p.map(q=>q[0]),y=p.map(q=>q[1]),mx=avg(x),my=avg(y),sx=sd(x),sy=sd(y);return sx&&sy?p.reduce((s,q)=>s+(q[0]-mx)*(q[1]-my),0)/((p.length-1)*sx*sy):NaN}
function options(el,entries,selected){el.innerHTML='';for(const [text,value] of entries){const o=document.createElement('option');o.textContent=text;o.value=value;if(String(value)===String(selected))o.selected=true;el.append(o)}}
function fillOptions(el,obj,selected){options(el,Object.entries(obj).map(([k,v])=>[k,v]),selected)}
function years(el){const ys=unique(rows.map(r=>String(r.ano))).sort((a,b)=>+a-+b);options(el,ys.map(y=>[y,y]),ys.includes('2024')?'2024':ys[ys.length-1])}
const year=id=>Number($(id).value),byYear=y=>rows.filter(r=>+r.ano===+y);
const FONT='"Source Sans 3", system-ui, sans-serif',INK='#182433',GRID='#e8edf2';
const PALETTE=['#245b85','#e08a2c','#2f9e77','#c2410c','#7c5cbf','#0e9aa7','#d6456b','#8a9a1f','#5b6d80','#b8860b','#3b82c4','#a23b72','#4c9f38','#e5a100','#6b4e9b','#1f7a8c','#c44536','#6a994e','#bc6c25','#457b9d','#8d5a97','#2a9d8f','#e76f51','#7a8b99','#9c6644','#2b6cb0','#d97706'];
const charts={};
const nf=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:2});
const fx=(v,d=2)=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const f2=v=>fx(v,2);
const TIP={confine:true,backgroundColor:'#fff',borderColor:'#dbe3ec',borderWidth:1,padding:[8,12],textStyle:{color:INK,fontSize:12,fontFamily:FONT},extraCssText:'box-shadow:none;border-radius:0'};
function base(title,extra={}){const {sub,...ex}=extra;return {color:PALETTE,animationDuration:450,textStyle:{fontFamily:FONT,color:'#34475a'},title:{text:title,subtext:sub||'',left:'center',top:10,itemGap:6,textStyle:{fontSize:19,fontWeight:600,color:INK,fontFamily:'"Source Serif 4", Georgia, serif'},subtextStyle:{fontSize:12,fontWeight:500,color:'#8a97a6',fontFamily:'"IBM Plex Mono", monospace'}},toolbox:{right:10,top:6,itemSize:15,iconStyle:{borderColor:'#8a97a6'},emphasis:{iconStyle:{borderColor:'#245b85'}},feature:{saveAsImage:{title:'Baixar imagem (PNG)',name:'igov-jus_'+norm(title).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),pixelRatio:2,backgroundColor:'#fff'}}},...ex,tooltip:{...TIP,...(ex.tooltip||{})}}}
const legendBottom={type:'scroll',bottom:8,icon:'rect',itemWidth:10,itemHeight:10,textStyle:{color:'#34475a'}};
const valueAxis=(name,gap,extra={})=>({type:'value',scale:true,name,nameLocation:'middle',nameGap:gap,nameTextStyle:{color:'#34475a',fontSize:12,fontWeight:500},axisLine:{show:false},axisTick:{show:false},axisLabel:{color:'#64748b',formatter:v=>nf.format(v)},splitLine:{lineStyle:{color:GRID}},...extra});
const catAxis=(data,extra={})=>({type:'category',data,axisTick:{show:false},axisLine:{lineStyle:{color:'#cbd6e2'}},axisLabel:{color:'#34475a',fontSize:11,interval:0},...extra});
/* Ajustes para telas estreitas (celular): margens, fontes, rótulos e legendas */
const MOB={p_rank:{left:62,right:44},p_serie:{left:58,right:14,bottom:96},p_corr:{left:94,right:14,bottom:150},p_disp:{left:60,right:16,bottom:84},p_dif:{left:86,right:16},p_dens:{left:54,right:14,bottom:84}};
function mobilize(id,o,w){
  const t=o.title||{},len=String(t.text||'').length,tl=Math.min(3,Math.max(1,Math.ceil(len*7.6/(w-24))));
  const block=14+tl*18+(t.subtext?18:0),extra=Math.max(-10,block-60);
  const r={...o,title:{...t,top:8,textStyle:{...t.textStyle,fontSize:14,width:w-24,overflow:'break'},subtextStyle:{...t.subtextStyle,fontSize:12}}};
  if(o.grid){r.grid={...o.grid,...(MOB[id]||{})};r.grid.top=(o.grid.top||0)+extra}
  if(o.legend){const l={...o.legend,itemGap:8,textStyle:{...o.legend.textStyle,fontSize:11}};if(typeof l.top==='number')l.top+=extra;r.legend=l}
  const ax=(a,e={})=>a?{...a,...e,axisLabel:{...a.axisLabel,fontSize:10,...(e.axisLabel||{})},nameTextStyle:{...a.nameTextStyle,fontSize:11}}:a;
  let xe={},ye={};
  if(id==='p_rank'){xe={nameGap:26}}
  if(id==='p_serie'){xe={nameGap:28,axisLabel:{interval:1}};ye={nameGap:44}}
  if(id==='p_corr'){xe={axisLabel:{rotate:50}};ye={axisLabel:{width:88,overflow:'break'}}}
  if(id==='p_disp'){xe={nameGap:28};ye={nameGap:44}}
  if(id==='p_dens'){xe={nameGap:28};ye={nameGap:40}}
  r.xAxis=ax(o.xAxis,xe);r.yAxis=ax(o.yAxis,ye);
  /* Celular: nome do eixo Y no topo (horizontal) e margens calculadas pelo próprio ECharts, para o gráfico ganhar largura */
  if(['p_serie','p_disp','p_dens'].includes(id)&&r.grid){r.grid={...r.grid,left:6,right:12,containLabel:true,top:r.grid.top+(id==='p_serie'?0:16)};r.yAxis={...r.yAxis,name:id==='p_serie'?'':r.yAxis.name,nameLocation:'end',nameRotate:0,nameGap:10,nameTextStyle:{...r.yAxis.nameTextStyle,align:'left',fontSize:11}};r.xAxis={...r.xAxis,nameGap:24}}
  if(id==='p_corr'&&r.grid){r.grid={...r.grid,left:4,right:6,containLabel:true,bottom:64}}
  if(id==='p_corr'&&o.visualMap)r.visualMap={...o.visualMap,orient:'horizontal',left:'center',right:'auto',top:'auto',bottom:8,itemWidth:12,itemHeight:150,text:undefined};
  if(Array.isArray(o.series)){
    r.series=o.series.map((s,i)=>{
      if(id==='p_rank')return {...s,label:{...s.label,fontSize:10}};
      if(id==='p_serie')return {...s,symbolSize:4,lineStyle:{...s.lineStyle,width:Math.max(1,(s.lineStyle?.width??2)*.75)}};
      if(id==='p_corr')return {...s,label:{...s.label,fontSize:10},itemStyle:{...s.itemStyle,borderWidth:1.5}};
      if(id==='p_disp'&&s.type==='scatter'){const f=s.symbolSize;return {...s,symbolSize:v=>f(v)*.7,label:{...s.label,fontSize:9}}}
      if(id==='p_dif'&&i===1)return {...s,symbolSize:12};
      if(id==='p_dif'&&i===2)return {...s,symbolSize:7};
      return s});
  }
  return r;
}
function chart(id,option){const el=$(id);let c=charts[id];if(!c){c=echarts.init(el);charts[id]=c;new ResizeObserver(()=>{const w=el.clientWidth;if(!w)return;const m=w<560;if(c.__opt&&(m!==c.__m||(m&&Math.abs(w-c.__w)>8))){c.__m=m;c.__w=w;c.setOption(m?mobilize(id,c.__opt,w):c.__opt,true)}c.resize()}).observe(el)}const w=el.clientWidth,m=w>0&&w<560;c.__opt=option;c.__m=m;c.__w=w;c.setOption(m?mobilize(id,option,w):option,true);c.resize()}
function showError(s){$('error').textContent=s;$('error').classList.remove('hidden');$('loading').classList.add('hidden')}
function initControls(){fillOptions($('rk_ind'),INDEX,'ipc_mod');years($('rk_ano'));fillOptions($('sr_var'),SERIES,'tbaix.sus.fisc.penal.pop');years($('co_ano'));years($('sc_ano'));years($('mp_ano'));years($('tb_ano'));const all={...SERIES,...INDEX};fillOptions($('sc_x'),all,'mag.pop');fillOptions($('sc_y'),all,'tbaix.sus.fisc.penal.pop');options($('sc_size'),[['Nenhum',NONE],...Object.entries(all).map(([k,v])=>[k,v])],'ipc_mod');fillOptions($('df_a'),INDEX,'ipc');fillOptions($('df_b'),INDEX,'igov');fillOptions($('mp_fill'),all,'igov');options($('mp_bol'),[['Nenhuma',NONE],...Object.entries(all).map(([k,v])=>[k,v])],'ipc');const box=$('de_ind');box.innerHTML='';Object.entries(INDEX).forEach(([name,v])=>{const l=document.createElement('label');l.className='check';const c=document.createElement('input');c.type='checkbox';c.value=v;c.checked=true;l.append(c,document.createTextNode(name));box.append(l)});updateTribunals()}
const trChecks=()=>[...document.querySelectorAll('#sr_siglas input')];
function updateTribunals(ch){const box=$('sr_siglas');if(!box.children.length){const m=new Map();rows.forEach(r=>{const p=m.get(r.sigla);if(!p||+r.ano>p.ano)m.set(r.sigla,{porte:r.porte,uf:r.uf,ano:+r.ano})});[...m.keys()].sort().forEach(s=>{const l=document.createElement('label');l.className='check';l.dataset.q=norm(`${s} ${m.get(s).uf||''} ${m.get(s).porte}`);const i=document.createElement('input');i.type='checkbox';i.value=s;i.dataset.porte=m.get(s).porte;i.checked=false;l.append(i,document.createTextNode(' '+s));box.append(l)})}if(ch&&ch.value){trChecks().forEach(i=>{if(i.dataset.porte===ch.value)i.checked=ch.checked})}syncPortes()}
function syncPortes(){const all=trChecks();document.querySelectorAll('input[name="sr_porte"]').forEach(x=>{const g=all.filter(i=>i.dataset.porte===x.value),n=g.filter(i=>i.checked).length;x.checked=g.length>0&&n===g.length;x.indeterminate=n>0&&n<g.length});const n=all.filter(i=>i.checked).length;$('sr_count').textContent=n?`${n} de ${all.length}`:'nenhum'}
function filterTribunals(){const q=norm($('sr_busca').value.trim());document.querySelectorAll('#sr_siglas label').forEach(l=>l.classList.toggle('hidden',!!q&&!l.dataset.q.includes(q)))}
function markTribunals(on){document.querySelectorAll('#sr_siglas label:not(.hidden) input').forEach(i=>i.checked=on);syncPortes();renderSeries()}
function renderRank(){const v=$('rk_ind').value,y=year('rk_ano'),zs=$('rk_z').checked;let d=byYear(y).filter(r=>num(r[v])!==null).map(r=>({...r,value:num(r[v])}));if(zs){const z=zscore(d.map(r=>r.value));d.forEach((r,i)=>r.value=z[i])}d.sort((a,b)=>b.value-a.value);const cats=d.map((r,i)=>`${i+1}º - ${r.uf}`);const series=PORTES.map(p=>({type:'bar',name:p,barGap:'-100%',barCategoryGap:'28%',itemStyle:{color:CORES[p],borderRadius:0},label:{show:true,color:'#34475a',fontSize:11,formatter:q=>f2(q.value)},emphasis:{focus:'series'},data:d.map(r=>r.porte===p?{value:r.value,label:{position:r.value<0?'left':'right'}}:null)}));chart('p_rank',base(label(v),{sub:`${y}${zs?' · z-score':''}`,legend:{...legendBottom,bottom:'auto',top:70},grid:{left:96,right:76,top:112,bottom:50},xAxis:valueAxis(zs?'Z-score':label(v),32,{scale:false}),yAxis:catAxis(cats,{inverse:true}),tooltip:{trigger:'item',formatter:q=>`<b>${q.name}</b><br>${q.seriesName}: <b>${f2(q.value)}</b>`},series}));leitRank(v,y,zs,d)}
function renderSeries(){const v=$('sr_var').value,ctx=$('sr_ctx').checked,sm=$('sr_smooth').checked,chosen=new Set(trChecks().filter(i=>i.checked).map(i=>i.value)),yrs=unique(rows.map(r=>+r.ano)).sort((a,b)=>a-b),siglas=unique(rows.map(r=>r.sigla)).sort();
  const smooth=ys=>sm?ys.map((n,i)=>{if(n===null)return null;return avg(ys.slice(Math.max(0,i-1),i+2).filter(Number.isFinite))}):ys;
  const all=new Map(siglas.map(s=>{const m=new Map(rows.filter(r=>r.sigla===s).map(r=>[+r.ano,num(r[v])]));return [s,smooth(yrs.map(a=>m.has(a)?m.get(a):null))]}));
  const med=yrs.map((_,k)=>{const a=[...all.values()].map(y=>y[k]).filter(Number.isFinite).sort((p,q)=>p-q);if(!a.length)return null;const h=a.length/2;return a.length%2?a[Math.floor(h)]:(a[h-1]+a[h])/2});
  const MED='Mediana dos 27 TJs',GREY='#d3dbe4',series=[];let ci=0;
  if(ctx)siglas.filter(s=>!chosen.has(s)).forEach(s=>series.push({type:'line',name:s,data:all.get(s),symbol:'circle',symbolSize:3,showSymbol:false,z:1,lineStyle:{width:1.2,color:GREY},itemStyle:{color:'#8a97a6'},emphasis:{focus:'none',lineStyle:{width:2.4,color:'#8a97a6'}}}));
  series.push({type:'line',name:MED,data:med,symbol:'none',z:3,lineStyle:{width:3,type:'dashed',color:INK},itemStyle:{color:INK}});
  const hi=siglas.filter(s=>chosen.has(s));
  hi.forEach(s=>{const c=PALETTE[ci++%PALETTE.length];series.push({type:'line',name:s,data:all.get(s),symbol:'circle',symbolSize:6,z:4,lineStyle:{width:2.5,color:c},itemStyle:{color:c},emphasis:{focus:'series',lineStyle:{width:4}}})});
  chart('p_serie',base(label(v),{sub:hi.length?'':'Marque tribunais no filtro para destacá-los',legend:{...legendBottom,data:[MED,...hi]},grid:{left:92,right:30,top:78,bottom:92},xAxis:{...catAxis(yrs,{boundaryGap:false}),name:'Ano',nameLocation:'middle',nameGap:32,nameTextStyle:{color:'#34475a',fontSize:12,fontWeight:500},axisLine:{lineStyle:{color:'#cbd6e2'}}},yAxis:valueAxis(label(v),64),tooltip:{trigger:'item',formatter:q=>`<b>${q.seriesName}</b> · ${q.name}<br>${q.value===null||q.value===undefined?'s/d':f2(q.value)}`},series}));leitSeries(v,all,med,yrs,hi,sm)}
function renderCorr(){const vs=$('co_set').value==='ipc'?['cp.sus.fisc.penal','mag','dpjio','serv','tbaix.sus.fisc.penal','eff']:['igov','ipc_mod','egfp','egag','itp','igovtic'];const names=vs.map(label),d=byYear(year('co_ano'));const z=vs.map(a=>vs.map(b=>pearson(d.map(r=>num(r[a])),d.map(r=>num(r[b])))));const data=[];z.forEach((row,yi)=>row.forEach((val,xi)=>{if(Number.isFinite(val))data.push([xi,yi,val])}));chart('p_corr',base('Correlação de Pearson',{sub:String(year('co_ano')),grid:{left:170,right:96,top:96,bottom:130},xAxis:catAxis(names,{axisLine:{show:false},axisLabel:{rotate:35,interval:0,color:'#34475a'}}),yAxis:catAxis(names,{inverse:true,axisLine:{show:false},axisLabel:{interval:0,color:'#34475a',fontSize:12}}),visualMap:{min:-1,max:1,orient:'vertical',right:20,top:'middle',itemHeight:220,text:['+1','−1'],textStyle:{color:'#64748b'},calculable:false,inRange:{color:['#e7aab7','#fffdf7','#a7d2e8']}},tooltip:{formatter:q=>`${names[q.value[1]]} × ${names[q.value[0]]}<br>r = <b>${f2(q.value[2])}</b>`},series:[{type:'heatmap',data,label:{show:true,formatter:q=>f2(q.value[2]),color:'#243447',fontSize:12},itemStyle:{borderColor:'#fff',borderWidth:3,borderRadius:0},emphasis:{itemStyle:{borderColor:'#245b85',borderWidth:2}}}]}));leitCorr(vs,names,z,year('co_ano'),$('co_set').value,d.length)}
function fitLine(d){const x=d.map(r=>r.x),y=d.map(r=>r.y),mx=avg(x),my=avg(y),den=x.reduce((s,v)=>s+(v-mx)**2,0);if(!den)return null;const b=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/den,a=my-b*mx,ssr=y.reduce((s,v,i)=>s+(v-(a+b*x[i]))**2,0),sst=y.reduce((s,v)=>s+(v-my)**2,0);return {a,b,r2:sst?1-ssr/sst:NaN}}
function renderScatter(){const xv=$('sc_x').value,yv=$('sc_y').value,sv=$('sc_size').value;const d=byYear(year('sc_ano')).map(r=>({...r,x:num(r[xv]),y:num(r[yv]),s:sv===NONE?null:num(r[sv])})).filter(r=>r.x!==null&&r.y!==null&&(sv===NONE||r.s!==null));const smin=sv===NONE?0:Math.min(...d.map(r=>r.s)),smax=sv===NONE?1:Math.max(...d.map(r=>r.s));const size=r=>sv===NONE?12:8+24*Math.sqrt(Math.max(0,r.s-smin)/(smax-smin||1));const series=PORTES.map(p=>({type:'scatter',name:p,itemStyle:{color:CORES[p],opacity:.82,borderColor:'#fff',borderWidth:1},symbolSize:val=>val[4],label:{show:true,formatter:q=>q.value[3],position:'top',fontSize:10,color:'#34475a'},labelLayout:{hideOverlap:true},emphasis:{focus:'series',label:{fontWeight:'bold'}},data:d.filter(r=>r.porte===p).map(r=>[r.x,r.y,r.s,r.uf,size(r)])}));const f=$('sc_lm').checked?fitLine(d):null;if(f&&d.length){const xs=d.map(r=>r.x).sort((a,b)=>a-b),x0=xs[0],x1=xs[xs.length-1];series.push({type:'line',name:'Ajuste linear',symbol:'none',silent:true,tooltip:{show:false},lineStyle:{color:'#8a97a6',type:'dashed',width:2},data:[[x0,f.a+f.b*x0],[x1,f.a+f.b*x1]]})}chart('p_disp',base(`${label(yv)} × ${label(xv)}`,{sub:`${year('sc_ano')}${f?' · R² = '+fx(f.r2,3):''}`,legend:{...legendBottom},grid:{left:92,right:40,top:96,bottom:92},xAxis:valueAxis(label(xv),34),yAxis:valueAxis(label(yv),64),tooltip:{trigger:'item',formatter:q=>{const v=q.value;return `<b>${v[3]}</b> · ${q.seriesName}<br>${label(xv)}: ${f2(v[0])}<br>${label(yv)}: ${f2(v[1])}`+(sv===NONE?'':`<br>${label(sv)}: ${f2(v[2])}`)}},series}));leitScatter(xv,yv,sv,year('sc_ano'),d)}
function renderCompare(){const A=$('df_a').value,B=$('df_b').value;const d=byYear(2024).map(r=>({...r,a:num(r[A]),b:num(r[B])})).filter(r=>r.a!==null&&r.b!==null).sort((p,q)=>q.a-p.a||String(p.uf).localeCompare(String(q.uf)));const pos=(r,k)=>1+d.filter(o=>o[k]>r[k]).length;const ys=d.map(r=>`${r.uf} (${pos(r,'a')}º · ${pos(r,'b')}º)`);const connector={type:'custom',silent:true,z:1,data:d.map((r,i)=>[r.a,r.b,i]),encode:{x:[0,1],y:2},renderItem:(p,api)=>{const p1=api.coord([api.value(0),api.value(2)]),p2=api.coord([api.value(1),api.value(2)]);return {type:'line',shape:{x1:p1[0],y1:p1[1],x2:p2[0],y2:p2[1]},style:{stroke:'#c7cdd3',lineWidth:3,lineCap:'round'}}}};const tip=q=>{const r=d[q.value[1]],k=q.seriesIndex===1?'b':'a',I=k==='a'?A:B;return `<b>${r.uf}</b><br>${label(I)}: ${f2(r[k])} (${pos(r,k)}º)`};chart('p_dif',base(`${label(A)} × ${label(B)}`,{sub:'2024',legend:{type:'plain',top:70,icon:'rect',textStyle:{color:'#34475a'}},grid:{left:136,right:44,top:124,bottom:56},xAxis:valueAxis('Índice',32),yAxis:catAxis(ys,{inverse:true,splitLine:{show:true,lineStyle:{color:'#f1f4f7'}}}),tooltip:{trigger:'item',formatter:tip},series:[connector,{type:'scatter',name:label(B),z:3,symbolSize:16,itemStyle:{color:'rgba(227,26,28,.12)',borderColor:'#e31a1c',borderWidth:2.5},data:d.map((r,i)=>[r.b,i])},{type:'scatter',name:label(A),z:4,symbolSize:9,itemStyle:{color:'#1f78b4',borderColor:'#fff',borderWidth:1},data:d.map((r,i)=>[r.a,i])}]}));leitCompare(A,B,d,pos)}
const PAL=['#eff3ff','#bdd7e7','#6baed6','#3182bd','#08519c'],NA_COLOR='#cbd2d9';
const fmtv=v=>v===null||!Number.isFinite(v)?'s/d':(Math.abs(v)>=1e4?nf.format(v):fx(v,2));
function color(v,min,max){if(v===null||!Number.isFinite(v))return NA_COLOR;const t=max===min?.5:(v-min)/(max-min);return PAL[Math.max(0,Math.min(4,Math.floor(t*5)))]}
const ctr=f=>{try{const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];let best=null;for(const p of polys){const ring=p[0];let A=0,cx=0,cy=0;for(let i=0;i<ring.length-1;i++){const [x0,y0]=ring[i],[x1,y1]=ring[i+1],k=x0*y1-x1*y0;A+=k;cx+=(x0+x1)*k;cy+=(y0+y1)*k}A/=2;if(!A)continue;const q={a:Math.abs(A),lng:cx/(6*A),lat:cy/(6*A)};if(!best||q.a>best.a)best=q}return best?{lat:best.lat,lng:best.lng}:{lat:null,lng:null}}catch(e){return {lat:null,lng:null}}};
function renderMap(){if(!map||!geojson)return;const fv=$('mp_fill').value,bv=$('mp_bol').value,y=year('mp_ano'),d=byYear(y),lookup=new Map(d.map(r=>[r.uf,r]));const vals=d.map(r=>num(r[fv])).filter(v=>v!==null),min=Math.min(...vals),max=Math.max(...vals);const fc={type:'FeatureCollection',features:geojson.features.map(f=>{const uf=f.properties.UF||f.properties.uf||f.properties.SIGLA_UF||f.properties.sigla_uf,r=lookup.get(uf);return {...f,properties:{...f.properties,UF:uf,fill:r?num(r[fv]):null,bol:r&&bv!==NONE?num(r[bv]):null,lat:r?(num(r.lat)??ctr(f).lat):null,lng:r?(num(r.lng)??ctr(f).lng):null}}})};if(mapLayer)map.removeLayer(mapLayer);mapLayer=L.geoJSON(fc,{style:f=>({fillColor:color(f.properties.fill,min,max),fillOpacity:.85,color:'#fff',weight:1}),onEachFeature:(f,l)=>{const p=f.properties;l.bindTooltip(`${p.UF}: ${fmtv(p.fill)}`);l.on({mouseover:e=>e.target.setStyle({weight:2,color:'#333'}),mouseout:e=>mapLayer.resetStyle(e.target)})}}).addTo(map);if(bubbleLayer)map.removeLayer(bubbleLayer);if(bv!==NONE){const b=fc.features.map(f=>f.properties).filter(p=>p.bol!==null&&p.lat!==null&&p.lng!==null),lo=Math.min(...b.map(p=>p.bol)),hi=Math.max(...b.map(p=>p.bol));bubbleLayer=L.layerGroup();b.forEach(p=>L.circleMarker([p.lat,p.lng],{radius:hi===lo?10:4+16*Math.sqrt((p.bol-lo)/(hi-lo)),fillColor:'#d62728',fillOpacity:.65,color:'#fff',weight:1}).bindTooltip(`${p.UF} — ${label(bv)}: ${fmtv(p.bol)}`).addTo(bubbleLayer));bubbleLayer.addTo(map)}const lg=$('map-legend');lg.className='note map-legend';lg.innerHTML=`<span class="ttl">Cor: ${label(fv)} · ${y}${bv!==NONE?' · Bolhas: '+label(bv):''}</span>`+(vals.length?PAL.map((c,k)=>`<span><i style="background:${c}"></i>${fmtv(min+k*(max-min)/5)} – ${fmtv(min+(k+1)*(max-min)/5)}</span>`).join(''):'')+`<span><i style="background:${NA_COLOR}"></i>Sem dado</span>`;leitMap(fv,bv,y,d);map.invalidateSize();if(!mapFitted&&mapLayer.getBounds().isValid()){map.fitBounds(mapLayer.getBounds(),{padding:[12,12]});mapFitted=true}}
function normal(x){return Math.exp(-.5*x*x)/Math.sqrt(2*Math.PI)}function kde(v,xs){const h=Math.max(.15,1.06*sd(v)*Math.pow(v.length,-.2));return xs.map(x=>v.reduce((s,a)=>s+Math.exp(-.5*((x-a)/h)**2),0)/(v.length*h*Math.sqrt(2*Math.PI)))}
function renderDistribution(){const inds=[...document.querySelectorAll('#de_ind input:checked')].map(x=>x.value),d=byYear(2024),xs=Array.from({length:160},(_,i)=>-3.5+i*6.5/159),series=[];inds.forEach(v=>{const a=d.map(r=>num(r[v])).filter(x=>x!==null);if(a.length>=3){const ys=kde(zscore(a),xs);series.push({type:'line',name:label(v),smooth:true,showSymbol:false,symbol:'none',lineStyle:{width:v==='igov'?4:2},areaStyle:{opacity:.06},emphasis:{focus:'series'},data:xs.map((x,i)=>[x,ys[i]])})}});series.push({type:'line',name:'Normal teórica N(0,1)',showSymbol:false,symbol:'none',lineStyle:{color:'#d62728',type:'dashed',width:2},itemStyle:{color:'#d62728'},data:xs.map(x=>[x,normal(x)])});chart('p_dens',base('Densidade dos indicadores (z-score)',{sub:'2024',legend:legendBottom,grid:{left:80,right:30,top:96,bottom:92},xAxis:valueAxis('Z-score',34,{scale:false,min:-3.5,max:3}),yAxis:valueAxis('Densidade',58,{scale:false}),tooltip:{trigger:'axis',axisPointer:{type:'line',lineStyle:{color:'#cbd6e2'}},formatter:q=>`<b>Z = ${f2(q[0].value[0])}</b><br>`+q.map(s=>`${s.marker} ${s.seriesName}: ${fx(s.value[1],3)}`).join('<br>')},series}));leitDist(inds,d)}
const COLS=[['sigla','Tribunal'],['uf','UF'],['porte','Porte'],['ipc','IPC-Jus'],['ipc_mod','IPC modificado'],['itp','“ITP-Jus”'],['igovtic','iGovTIC-JUD'],['egag','EGAG-Jus'],['egfp','EGFP-Jus'],['igov','iGov-Jus'],['tcl_pct','Congestionamento (%)'],['tbaix.sus.fisc.penal','Processos baixados'],['cp.sus.fisc.penal','Processos pendentes'],['mag','Magistrados'],['serv','Servidores'],['dpjio.defla','Despesas (R$ 2024)'],['populacao','População']];let sort={key:'sigla',dir:1};
function renderTable(){const y=year('tb_ano'),q=$('tb_search').value.toLowerCase().trim();let d=byYear(y).filter(r=>COLS.some(([k])=>String(r[k]??'').toLowerCase().includes(q)));const miss=v=>v===null||v===undefined||v==='';d.sort((a,b)=>{const x=a[sort.key],z=b[sort.key];if(miss(x)||miss(z))return miss(x)===miss(z)?0:miss(x)?1:-1;return (typeof x==='number'&&typeof z==='number'?x-z:String(x).localeCompare(String(z),'pt-BR'))*sort.dir});$('tb_meta').textContent=`${d.length} registros · Ano ${y}. Clique no cabeçalho para ordenar.`;const table=document.createElement('table'),thead=document.createElement('thead'),tr=document.createElement('tr');COLS.forEach(([k,n])=>{const th=document.createElement('th');th.textContent=n;th.scope='col';if(k===sort.key)th.setAttribute('aria-sort',sort.dir>0?'ascending':'descending');th.onclick=()=>{sort={key:k,dir:sort.key===k?-sort.dir:1};renderTable()};tr.append(th)});thead.append(tr);table.append(thead);const tb=document.createElement('tbody');d.forEach(r=>{const tr=document.createElement('tr');COLS.forEach(([k])=>{const td=document.createElement('td'),v=r[k];td.textContent=typeof v==='number'?v.toLocaleString('pt-BR',{maximumFractionDigits:2}):(v??'–');if(v===null||v===undefined)td.className='na';tr.append(td)});tb.append(tr)});table.append(tb);$('tb').replaceChildren(table)}
function downloadCSV(){const d=byYear(year('tb_ano')),esc=v=>{if(v===null||v===undefined)return '';const s=typeof v==='number'?v.toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:6}):String(v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};const csv=[COLS.map(c=>esc(c[1])).join(';'),...d.map(r=>COLS.map(([k])=>esc(r[k])).join(';'))].join('\r\n'),blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`justica_estadual_${year('tb_ano')}.csv`;a.click();URL.revokeObjectURL(url)}
let methodLoaded=false;
function tocSheet(on){const a=$('mt_aside');if(!a)return;const was=a.classList.contains('open');if(on===was)return;a.classList.toggle('open',on);$('mt_back')?.classList.toggle('on',on);document.documentElement.classList.toggle('sheet-lock',on);$('mt_bar').setAttribute('aria-expanded',on);if(on){const c=$('mt_toc').querySelector('a.on');if(c)c.scrollIntoView({block:'center'})}}
window.tocSheet=tocSheet;
(function(){const bk=document.createElement('div');bk.className='fback';bk.id='mt_back';bk.addEventListener('click',()=>tocSheet(false));document.body.append(bk);$('mt_bar')?.addEventListener('click',()=>tocSheet(!$('mt_aside').classList.contains('open')));$('mt_close')?.addEventListener('click',()=>tocSheet(false));addEventListener('keydown',e=>{if(e.key==='Escape')tocSheet(false)})})();
async function loadMethod(){if(methodLoaded)return;const body=$('mt_body');try{const r=await fetch('metodologia.html?v=2');if(!r.ok)throw Error('metodologia.html não encontrado');body.innerHTML=await r.text();methodLoaded=true;
  const hs=[...body.querySelectorAll('h2,h3')];let a2=0,a3=0;const nums=hs.map(h=>h.tagName==='H2'?(a3=0,String(++a2).padStart(2,'0')):`${String(a2).padStart(2,'0')}.${++a3}`);
  const toc=$('mt_toc');toc.replaceChildren(...hs.map((h,i)=>{const a=document.createElement('a');a.href='#'+h.id;a.className='l'+h.tagName[1];const n=document.createElement('span');n.className='n';n.textContent=nums[i];const t=document.createElement('span');t.className='t';t.textContent=h.textContent;a.append(n,t);a.onclick=e=>{e.preventDefault();tocSheet(false);setTimeout(()=>h.scrollIntoView({behavior:'smooth',block:'start'}),60)};return a}));
  const links=[...toc.children];
  const setCur=i=>{links.forEach((l,k)=>l.classList.toggle('on',k===i));$('mt_cur').textContent=hs[i].textContent;$('mt_num').textContent='§ '+nums[i]};
  /* Seção atual = último título que já passou pelo topo da área de leitura; recalculado a cada rolagem */
  let curIdx=-1,ticking=false;
  const follow=(i,smooth=true)=>{const aside=$('mt_aside'),l=links[i];if(!aside||!l||innerWidth<=850||aside.scrollHeight<=aside.clientHeight)return;
    const ar=aside.getBoundingClientRect(),lr=l.getBoundingClientRect(),top=aside.scrollTop+(lr.top-ar.top)-aside.clientHeight*.35;
    try{aside.scrollTo({top:Math.max(0,top),behavior:smooth?'smooth':'auto'})}catch(e){aside.scrollTop=Math.max(0,top)}};
  const visible=i=>{const aside=$('mt_aside'),l=links[i];if(!aside||!l)return true;const ar=aside.getBoundingClientRect(),lr=l.getBoundingClientRect();return lr.top>=ar.top+4&&lr.bottom<=ar.bottom-4};
  const pick=()=>{ticking=false;if(!$('view-method').classList.contains('active')||!hs.length)return;const lim=(innerWidth<=850?160:110);let i=0;for(let k=0;k<hs.length;k++){if(hs[k].getBoundingClientRect().top-lim<=0)i=k;else break}
    if(i!==curIdx){curIdx=i;setCur(i);follow(i)}else if(!visible(i))follow(i,false)};
  addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(pick)}},{passive:true});addEventListener('resize',pick);
  if(hs.length){setCur(0);curIdx=0}requestAnimationFrame(pick);
  const prog=()=>{if(!$('view-method').classList.contains('active'))return;const r=body.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.3-r.top)/Math.max(1,r.height-innerHeight*.5)));$('mt_prog').style.transform=`scaleX(${p})`};addEventListener('scroll',prog,{passive:true});prog();
}catch(e){body.innerHTML='<p class="note">Não foi possível carregar a metodologia: '+e.message+'. Copie metodologia.html para a pasta do site.</p>'}}
const CHART_VIEWS={rankings:()=>renderRank(),series:()=>renderSeries(),correlations:()=>renderCorr(),scatter:()=>renderScatter(),compare:()=>renderCompare(),distribution:()=>renderDistribution()};
let actSeq=0;
async function activate(view){const seq=++actSeq;document.documentElement.dataset.view=view;if(window.closeSheets)closeSheets();if(window.tocSheet)tocSheet(false);document.querySelectorAll('.tab').forEach(b=>{const on=b.dataset.view===view;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});document.querySelector('.tab.active')?.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});document.querySelectorAll('.view').forEach(s=>s.classList.toggle('active',s.id===`view-${view}`));
  if(view==='method'){loadMethod();return}
  if(!rows.length)return;
  try{
    if(view==='data'){renderTable();return}
    if(view==='map'){await ensureMap();if(seq!==actSeq)return;setTimeout(()=>map.invalidateSize(),100);renderMap();return}
    const f=CHART_VIEWS[view];if(!f)return;
    await needEcharts();if(seq!==actSeq)return;f();
  }catch(e){showError('Falha ao montar a aba:\n'+e.message);console.error(e)}}
function wire(){document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>go(b.dataset.view));const warm=()=>{needEcharts().catch(()=>{})};$('tabs').addEventListener('pointerover',warm,{once:true});$('tabs').addEventListener('touchstart',warm,{once:true,passive:true});['rk_ind','rk_ano','rk_z'].forEach(id=>$(id).addEventListener('change',renderRank));['sr_var','sr_siglas','sr_smooth'].forEach(id=>$(id).addEventListener('change',renderSeries));$('sr_siglas').addEventListener('change',syncPortes);$('sr_busca').addEventListener('input',filterTribunals);$('sr_all').addEventListener('click',()=>markTribunals(true));$('sr_none').addEventListener('click',()=>markTribunals(false));document.querySelectorAll('input[name="sr_porte"]').forEach(x=>x.addEventListener('change',()=>{updateTribunals(x);renderSeries()}));['co_set','co_ano'].forEach(id=>$(id).addEventListener('change',renderCorr));['sc_x','sc_y','sc_size','sc_ano','sc_lm'].forEach(id=>$(id).addEventListener('change',renderScatter));['df_a','df_b'].forEach(id=>$(id).addEventListener('change',renderCompare));$('df_swap').addEventListener('click',()=>{const a=$('df_a').value;$('df_a').value=$('df_b').value;$('df_b').value=a;renderCompare()});$('sr_ctx').addEventListener('change',renderSeries);$('sr_filt').open=true;['mp_fill','mp_bol','mp_ano'].forEach(id=>$(id).addEventListener('change',renderMap));$('de_ind').addEventListener('change',renderDistribution);$('tb_ano').addEventListener('change',renderTable);$('tb_search').addEventListener('input',renderTable);$('tb_dl').addEventListener('click',downloadCSV)}
async function main(){document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>go(b.dataset.view));const v0=viewFromHash();if(v0&&v0!=='intro')activate(v0);try{const [dr,gr]=await Promise.all([fetch('data/tribunais.json'),fetch('data/ufs.geojson')]);if(!dr.ok||!gr.ok)throw Error('Não encontrei data/tribunais.json e/ou data/ufs.geojson. Copie os dois arquivos exportados pelo R para a pasta site/data/.');let dj=await dr.json();geojson=await gr.json();rows=Array.isArray(dj)?dj:(dj.data||dj.df||dj.dados||[]);if(!rows.length)throw Error('O JSON dos tribunais não é uma lista de observações. Confira o formato gerado por exporta_site.R.');initControls();wire();storyInit();window.refreshFbars&&refreshFbars();$('loading').classList.add('hidden');$('footer-count').textContent=`${rows.length} registros · ${unique(rows.map(r=>r.ano)).length} anos`;const v1=viewFromHash();if(v1&&v1!=='intro')activate(v1);}catch(e){showError('Falha ao iniciar o dashboard:\n'+e.message+'\n\nAbra por servidor HTTP, não diretamente como file://.');console.error(e)}}
main();

/* Altura da barra de abas (para o índice suspenso da metodologia) e abertura/fechamento do índice */
(function(){const t=document.querySelector('.tabs'),set=()=>document.documentElement.style.setProperty('--tabs-h',(t?t.offsetHeight:56)+'px');set();addEventListener('resize',set);addEventListener('load',set);
document.addEventListener('click',e=>{const b=e.target.closest('.toc-title');if(b)b.parentElement.classList.toggle('open')})})();

/* Navegação por gesto com deslize: a página acompanha o dedo (celular e tablet) */
(function(){
  const SKIP='select,input,textarea,button,.leaflet-container,.table-scroll,.tbl,.eqb,.tabs,.toc,.tlist,.controls,.fbar,.fback';
  const main=document.querySelector('main'),W=()=>window.innerWidth;
  const tabs=()=>[...document.querySelectorAll('.tab')],idx=()=>tabs().findIndex(b=>b.classList.contains('active'));
  let x0=0,y0=0,t0=0,dx=0,mode='idle',busy=false;
  const move=(x,ms,op)=>{main.style.transition=ms?`transform ${ms}ms cubic-bezier(.22,.8,.3,1),opacity ${ms}ms ease`:'none';main.style.transform=x?`translateX(${x}px)`:'';if(op!==undefined)main.style.opacity=op};
  const reset=()=>{main.style.transition='';main.style.transform='';main.style.opacity='';main.style.willChange='';busy=false};
  document.addEventListener('touchstart',e=>{if(busy||e.touches.length!==1){mode='idle';return}const t=e.touches[0];x0=t.clientX;y0=t.clientY;t0=Date.now();dx=0;mode=e.target.closest(SKIP)?'idle':'pending'},{passive:true});
  document.addEventListener('touchmove',e=>{if(mode==='idle'||busy)return;const t=e.touches[0],mx=t.clientX-x0,my=t.clientY-y0;
    if(mode==='pending'){if(Math.abs(mx)<10&&Math.abs(my)<10)return;if(Math.abs(mx)>Math.abs(my)*1.5){mode='drag';main.style.willChange='transform'}else{mode='idle';return}}
    const i=idx(),n=tabs().length;dx=((mx>0&&i<=0)||(mx<0&&i>=n-1))?mx*.22:mx;move(dx,0)},{passive:true});
  const end=e=>{if(mode!=='drag'){mode='idle';return}mode='idle';
    const i=idx(),j=i+(dx<0?1:-1),v=Math.abs(dx)/Math.max(1,Date.now()-t0),ok=e.type==='touchend'&&j>=0&&j<tabs().length&&(Math.abs(dx)>W()*.28||(v>.45&&Math.abs(dx)>40));
    if(!ok){move(0,230,'');setTimeout(reset,240);return}
    busy=true;const dir=dx<0?-1:1;move(dir*W(),180,0);
    setTimeout(()=>{try{go(tabs()[j].dataset.view);scrollTo(0,0)}catch(err){console.error(err)}move(-dir*W()*.5,0,0);requestAnimationFrame(()=>requestAnimationFrame(()=>{move(0,260,1);setTimeout(reset,280)}))},180);setTimeout(()=>{if(busy)reset()},1500)};
  document.addEventListener('touchend',end,{passive:true});document.addEventListener('touchcancel',end,{passive:true});
})();

/* ===================== Narrativa (aba "A história") ===================== */
const DIMS=['ipc_mod','itp','igovtic','egag','egfp'],DIMC={ipc_mod:'#245b85',itp:'#e08a2c',igovtic:'#2f9e77',egag:'#7c5cbf',egfp:'#c2410c',igov:'#122b40'};
const SHORT={ipc_mod:'IPC-Jus*',itp:'“ITP-Jus”',igovtic:'iGovTIC-JUD',egag:'EGAG-Jus',egfp:'EGFP-Jus',igov:'iGov-Jus',ipc:'IPC-Jus (CNJ)'};
const f1=v=>fx(v,1),fr=v=>(v<0?'−':'')+fx(Math.abs(v),2);
const rankMap=(d,k)=>Object.fromEntries(d.map(r=>[r.sigla,1+d.filter(o=>o[k]>r[k]).length]));
const sdev=a=>sd(a),med=a=>{const b=[...a].sort((x,y)=>x-y),h=b.length/2;return b.length%2?b[Math.floor(h)]:(b[h-1]+b[h])/2};
const S24=()=>byYear(2024).filter(r=>num(r.igov)!==null);
const col=(d,k)=>d.map(r=>num(r[k]));
const STORY_CHARTS={
  slope(){const d=S24(),ri=rankMap(d,'ipc'),rg=rankMap(d,'igov'),N=d.length,UP='#2f9e77',DN='#c2410c',series=[];
    d.forEach(r=>{const dl=ri[r.sigla]-rg[r.sigla],big=Math.abs(dl)>=8,c=!big?'#c9d3de':dl>0?UP:DN;
      series.push({type:'line',name:r.sigla,z:big?3:1,symbol:'circle',symbolSize:big?8:5,data:[[0,ri[r.sigla]],[1,rg[r.sigla]]],lineStyle:{width:big?2.6:1.2,color:c},itemStyle:{color:c},emphasis:{focus:'series',lineStyle:{width:3.5}},
        label:{show:true,formatter:q=>q.dataIndex===1?`${rg[r.sigla]}º ${r.sigla.replace('TJ','')}`:'',position:'right',fontSize:11,color:big?c:'#64748b',fontWeight:big?700:400},
        tooltip:{formatter:()=>`<b>${r.sigla}</b><br>IPC-Jus (CNJ): ${ri[r.sigla]}º<br>iGov-Jus: ${rg[r.sigla]}º<br>${dl>0?'Sobe '+dl:dl<0?'Cai '+(-dl):'Mantém'}${dl?' posiç'+(Math.abs(dl)>1?'ões':'ão'):''}`}})});
    const grp={};d.forEach(r=>{(grp[ri[r.sigla]]=grp[ri[r.sigla]]||[]).push(r.sigla.replace('TJ',''))});
    series.push({type:'scatter',silent:true,symbolSize:0,z:5,data:Object.entries(grp).map(([k,v])=>({value:[0,+k],label:{show:true,position:'left',formatter:`${v.join(', ')} ${k}º`,fontSize:11,color:'#64748b'}}))});
    return base('',{toolbox:{show:false},grid:{left:96,right:84,top:46,bottom:16},xAxis:{type:'value',min:0,max:1,show:false},yAxis:{type:'value',inverse:true,min:1,max:N,show:false},
      graphic:[{type:'text',left:8,top:10,style:{text:'IPC-Jus (CNJ)',font:'600 13px "Source Sans 3", sans-serif',fill:INK}},{type:'text',right:8,top:10,style:{text:'iGov-Jus',font:'600 13px "Source Sans 3", sans-serif',fill:INK}}],tooltip:{trigger:'item'},series})},
  corr(){const d=S24(),n=DIMS.map(k=>SHORT[k]),data=[];
    DIMS.forEach((a,yi)=>DIMS.forEach((b,xi)=>{if(xi<yi)data.push([xi,yi,pearson(col(d,a),col(d,b))]);else if(xi===yi)data.push({value:[xi,yi,1],itemStyle:{color:'#eef2f6'},label:{color:'#9aa8b6'}})}));
    const nw=$('sc_corr').clientWidth<560;return base('',{toolbox:{show:false},grid:nw?{left:2,right:4,top:8,bottom:6,containLabel:true}:{left:100,right:20,top:16,bottom:70},xAxis:catAxis(n,{axisLine:{show:false},axisLabel:{rotate:nw?40:30,color:'#34475a',fontSize:nw?10:11}}),yAxis:catAxis(n,{inverse:true,axisLine:{show:false},axisLabel:{color:'#34475a',fontSize:nw?10:11}}),
      visualMap:{show:false,min:-1,max:1,inRange:{color:['#d6456b','#f7d4dc','#fbfcfe','#cfe5f2','#245b85']}},tooltip:{formatter:q=>`${n[q.value[1]]} × ${n[q.value[0]]}<br>r = <b>${fr(q.value[2])}</b>`},
      series:[{type:'heatmap',data,label:{show:true,formatter:q=>q.value[0]===q.value[1]?'—':fr(q.value[2]),fontSize:nw?11:13,fontWeight:600,color:'#182433'},itemStyle:{borderColor:'#fff',borderWidth:3,borderRadius:0}}]})},
  strip(){const d=S24(),ks=[...DIMS,'igov'],ig=col(d,'igov');
    const nw=$('sc_strip').clientWidth<560;
    const cats=ks.map(k=>{const a=col(d,k),t=`dp ${f1(sdev(a))}${k==='igov'?'':' · r '+fr(pearson(a,ig))}`;return nw?`${SHORT[k]}  (${t})`:`${SHORT[k]}\n(${t})`});return base('',{toolbox:{show:false},grid:{left:nw?8:150,right:nw?12:24,top:nw?22:10,bottom:40},xAxis:valueAxis('Escore (0 a 100)',28,{min:0,max:100,scale:false}),yAxis:catAxis(cats,{inverse:true,axisLine:{show:false},axisLabel:nw?{inside:true,align:'left',verticalAlign:'bottom',padding:[0,0,16,0],color:'#34475a',fontSize:11,fontWeight:600}:{color:'#34475a',fontSize:11,lineHeight:15},axisTick:{show:false},splitLine:{show:true,lineStyle:{color:'#eef2f6'}}}),
      tooltip:{trigger:'item',formatter:q=>`<b>${q.data.s}</b><br>${SHORT[ks[q.data.value[1]]]}: ${f2(q.data.value[0])}`},
      series:ks.map((k,i)=>({type:'scatter',name:SHORT[k],symbolSize:k==='igov'?11:9,itemStyle:{color:DIMC[k],opacity:.55,borderColor:'#fff',borderWidth:.5},emphasis:{itemStyle:{opacity:1}},data:d.map(r=>({value:[num(r[k]),i],s:r.sigla}))}))})},
  map(){if(!geojson)return null;if(!echarts.getMap('br_uf'))echarts.registerMap('br_uf',{type:'FeatureCollection',features:geojson.features.map(f=>({...f,properties:{...f.properties,name:f.properties.UF||f.properties.uf||f.properties.SIGLA_UF}}))});
    const d=S24(),v=col(d,'igov');
    return base('',{toolbox:{show:false},tooltip:{trigger:'item',formatter:q=>q.data?`<b>${q.data.sigla}</b><br>iGov-Jus: ${f2(q.data.value)}<br>Porte: ${q.data.porte}`:q.name+': s/d'},
      visualMap:{min:Math.floor(Math.min(...v)),max:Math.ceil(Math.max(...v)),left:10,bottom:10,orient:'horizontal',itemWidth:12,itemHeight:140,calculable:false,text:[String(Math.ceil(Math.max(...v))),String(Math.floor(Math.min(...v)))],textStyle:{color:'#64748b',fontSize:11},inRange:{color:['#eaf2f9','#9cc8e6','#3b82c4','#123f6a']}},
      series:[{type:'map',map:'br_uf',roam:false,aspectScale:.95,layoutCenter:['52%','48%'],layoutSize:'98%',itemStyle:{borderColor:'#fff',borderWidth:1},emphasis:{label:{show:true,fontWeight:700},itemStyle:{areaColor:'#e08a2c'}},select:{disabled:true},label:{show:true,fontSize:9,color:'#1d3247'},data:d.map(r=>({name:r.uf,value:num(r.igov),sigla:r.sigla,porte:r.porte}))}]})}
};
function storyText(){const d=S24();if(!d.length)return;const ri=rankMap(d,'ipc'),rg=rankMap(d,'igov'),mv=d.map(r=>({s:r.sigla,a:ri[r.sigla],b:rg[r.sigla],dl:ri[r.sigla]-rg[r.sigla]})).sort((x,y)=>y.dl-x.dl);
  const n5=mv.filter(m=>Math.abs(m.dl)>=5).length,n0=mv.filter(m=>m.dl===0).length,u=mv.slice(0,2),dn=mv.slice(-2).reverse();
  $('fh-1').textContent=`${n5} dos ${d.length} tribunais mudam cinco posições ou mais`;
  $('ft-1').innerHTML=`<div id="bet_res"></div><p>Entre o IPC-Jus do CNJ e o iGov-Jus, <strong>${n5} dos ${d.length} tribunais mudam cinco posições ou mais</strong>${n0?`, e ${n0===1?'apenas um permanece':'apenas '+n0+' permanecem'} na mesma posição`:''}.</p><p>O ${u[0].s} passa do ${u[0].a}º para o ${u[0].b}º lugar, e o ${u[1].s}, do ${u[1].a}º para o ${u[1].b}º. No sentido oposto, o ${dn[0].s} cai do ${dn[0].a}º para o ${dn[0].b}º, e o ${dn[1].s}, do ${dn[1].a}º para o ${dn[1].b}º.</p><p>A resposta à primeira pergunta é negativa: o índice amplo não reproduz a ordem dada pela produtividade.</p>`;
  const pr=[];DIMS.forEach((a,i)=>DIMS.slice(i+1).forEach(b=>pr.push({a,b,r:pearson(col(d,a),col(d,b))})));pr.sort((x,y)=>x.r-y.r);
  const hiPos=Math.max(...pr.map(p=>p.r)),strong=pr.filter(p=>Math.abs(p.r)>=.5),rest=pr.filter(p=>Math.abs(p.r)<.5);
  $('fh-2').textContent=hiPos<.5?'Nenhuma dimensão repete a informação de outra':'As dimensões captam aspectos diferentes';
  $('ft-2').innerHTML=`<p>Nenhum par de dimensões tem correlação positiva alta: a maior é ${fr(hiPos)}.${rest.length?` Os coeficientes vão de ${fr(Math.min(...rest.map(p=>p.r)))} a ${fr(Math.max(...rest.map(p=>p.r)))}`:''}${strong.length?`, com ${strong.length===1?'uma exceção':strong.length+' exceções'}: ${strong.map(p=>`${SHORT[p.a]} e ${SHORT[p.b]} (r = ${fr(p.r)})`).join('; ')}`:''}.</p><p>Isso é compatível com dimensões que captam aspectos complementares do desempenho. A magnitude das correlações, porém, não é, isoladamente, um teste de robustez.</p>`;
  const ig=col(d,'igov'),st=DIMS.map(k=>{const a=col(d,k);return {k,min:Math.min(...a),max:Math.max(...a),sd:sdev(a),r:pearson(a,ig)}}),bySd=[...st].sort((x,y)=>x.sd-y.sd),byR=[...st].sort((x,y)=>y.r-x.r),lo=bySd[0],hi=bySd[bySd.length-1],top=byR[0];
  $('fh-3').textContent=Math.abs(lo.r)<.2?`O ${SHORT[lo.k]} pesa 20%, mas quase não diferencia os tribunais`:'Pesos iguais, influência desigual';
  $('ft-3').innerHTML=`<p>Todas as dimensões pesam 0,20, mas não diferenciam os tribunais na mesma medida. O ${SHORT[lo.k]} varia apenas entre ${f1(lo.min)} e ${f1(lo.max)} (desvio-padrão de ${f1(lo.sd)}) e quase não se associa ao índice final (r = ${fr(lo.r)}).</p><p>O ${SHORT[top.k]}, que vai de ${f1(top.min)} a ${f1(top.max)}, é a dimensão mais associada ao iGov-Jus (r = ${fr(top.r)}). O ${SHORT[hi.k]} é o mais disperso (de ${f1(hi.min)} a ${f1(hi.max)}; desvio-padrão de ${f1(hi.sd)}).</p><p>Pesos nominais iguais, portanto, não garantem influência empírica igual.</p>`;
  storyBet(n5,d.length);
  const srt=[...d].sort((a,b)=>b.igov-a.igov),mx=srt[0],mn=srt[srt.length-1],g={};d.forEach(r=>(g[r.porte]=g[r.porte]||[]).push(r.igov));
  const por=PORTES.filter(p=>g[p]).map(p=>({p,m:avg(g[p]),n:g[p].length})).sort((a,b)=>b.m-a.m);
  $('fh-4').textContent=`${f1(mx.igov-mn.igov)} pontos separam o primeiro do último colocado`;
  $('ft-4').innerHTML=`<p>Em 2024, o iGov-Jus vai de <strong>${f1(mn.igov)}</strong> (${mn.sigla}) a <strong>${f1(mx.igov)}</strong> (${mx.sigla}), com mediana de ${f1(med(ig))}.</p><p>Por porte, as médias ficam próximas: ${(t=>t.length>1?t.slice(0,-1).join('; ')+' e '+t[t.length-1]:t.join(''))(por.map(x=>`${f1(x.m)} nos ${x.n} tribunais de ${x.p.toLowerCase()} porte`))}.</p>`}
function storyInit(){storyText();ufInit();renderHome();const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);const k=e.target.dataset.chart;needEcharts().then(()=>{const o=STORY_CHARTS[k]();if(o)chart(e.target.id,o)}).catch(err=>console.error(err))}),{rootMargin:'200px 0px'});document.querySelectorAll('.story-chart').forEach(el=>io.observe(el))}
/* Rolagem suave para âncoras, indicador de capítulo e barra de leitura */
document.addEventListener('click',e=>{const a=e.target.closest('a[data-scroll],.story-nav a');if(!a)return;const t=document.querySelector(a.getAttribute('href'));if(!t)return;e.preventDefault();t.scrollIntoView({behavior:'smooth',block:'start'})});
(function(){const links=[...document.querySelectorAll('.story-nav a')];const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(l=>l.classList.toggle('on',l.dataset.cap===e.target.id))}),{rootMargin:'-40% 0px -55% 0px'});document.querySelectorAll('.chap').forEach(c=>io.observe(c));
  const bar=$('readbar'),st=document.querySelector('.story');const upd=()=>{if(!st||!$('view-intro').classList.contains('active')){bar.style.transform='scaleX(0)';return}const r=st.getBoundingClientRect(),p=Math.min(1,Math.max(0,-r.top/(r.height-innerHeight)));bar.style.transform=`scaleX(${p})`};addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd();
  $('cite_copy')?.addEventListener('click',()=>{navigator.clipboard?.writeText($('cite_txt').textContent.trim()).then(()=>{$('cite_copy').textContent='Citação copiada'})})})();

/* ===================== Celular: filtros suspensos ===================== */
(function(){
  const back=document.createElement('div');back.className='fback';back.setAttribute('aria-hidden','true');document.body.append(back);
  const bars=[];
  const summary=a=>{const parts=[];
    a.querySelectorAll(':scope > label > select').forEach(sel=>{const o=sel.selectedOptions[0];if(o&&!/^Nenhum/.test(o.textContent))parts.push(o.textContent)});
    a.querySelectorAll(':scope > label.check > input:checked').forEach(i=>{const t=i.parentElement.textContent.trim();if(!/em cinza/.test(t))parts.push(t)});
    if(a.querySelector('#sr_count')){const n=trChecks().filter(i=>i.checked).length;parts.push(n?`${n} tribuna${n>1?'is':'l'} em destaque`:'Nenhum tribunal em destaque')}
    if(a.querySelector('#de_ind')){const n=a.querySelectorAll('#de_ind input:checked').length;parts.push(`${n} indicador${n===1?'':'es'}`)}
    const q=a.querySelector('#tb_search');if(q&&q.value.trim())parts.push(`Busca: “${q.value.trim()}”`);
    return parts.join(' · ')};
  function open(v,on){v.classList.toggle('fopen',on);back.classList.toggle('on',on);document.documentElement.classList.toggle('sheet-lock',on);const b=v.querySelector('.fbar-btn');if(b)b.setAttribute('aria-expanded',on);if(on){v.querySelector('.sheet-close')?.focus({preventScroll:true})}else{refresh();}}
  function refresh(){bars.forEach(f=>f())}
  window.refreshFbars=refresh;
  window.closeSheets=()=>{document.querySelectorAll('.view.fopen').forEach(v=>open(v,false))};
  document.querySelectorAll('.view>aside.controls').forEach((a,k)=>{const v=a.parentElement;a.id=a.id||'ctl-'+k;
    const bar=document.createElement('div');bar.className='fbar';
    bar.innerHTML=`<button type="button" class="fbar-btn" aria-expanded="false" aria-controls="${a.id}"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1.5 3.5h13M4 8h8M6.5 12.5h3"/></svg>Filtros</button><span class="fbar-sum"></span>`;
    v.insertBefore(bar,a);
    const head=document.createElement('div');head.className='sheet-head';head.innerHTML='<strong>Filtros</strong><button type="button" class="sheet-close">Ver gráfico</button>';a.prepend(head);
    const sum=()=>{bar.querySelector('.fbar-sum').textContent=summary(a)};bars.push(sum);
    a.addEventListener('change',sum);a.addEventListener('input',sum);a.addEventListener('click',e=>{if(e.target.closest('.linkbtn'))setTimeout(sum,0)});
    bar.querySelector('.fbar-btn').addEventListener('click',()=>open(v,true));
    head.querySelector('.sheet-close').addEventListener('click',()=>open(v,false));});
  back.addEventListener('click',()=>closeSheets());
  addEventListener('keydown',e=>{if(e.key==='Escape')closeSheets()});
  matchMedia('(min-width:851px)').addEventListener('change',e=>{if(e.matches)closeSheets()});
  refresh();
})();

/* ===================== Palpite antes dos dados (lacuna de curiosidade e compromisso) ===================== */
const BET_KEY='igovjus_palpite';
const betGet=()=>{try{return JSON.parse(sessionStorage.getItem(BET_KEY)||'null')}catch(e){return null}};
const betSet=v=>{try{sessionStorage.setItem(BET_KEY,JSON.stringify(v))}catch(e){}};
let BET_ANS=null,BET_N=27,BET_MEM=null;
function storyBet(n5,N){BET_ANS=n5;BET_N=N;betPaint()}
function betPaint(){const g=BET_MEM||betGet();document.querySelectorAll('#bet .bet-opts button').forEach(b=>{const on=g&&+b.dataset.lo===g.lo;b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',on?'true':'false')});
  const fb=$('bet_fb');if(fb)fb.innerHTML=g?`Palpite registrado: <strong>${g.t}</strong>. A resposta está no capítulo 5. <a href="#achado-1" data-scroll>Ver a resposta ↓</a>`:'';
  const res=$('bet_res');if(!res||BET_ANS===null)return;
  if(!g){res.innerHTML='';return}
  const hit=BET_ANS>=g.lo&&BET_ANS<=g.hi;res.innerHTML=`<p class="bet-res ${hit?'hit':'miss'}"><span>Seu palpite: ${g.t}</span><strong>${hit?'Acertou.':'Resposta: '+BET_ANS+'.'}</strong></p>`}
document.addEventListener('click',e=>{const b=e.target.closest('#bet .bet-opts button');if(!b)return;const g={lo:+b.dataset.lo,hi:+b.dataset.hi,t:b.textContent};BET_MEM=g;betSet(g);betPaint()});
betPaint();

/* ===================== O tribunal do seu estado (efeito de autorreferência) ===================== */
const UFN={AC:'Acre',AL:'Alagoas',AP:'Amapá',AM:'Amazonas',BA:'Bahia',CE:'Ceará',DF:'Distrito Federal',ES:'Espírito Santo',GO:'Goiás',MA:'Maranhão',MT:'Mato Grosso',MS:'Mato Grosso do Sul',MG:'Minas Gerais',PA:'Pará',PB:'Paraíba',PR:'Paraná',PE:'Pernambuco',PI:'Piauí',RJ:'Rio de Janeiro',RN:'Rio Grande do Norte',RS:'Rio Grande do Sul',RO:'Rondônia',RR:'Roraima',SC:'Santa Catarina',SP:'São Paulo',SE:'Sergipe',TO:'Tocantins'};
function ufInit(){const sel=$('uf_sel');if(!sel)return;const d=S24();const ufs=d.map(r=>r.uf).sort((a,b)=>(UFN[a]||a).localeCompare(UFN[b]||b,'pt-BR'));
  sel.replaceChildren(new Option('Escolha…',''),...ufs.map(u=>new Option(`${UFN[u]||u} (${u})`,u)));
  sel.addEventListener('change',()=>ufRender(sel.value))}
function ufRender(uf){const card=$('uf_card');if(!uf){card.innerHTML='<p class="uf-empty">O resultado aparece aqui.</p>';return}
  const d=S24(),r=d.find(x=>x.uf===uf);if(!r)return;const N=d.length,ri=rankMap(d,'ipc')[r.sigla],rg=rankMap(d,'igov')[r.sigla],dl=ri-rg;
  const rows=DIMS.map(k=>{const v=num(r[k]),m=med(col(d,k)),pos=rankMap(d,k)[r.sigla];return `<li><span class="nm">${SHORT[k]}</span><span class="tr"><i class="bar" style="width:${Math.max(0,Math.min(100,v))}%;background:${DIMC[k]}"></i><i class="mk" style="left:${Math.max(0,Math.min(100,m))}%" title="Mediana: ${f1(m)}"></i></span><b>${f1(v)}</b><small>${pos}º</small></li>`}).join('');
  card.innerHTML=`<header class="uf-h"><span class="uf-k">${UFN[uf]||uf}</span><strong>${r.sigla}</strong><span class="uf-p">${r.porte} porte</span></header>
   <div class="uf-ranks"><div><span>IPC-Jus (CNJ)</span><strong>${ri}º</strong></div><div class="arr ${dl>0?'up':dl<0?'dn':''}">${dl>0?'▲ sobe '+dl:dl<0?'▼ cai '+(-dl):'= mantém'}${dl?(Math.abs(dl)>1?' posições':' posição'):''}</div><div><span>iGov-Jus</span><strong>${rg}º</strong></div></div>
   <p class="uf-sub">iGov-Jus: <b>${f1(r.igov)}</b> de 100 · posição ${rg}º de ${N}</p>
   <ul class="uf-dims">${rows}</ul>
   <p class="uf-note">Barra: escore do tribunal (0 a 100). Traço vertical: mediana dos ${N} tribunais. À direita, a posição em cada dimensão.</p>
   <button type="button" class="linkbtn big" data-go="rankings">Ver o ranking completo</button>`}

function renderHome(){const el=$('home_top');if(!el)return;const d=byYear(2024).filter(r=>num(r.igov)!==null).sort((a,b)=>b.igov-a.igov).slice(0,5);if(!d.length)return;
  el.innerHTML=d.map((r,i)=>`<li><span class="pos">${i+1}º</span><span class="nm">${r.sigla}</span><span class="bar"><i style="width:${Math.max(0,Math.min(100,r.igov))}%;background:${CORES[r.porte]}"></i></span><b>${f1(r.igov)}</b></li>`).join('')}

/* ===================== Leitura dos gráficos: texto gerado por regras a partir dos dados filtrados ===================== */
const LT_REG={AC:'Norte',AM:'Norte',AP:'Norte',PA:'Norte',RO:'Norte',RR:'Norte',TO:'Norte',AL:'Nordeste',BA:'Nordeste',CE:'Nordeste',MA:'Nordeste',PB:'Nordeste',PE:'Nordeste',PI:'Nordeste',RN:'Nordeste',SE:'Nordeste',DF:'Centro-Oeste',GO:'Centro-Oeste',MS:'Centro-Oeste',MT:'Centro-Oeste',ES:'Sudeste',MG:'Sudeste',RJ:'Sudeste',SP:'Sudeste',PR:'Sul',RS:'Sul',SC:'Sul'};
const LT_ABS=['tbaix.sus.fisc.penal','cp.sus.fisc.penal','mag','serv','dpjio.defla','dpjio'];
const ltIdx=k=>Object.values(INDEX).includes(k);
const ltNm=k=>{const s=label(k);return /^[A-ZÁÉÍÓÚ][a-zà-ú]/.test(s)?s[0].toLowerCase()+s.slice(1):s};
const ltSuj=k=>ltIdx(k)?['o '+label(k),'vai']:['os valores de '+ltNm(k),'vão'];
const ltF=(k,v)=>v===null||!Number.isFinite(v)?'s/d':ltIdx(k)?f1(v):k==='tcl_pct'?fx(v,1)+'%':Math.abs(v)>=1e6?nf.format(v):Math.abs(v)>=100?fx(v,0):fx(v,1);
const ltLista=a=>a.length>1?a.slice(0,-1).join(', ')+' e '+a[a.length-1]:a.join('');
const ltSg=(x,d=1)=>(x>0?'+':x<0?'−':'')+fx(Math.abs(x),d);
const ltForca=r=>{const a=Math.abs(r);return a>=.7?'forte':a>=.4?'moderada':a>=.2?'fraca':'praticamente nula'};
/* Valor crítico de |r| para H0: ρ = 0, bicaudal a 5% (t aproximado por 1,96 + 2,4/gl) */
const ltRc=n=>{const g=n-2;if(g<1)return 1;const t=1.96+2.4/g;return t/Math.sqrt(t*t+g)};
const ltTrib=(n)=>n===1?'tribunal':'tribunais';
function ltSet(id,ps){const el=$(id);if(!el)return;el.innerHTML='<p class="lt-k">Leitura do gráfico</p>'+ps.filter(Boolean).map(p=>'<p>'+p+'</p>').join('')}

function leitRank(v,y,zs,d){
  const id='lt_rank';if(!d.length){ltSet(id,[`Não há dados de ${ltNm(v)} para ${y}.`]);return}
  const n=d.length,rs=[...d].sort((a,b)=>num(b[v])-num(a[v])),t=rs[0],b=rs[n-1],raw=rs.map(r=>num(r[v])),[s,vb]=ltSuj(v),ps=[];
  let p=`Em ${y}, ${s} ${vb} de <strong>${ltF(v,num(b[v]))}</strong> (${b.sigla}) a <strong>${ltF(v,num(t[v]))}</strong> (${t.sigla}), com mediana de ${ltF(v,med(raw))} entre os ${n} tribunais.`;
  if(zs){const zt=d[0].value,zb=d[n-1].value;p+=` Em z-score, o ${d[0].sigla} fica ${f2(zt)} desvio${Math.abs(zt)>=2?'s':''}-padrão acima da média e o ${d[n-1].sigla}, ${f2(-zb)} abaixo.`}
  ps.push(p);
  if(v==='ipc'||v==='ipc_mod'){const f=rs.filter(r=>num(r[v])>=99.995).map(r=>r.sigla);if(f.length)ps.push(`${f.length} ${ltTrib(f.length)} ${f.length>1?'atingem':'atinge'} o escore máximo (100) e ${f.length>1?'formam':'forma'} a fronteira de eficiência do modelo DEA nesse ano${f.length<=8?': '+ltLista(f):''}.`)}
  const g={};rs.forEach(r=>(g[r.porte]=g[r.porte]||[]).push(num(r[v])));
  const por=PORTES.filter(q=>g[q]).map(q=>`${ltF(v,avg(g[q]))} nos de ${q.toLowerCase()} porte`);
  const c5={};rs.slice(0,5).forEach(r=>c5[r.porte]=(c5[r.porte]||0)+1);
  const t5=PORTES.filter(q=>c5[q]).map(q=>`${c5[q]} de ${q.toLowerCase()} porte`);
  ps.push(`Por porte, a média é de ${ltLista(por)}. Entre os cinco primeiros colocados, há ${ltLista(t5)}.`);
  if(!zs){const pv=byYear(y-1).map(r=>num(r[v])).filter(x=>x!==null);if(pv.length>=3){const m0=med(pv),m1=med(raw),dl=ltIdx(v)?m1-m0:(m0?100*(m1-m0)/Math.abs(m0):NaN);if(Number.isFinite(dl))ps.push(Math.abs(dl)<.05?`A mediana praticamente não muda em relação a ${y-1}.`:`Em relação a ${y-1}, a mediana ${dl>0?'sobe':'cai'} ${ltIdx(v)?fx(Math.abs(dl),1)+(Math.abs(dl)>=2||Math.abs(dl)<1?' pontos':' ponto'):fx(Math.abs(dl),1)+'%'}.`)}}
  ltSet(id,ps)}

function leitSeries(v,all,mdn,yrs,hi,sm){
  const id='lt_serie',ps=[],pct=v==='tcl_pct',ok=yrs.map((y,k)=>[y,mdn[k],k]).filter(p=>Number.isFinite(p[1]));
  if(!ok.length){ltSet(id,[`Não há dados de ${ltNm(v)} no período.`]);return}
  const [y0,m0]=ok[0],[y1,m1,k1]=ok[ok.length-1],pk=ok.reduce((a,b)=>b[1]>a[1]?b:a),lo=ok.reduce((a,b)=>b[1]<a[1]?b:a);
  const var_=pct?`${ltSg(m1-m0)} ${Math.abs(m1-m0)>=2||Math.abs(m1-m0)<1?'pontos percentuais':'ponto percentual'}`:(m0?`${ltSg(100*(m1-m0)/Math.abs(m0))}%`:'');
  let p=`A mediana dos 27 tribunais em ${ltNm(v)} passa de <strong>${ltF(v,m0)}</strong> em ${y0} para <strong>${ltF(v,m1)}</strong> em ${y1}${var_?' ('+var_+')':''}.`;
  if(pk[0]!==y0&&pk[0]!==y1)p+=` O valor mais alto da mediana ocorre em ${pk[0]} (${ltF(v,pk[1])}).`;if(lo[0]!==y0&&lo[0]!==y1)p+=` O valor mais baixo da mediana ocorre em ${lo[0]} (${ltF(v,lo[1])}).`;ps.push(p);
  const last=[...all.entries()].map(([s,ys])=>[s,ys[k1]]).filter(q=>Number.isFinite(q[1])).sort((a,b)=>b[1]-a[1]);
  if(last.length>=2){const [sa,va]=last[0],[sb,vb]=last[last.length-1];
    ps.push(pct?`Em ${y1}, a diferença entre o maior valor (${sa}, ${fx(va,1)}%) e o menor (${sb}, ${fx(vb,1)}%) é de ${fx(va-vb,1)} pontos percentuais.`:vb>0?`Em ${y1}, o maior valor (${sa}, ${ltF(v,va)}) equivale a ${fx(va/vb,1)} vezes o menor (${sb}, ${ltF(v,vb)}).`:`Em ${y1}, o maior valor é o do ${sa} (${ltF(v,va)}) e o menor, o do ${sb} (${ltF(v,vb)}).`)}
  if(!hi.length)ps.push('Marque tribunais no filtro para comparar a trajetória de cada um com a mediana.');
  else if(hi.length<=5)ps.push(hi.map(s=>{const ys=all.get(s),f=yrs.map((y,k)=>[y,ys[k]]).filter(q=>Number.isFinite(q[1]));if(!f.length)return `O ${s} não tem dados para essa variável.`;const a=f[0],b=f[f.length-1],cmp=b[0]===y1&&Number.isFinite(m1)?(b[1]>m1?', acima da mediana':b[1]<m1?', abaixo da mediana':', igual à mediana'):'';return `O ${s} passa de ${ltF(v,a[1])} (${a[0]}) para ${ltF(v,b[1])} (${b[0]})${cmp}.`}).join(' '));
  else{const ab=hi.filter(s=>Number.isFinite(all.get(s)[k1])&&all.get(s)[k1]>m1).length;ps.push(`Dos ${hi.length} tribunais em destaque, ${ab} ${ab===1?'fica':'ficam'} acima da mediana em ${y1}.`)}
  if(sm)ps.push('Os valores estão suavizados por média móvel de 3 anos.');
  ltSet(id,ps)}

function leitCorr(vs,names,z,y,set,n){
  const id='lt_corr',pr=[];for(let i=0;i<vs.length;i++)for(let j=i+1;j<vs.length;j++)if(Number.isFinite(z[i][j]))pr.push({a:names[i],b:names[j],r:z[i][j]});
  if(!pr.length){ltSet(id,[set==='igov'?`Não há dados dos componentes do iGov-Jus para ${y}: eles existem apenas para 2024.`:`Não há dados suficientes para ${y}.`]);return}
  pr.sort((x,w)=>w.r-x.r);const hiP=pr[0],loP=pr[pr.length-1],rc=ltRc(n),nf7=pr.filter(p=>Math.abs(p.r)>=.7).length,ns=pr.filter(p=>Math.abs(p.r)<rc).length,ps=[];
  ps.push(`Em ${y}, a correlação mais alta é entre ${hiP.a} e ${hiP.b} (r = <strong>${fr(hiP.r)}</strong>, ${ltForca(hiP.r)}). `+(loP.r<0?`A mais negativa é entre ${loP.a} e ${loP.b} (r = ${fr(loP.r)}).`:`A mais baixa é entre ${loP.a} e ${loP.b} (r = ${fr(loP.r)}); não há correlação negativa no conjunto.`));
  ps.push(`${nf7} dos ${pr.length} pares ${nf7===1?'tem':'têm'} |r| igual ou superior a 0,70. Com ${n} tribunais, coeficientes entre −${f2(rc)} e ${f2(rc)} não são estatisticamente diferentes de zero a 5%, o que vale para ${ns} ${ns===1?'par':'pares'}.`);
  if(set==='ipc')ps.push('Processos, magistrados, servidores e despesas estão em valores absolutos e crescem com o tamanho do tribunal, o que tende a elevar as correlações entre eles.');
  ltSet(id,ps)}

function leitScatter(xv,yv,sv,y,d){
  const id='lt_disp';if(xv===yv){ltSet(id,['Os dois eixos mostram a mesma variável. Escolha variáveis diferentes para ver a associação entre elas.']);return}
  if(d.length<3){ltSet(id,[`Não há dados suficientes de ${ltNm(xv)} e ${ltNm(yv)} para ${y}.`]);return}
  const n=d.length,r=pearson(d.map(q=>q.x),d.map(q=>q.y)),rc=ltRc(n),f=fitLine(d),ps=[];
  ps.push((Math.abs(r)<.2?`Em ${y}, praticamente não há associação linear entre ${ltNm(xv)} e ${ltNm(yv)} (r = <strong>${fr(r)}</strong>).`:`Em ${y}, a associação entre ${ltNm(xv)} e ${ltNm(yv)} é ${r>0?'positiva':'negativa'} e ${ltForca(r)} (r = <strong>${fr(r)}</strong>): tribunais com valores mais altos no eixo horizontal tendem a ter valores ${r>0?'mais altos':'mais baixos'} no eixo vertical.`)+` ${Math.abs(r)<rc?`Com ${n} tribunais, essa correlação não é estatisticamente diferente de zero a 5%.`:'A correlação é estatisticamente diferente de zero a 5%.'}`+(f&&Number.isFinite(f.r2)?` A reta de ajuste explica ${fx(100*f.r2,0)}% da variação do eixo vertical.`:''));
  if(f){const res=d.map(q=>({s:q.sigla,e:q.y-(f.a+f.b*q.x)})).sort((a,b)=>b.e-a.e),up=res[0],dn=res[res.length-1];ps.push(`Os tribunais mais distantes da reta são o ${up.s}, acima dela (valor no eixo vertical maior do que o previsto pelo eixo horizontal), e o ${dn.s}, abaixo.`)}
  if(sv!==NONE){const big=[...d].sort((a,b)=>b.s-a.s)[0];ps.push(`O tamanho dos pontos é proporcional a ${ltNm(sv)}; o maior é o do ${big.sigla} (${ltF(sv,big.s)}).`)}
  if(LT_ABS.includes(xv)||LT_ABS.includes(yv))ps.push('Variáveis em valores absolutos acompanham o tamanho do tribunal; parte da associação pode refletir apenas essa diferença de escala.');
  ps.push('Correlação indica associação, não relação de causa.');
  ltSet(id,ps)}

function leitCompare(A,B,d,pos){
  const id='lt_dif';if(A===B){ltSet(id,['Os dois índices selecionados são o mesmo. Escolha índices diferentes para comparar as posições.']);return}
  if(d.length<3){ltSet(id,['Não há dados suficientes para comparar esses índices em 2024.']);return}
  const N=d.length,mv=d.map(r=>{const pa=pos(r,'a'),pb=pos(r,'b');return {s:r.sigla,pa,pb,dl:pa-pb}}),n5=mv.filter(m=>Math.abs(m.dl)>=5).length,n0=mv.filter(m=>m.dl===0).length;
  const up=[...mv].sort((a,b)=>b.dl-a.dl)[0],dn=[...mv].sort((a,b)=>a.dl-b.dl)[0],rho=pearson(mv.map(m=>m.pa),mv.map(m=>m.pb)),ps=[];
  ps.push(`Do ${label(A)} para o ${label(B)}, <strong>${n5} dos ${N} tribunais</strong> mudam cinco posições ou mais${n0?`, e ${n0} ${n0===1?'mantém':'mantêm'} a mesma posição`:''}.`);
  const mov=[];if(up.dl>0)mov.push(`A maior subida é a do ${up.s}, do ${up.pa}º para o ${up.pb}º lugar`);if(dn.dl<0)mov.push(`a maior queda, a do ${dn.s}, do ${dn.pa}º para o ${dn.pb}º`);
  if(mov.length)ps.push(mov.join('; ')+'.');
  if(Number.isFinite(rho))ps.push(`A correlação entre as posições nos dois índices é de ${fr(rho)}: ${rho>=.7?'as ordenações são parecidas':rho>=.4?'as ordenações coincidem só em parte':'as ordenações são bem diferentes'}.`);
  ltSet(id,ps)}

function leitMap(fv,bv,y,d){
  const id='lt_mapa',v=d.map(r=>({uf:r.uf,x:num(r[fv]),b:bv===NONE?null:num(r[bv])})).filter(q=>q.x!==null).sort((a,b)=>b.x-a.x);
  if(!v.length){ltSet(id,[`Não há dados de ${ltNm(fv)} para ${y}.`]);return}
  const nmUF=u=>UFN[u]||u,ps=[],k=Math.min(3,Math.floor(v.length/2));
  ps.push(`Em ${y}, os ${k} maiores valores de ${ltNm(fv)} são: ${ltLista(v.slice(0,k).map(q=>`${nmUF(q.uf)} (${ltF(fv,q.x)})`))}. Os ${k} menores: ${ltLista(v.slice(-k).reverse().map(q=>`${nmUF(q.uf)} (${ltF(fv,q.x)})`))}.`);
  const g={};v.forEach(q=>{const r=LT_REG[q.uf];if(r)(g[r]=g[r]||[]).push(q.x)});const rg=Object.entries(g).map(([r,a])=>({r,m:avg(a)})).sort((a,b)=>b.m-a.m);
  if(rg.length>1)ps.push(`Por região, a média vai de ${ltF(fv,rg[rg.length-1].m)} no ${rg[rg.length-1].r} a ${ltF(fv,rg[0].m)} no ${rg[0].r}.`);
  if(bv!==NONE){const w=v.filter(q=>q.b!==null);if(w.length>=3){const r=pearson(w.map(q=>q.x),w.map(q=>q.b));if(Number.isFinite(r))ps.push(`Entre os estados, a correlação da variável da cor com ${ltNm(bv)}, mostrada nas bolhas, é de ${fr(r)} (${ltForca(r)}).`)}}
  const miss=27-v.length;if(miss>0)ps.push(`${miss} ${miss===1?'estado aparece':'estados aparecem'} sem dado.`);
  if(LT_ABS.includes(fv))ps.push('Por ser um valor absoluto, a variável acompanha o tamanho de cada estado. As versões por 100 mil habitantes permitem comparar estados de tamanhos diferentes.');
  ltSet(id,ps)}

function leitDist(inds,d){
  const id='lt_dens';if(!inds.length){ltSet(id,['Marque ao menos um indicador para ver a distribuição.']);return}
  const st=inds.map(k=>{const rr=d.filter(r=>num(r[k])!==null),a=rr.map(r=>num(r[k]));if(a.length<3)return null;const z=zscore(a),n=a.length,sk=n/((n-1)*(n-2))*z.reduce((s,x)=>s+x**3,0);return {k,n,sk,out:rr.map((r,i)=>({s:r.sigla,z:z[i]})).filter(o=>Math.abs(o.z)>=2)}}).filter(Boolean);
  if(!st.length){ltSet(id,['Não há dados suficientes para os indicadores marcados.']);return}
  const ps=[],bySk=[...st].sort((a,b)=>Math.abs(b.sk)-Math.abs(a.sk)),m=bySk[0];
  let p=`Entre os indicadores marcados, o mais assimétrico é o ${label(m.k)} (assimetria de ${fr(m.sk)}), com ${m.sk<0?'cauda à esquerda: a maior parte dos tribunais se concentra em valores altos e alguns ficam bem abaixo':'cauda à direita: a maior parte dos tribunais se concentra em valores baixos e alguns ficam bem acima'}.`;
  if(st.length>1){const s=bySk[bySk.length-1];p+=` O ${label(s.k)} é o mais próximo de uma distribuição simétrica (${fr(s.sk)}).`}ps.push(p);
  const out=st.flatMap(x=>x.out.map(o=>`${o.s} no ${label(x.k)} (${fr(o.z)})`));
  ps.push(out.length?`Ficam a dois desvios-padrão ou mais da média: ${ltLista(out)}.`:'Nenhum tribunal fica a dois desvios-padrão ou mais da média nos indicadores marcados.');
  ps.push(`Com ${st[0].n} tribunais, a forma das curvas depende bastante da suavização usada; a assimetria resume melhor a diferença em relação à normal.`);
  ltSet(id,ps)}
