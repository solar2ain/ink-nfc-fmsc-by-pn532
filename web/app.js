/* SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('bundle').textContent), C=window.InkNfc, $=id=>document.getElementById(id);
  const I=window.InkNfcLocale,{t}=I,live=(id,render)=>I.bind($(id),'textContent',render);
  I.captureStatic(document.documentElement);
  I.bind($('connect'),'@aria-label',()=>t('连接读写器'));
  I.bind($('connect'),'@title',()=>t('连接读写器'));
  $('language').value=I.preference;
  $('language').onchange=()=>I.choose($('language').value);
  const themeSystem=matchMedia('(prefers-color-scheme: dark)'),themeKey='ink-nfc-web-theme';
  let theme='auto';
  try{const value=localStorage.getItem(themeKey);if(value==='light'||value==='dark')theme=value;}catch(_){}
  function applyTheme(){
    document.documentElement.dataset.theme=theme==='auto'?(themeSystem.matches?'dark':'light'):theme;
    $('theme').querySelector(`input[value="${theme}"]`).checked=true;
  }
  $('theme').onchange=event=>{
    theme=event.target.value;
    try{localStorage.setItem(themeKey,theme);}catch(_){}
    applyTheme();
  };
  themeSystem.addEventListener('change',applyTheme);
  applyTheme();
  const screenChoices=data.profiles.flatMap(p=>[p,...(p.id==='huawei_a0_jd79665'?[{...p,id:'huawei_a0x',name:'A0.1 · 左右半屏互换（552 行）',row_mapping:'a0_half_swap',stored_only:true}]:p.id==='huawei_a1_jd79665'?[{...p,id:'huawei_a11_factory',name:'A1.1 · 原厂 552 行',stored_only:true}]:[])]);
  const mobile=!!navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent),serialAvailable=!!navigator.serial&&isSecureContext&&!mobile;
  const state={source:null,sourceName:'',kind:'image',sample:null,ink:null,strokeActive:false,native:false,profile:null,fields:null,candidates:[],selectionReady:false,loading:false,loadId:0,revision:0,prepared:null,rendering:false,queued:false,busy:false,gate:false,io:null,pn:null,abort:null,logs:[],mode:'move',paint:0,rotation:'auto',panX:0,panY:0,undo:[],redo:[]};
  const preview=$('preview'),display=preview.getContext('2d'),canvas=newCanvas(400,300),ctx=canvas.getContext('2d');
  const previewArea=$('dropzone'),previewHolder=preview.parentElement;
  let previewTurn=false;
  // Keep all raster, brush, and transport coordinates in the native frame.
  function presentPreview(){
    const mode=$('preview-orientation').value,w=canvas.width,h=canvas.height,source=state.source;
    let landscape=w>h;
    if(mode!=='auto')landscape=mode==='landscape';
    else if(source){
      const sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height;
      if(sw!==sh){
        const automatic=(sw>sh)!==(w>h)?90:0;
        const rotation=state.rotation==='auto'?automatic:Number(state.rotation);
        landscape=(sw>sh)!==((rotation-automatic)%180!==0);
      }
    }
    previewTurn=w!==h&&landscape!==(w>h);
    const vw=previewTurn?h:w,vh=previewTurn?w:h;
    if(preview.width!==vw)preview.width=vw;if(preview.height!==vh)preview.height=vh;
    display.setTransform(...(previewTurn?[0,-1,1,0,0,w]:[1,0,0,1,0,0]));
    display.drawImage(canvas,0,0);
  }
  $('preview-orientation').addEventListener('change',presentPreview);
  function positionPreview(){const offset=Math.max(16,previewArea.clientHeight/3-previewHolder.getBoundingClientRect().height/2),value=Math.round(offset)+'px';if(previewHolder.style.getPropertyValue('--preview-offset')!==value)previewHolder.style.setProperty('--preview-offset',value);}
  if(window.ResizeObserver){const observer=new ResizeObserver(positionPreview);observer.observe(previewArea);observer.observe(previewHolder);}else window.addEventListener('resize',positionPreview);
  function icons(parent=document){for(const el of parent.querySelectorAll('[data-icon]'))el.innerHTML=data.icons[el.dataset.icon]||'';}
  icons();$('version').textContent='v'+data.version;
  const colorNames={bw:'黑白',bwr:'黑白红',bwry:'黑白黄红',gray4:'四级灰度',e6:'六色'};
  const presetNames={balanced:'均衡',dynamic:'动态',vivid:'鲜艳',soft:'柔和',grayscale:'灰度',restore:'还原',posterScan:'海报 / 扫描'};
  const algorithmNames={auto:'自适应混合',none:'仅色彩量化',bayer:'Bayer 有序抖动',blueNoise:'蓝噪声',simple2D:'Simple 2D',legacyOstromoukhov:'Ostromoukhov'};
  const rgbName=rgb=>({ '0,0,0':'黑色','255,255,255':'白色','220,48,38':'红色','235,194,25':'黄色','19,116,99':'绿色','44,97,165':'蓝色','85,85,85':'深灰','170,170,170':'浅灰'})[rgb.join(',')];
  function option(select,value,label){const o=document.createElement('option');o.value=value;select.append(o);if(typeof label==='function')I.bind(o,'textContent',label);else o.textContent=label;}
  for(const item of data.algorithms)option($('algorithm'),item.name,()=>t(algorithmNames[item.name]||item.title));
  for(const preset of data.presets)option($('preset'),preset,()=>t(presetNames[preset]));
  option($('controller'),'all',()=>t('全部主控'));for(const name of [...new Set(data.profiles.map(p=>p.controller))].sort())option($('controller'),name,name);
  let preferences={};try{preferences=JSON.parse(localStorage.getItem('ink-nfc-web-settings')||'{}');}catch(_){}
  const persisted=['fit','preview-orientation','scale','contrast','brightness','algorithm','strength','preset','heavy-ink','board','transport','reader','baud','packet-delay','pre-refresh','first-de','de-hz','charge'];
  for(const id of persisted)if(preferences[id]!==undefined){const el=$(id);if(el.type==='checkbox')el.checked=!!preferences[id];else if(el.type==='range'||el.type==='number')el.value=preferences[id];else if([...el.options].some(o=>o.value===preferences[id]))el.value=preferences[id];}
  const legacyDE=preferences['de-timeout'];
  $('de-timeout').value=preferences['de-timeout-override']??(legacyDE==='5'?'':legacyDE??'');
  $('de-timeout').addEventListener('change',savePreferences);
  function savePreferences(){try{const p={screen:state.profile?.id,'de-timeout-override':$('de-timeout').value};for(const id of persisted)p[id]=$(id).type==='checkbox'?$(id).checked:$(id).value;localStorage.setItem('ink-nfc-web-settings',JSON.stringify(p));}catch(_) {}}
  function log(level,stage,text){const row={time:new Date().toISOString(),level,stage:t(stage),text};state.logs.push(row);if(state.logs.length>2500)state.logs.shift();$('log-count').textContent=state.logs.length;
    if($('log-dialog').open)renderLogs();}
  function renderLogs(){const pre=$('log-output'),atBottom=pre.scrollHeight-pre.scrollTop-pre.clientHeight<50;pre.replaceChildren();for(const row of state.logs){const line=document.createElement('div');line.className='log-'+row.level;line.textContent=`[${new Date(row.time).toLocaleTimeString(I.language==='en'?'en-GB':'zh-CN',{hour12:false})}] [${row.level}] [${row.stage}] ${row.text}`;pre.append(line);}if(atBottom)pre.scrollTop=pre.scrollHeight;}
  function showLogs(){renderLogs();if(!$('log-dialog').open)$('log-dialog').showModal();$('log-output').scrollTop=$('log-output').scrollHeight;}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $('logs').onclick=$('operation-logs').onclick=showLogs;$('close-log').onclick=()=>$('log-dialog').close();
  $('clear-log').onclick=()=>{state.logs=[];$('log-count').textContent='0';renderLogs();};
  $('download-log').onclick=()=>download(new Blob([JSON.stringify({version:data.version,screen:state.profile?.name,events:state.logs},null,2)],{type:'application/json'}),'ink-nfc-log-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
  function notice(message,error=false){live('operation-summary',typeof message==='function'?message:()=>message);const text=$('operation-summary').textContent;$('operation-dot').className='status-dot'+(error?' error':'');if(error)log('ERROR','界面',text);}
  function lock(){const busy=state.busy||state.gate||state.loading,auto=$('screen-mode').value==='auto';document.querySelectorAll('[data-lock]').forEach(el=>el.disabled=busy);document.querySelectorAll('[data-hardware]').forEach(el=>el.disabled=busy||state.strokeActive||!state.pn||!state.selectionReady||(el.id==='send'&&(!state.prepared||state.prepared.revision!==state.revision)));
    $('connect').disabled=busy||!!state.pn||!serialAvailable;$('disconnect').disabled=busy||!state.io;$('probe').disabled=busy||!state.pn;
    $('overwrite-driver').disabled=busy||!!state.profile?.stored_only;$('passes').disabled=busy||!$('overwrite-driver').checked;$('baud').disabled=busy||!!state.io;$('undo').disabled=busy||!state.undo.length;$('redo').disabled=busy||!state.redo.length;$('controller').disabled=busy||auto;$('screen').disabled=busy||(auto&&state.candidates.length<2);}
  function setConnection(on){$('connection-dot').className='status-dot'+(on?' on':'');const firmware=state.pn?.firmware;live('connection-text',()=>on?t('读写器已连接')+' · '+firmware:t('未连接读写器'));I.bind($('connect').querySelector('span:last-child'),'textContent',()=>t(on?'已连接':'连接读写器'));lock();}
  const screenLabel=p=>t(({'huawei_a0_jd79665':'A0 · 552 行','huawei_a1_jd79665':'A1 · 552 行','huawei_a11_jd79665':'A1.1 · 自定义 600 行'})[p.id]||p.name);
  function selectionPrompt(){return $('screen-mode').value==='auto'&&state.fields&&!state.selectionReady?t(state.candidates.length?'先选择屏幕型号，再传图刷新。':'请选择「手动选择屏幕」。'):'';}
  function needsVariantChoice(){return state.candidates.length>1&&state.candidates.some(p=>p.id.startsWith('huawei_'));}
  function updateSelectionPrompt(){
    const needed=!!selectionPrompt(),auto=$('screen-mode').value==='auto',note=$('detection-note');
    note.classList.toggle('selection-needed',needed);$('screen').setAttribute('aria-invalid',String(needed&&state.candidates.length>0));
    if(!auto||state.candidates.length<2)return;
    if(needsVariantChoice()){
      live('detection-note',()=>t(needed?(state.candidates.some(p=>p.id==='huawei_a11_factory')?'D1 读到 552 行，但无法区分 A0、A0.1、A1 和 A1.1。请在下方「屏幕型号」选择实物，再传图刷新。':'D1 对应多个格式。请在下方「屏幕型号」选择实物，再传图刷新。'):'已选择图像格式，可传图刷新。'));
    }else{
      live('detection-note',()=>t('D1 匹配多个格式，当前使用 {0}。如型号或颜色不符，可在下方切换。',screenLabel(state.profile)));
    }
  }
  function filterScreens(preferred){const auto=$('screen-mode').value==='auto',old=preferred||state.profile?.id,list=auto&&state.fields?state.candidates:screenChoices.filter(p=>$('controller').value==='all'||p.controller===$('controller').value);$('screen').replaceChildren();
    if(auto&&state.fields&&list.length!==1&&!preferred){option($('screen'),'',()=>t('请选择实际屏幕型号'));for(const p of list)option($('screen'),p.id,()=>screenLabel(p));$('screen').value='';if(list.length&&list.every(p=>p.color_name===list[0].color_name&&p.width===list[0].width&&p.height===list[0].height))setProfile(list[0],false);state.selectionReady=false;updateSelectionPrompt();lock();return;}
    for(const p of list)option($('screen'),p.id,()=>screenLabel(p));$('screen').value=list.some(p=>p.id===old)?old:list[0]?.id||'';if($('screen').value)setProfile();}
  function setProfile(preview=null,confirmed=true){const selected=preview?.id?preview:screenChoices.find(p=>p.id===$('screen').value);if(!selected){state.selectionReady=false;updateSelectionPrompt();lock();return;}state.profile=selected;state.selectionReady=confirmed&&($('screen-mode').value==='manual'||!!state.fields);const p=state.profile;if(p.stored_only)$('overwrite-driver').checked=false;state.paint=0;$('screen-resolution').textContent=`${p.width} × ${p.height}`;live('screen-color',()=>t(colorNames[p.color_name]));$('screen-count').textContent=screenChoices.length;
    $('e6').checked=false;$('e6-field').hidden=!p.requires_e6_wiring_confirmation;
    $('qualification').hidden=!p.experimental&&!p.stored_only;live('qualification',()=>t(p.id==='huawei_a11_jd79665'?'仅匹配自定义 600 行布局；原厂 552 行请选择「A1.1 · 原厂 552 行」。':p.id==='huawei_a0x'?'仅用于普通 A0 刷图后左右半屏对调的屏；不写驱动。':p.id==='huawei_a11_factory'?'使用与 A1 相同的 552 行图像格式，不写驱动。':p.experimental?'实验性配方；请确认实际刷新和色彩。':''));
    $('palette').replaceChildren();$('paint-palette').replaceChildren();C.COLORS[p.color_name].forEach((rgb,index)=>{
      for(const id of ['palette','paint-palette']){const button=document.createElement('button');button.className='swatch'+(index===state.paint&&id==='paint-palette'?' active':'');button.style.background=`rgb(${rgb})`;I.bind(button,'@title',()=>t(rgbName(rgb)));I.bind(button,'@aria-label',()=>t(rgbName(rgb)));if(id==='palette')button.disabled=true;else{button.dataset.lock='';button.onclick=()=>{state.paint=index;document.querySelectorAll('#paint-palette button').forEach((b,i)=>b.classList.toggle('active',i===index));};}$(id).append(button);}
    });
    updateSelectionPrompt();updateDriverNotice();$('de-timeout').placeholder=String(defaultDETimeout());if(state.kind==='test')makeTest();else if(state.kind==='sample')loadMatchedSample();else schedule();savePreferences();}
  function updateDriverNotice(){const overwrite=$('overwrite-driver').checked,matched=state.fields&&state.profile&&C.storedMatches(state.profile,state.fields),el=$('driver-notice');live('driver-notice',()=>t(overwrite?'将覆盖原厂 DA / DB 配置；当前工具无法还原。':state.fields&&!matched?'所选格式与 D1 不匹配；禁止传图。更换屏幕须显式允许覆盖。':'保留板内驱动，不写入 DA / DB。'));el.classList.toggle('warning',overwrite||!!state.fields&&!matched);lock();}
  function detectScreen(){
    state.candidates=C.matchScreens(screenChoices,state.fields);
    const candidates=state.candidates,n=candidates.length,auto=$('screen-mode').value==='auto';
    live('detection-note',()=>t(!auto?'手动选择；传图前仍会核对 D1。':n===1?'D1 已匹配图像格式；请确认实体屏幕。':'D1 未匹配到图像格式，请手动选择。'));
    if(auto){
      $('controller').value='all';
      const preferred=needsVariantChoice()?null:(candidates.find(p=>p.id===state.profile?.id)||candidates.find(p=>!p.controller.includes('XXX'))||candidates[0]);
      filterScreens(preferred?.id);
    }
    updateSelectionPrompt();updateDriverNotice();
  }
  $('screen-mode').onchange=()=>{if($('screen-mode').value==='manual'){filterScreens();live('detection-note',()=>t('手动选择；传图前仍会核对 D1。'));}else if(state.fields)detectScreen();else{state.selectionReady=false;live('detection-note',()=>t('等待读取驱动板。'));lock();}};
  $('controller').onchange=()=>filterScreens();$('screen').onchange=setProfile;$('overwrite-driver').onchange=updateDriverNotice;
  for(const id of persisted)$(id).addEventListener('change',savePreferences);
  function newCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function resetAdjustments(){state.panX=state.panY=0;state.rotation='auto';$('mirror-x').setAttribute('aria-pressed','false');$('mirror-y').setAttribute('aria-pressed','false');$('scale').value='1';$('brightness').value='0';$('contrast').value='1';$('strength').value='1';$('preset').value='balanced';$('algorithm').value='auto';$('heavy-ink').checked=false;labels();}
  function labels(){for(const id of ['scale','brightness','contrast','strength','brush']){const v=Number($(id).value);$(id+'-value').textContent=id==='scale'?Math.round(v*100)+'%':id==='brush'?v+' px':id==='brightness'?String(v):v.toFixed(2);}}
  function sourceChanged(source,name,kind='image',native=false){state.loadId++;state.loading=false;state.source=source;state.sourceName=name;state.kind=kind;state.sample=null;state.ink=null;state.strokeActive=false;state.native=native;state.undo=[];state.redo=[];setMode('move');resetAdjustments();schedule();}
  async function loadImage(source,name,sample=null){const id=++state.loadId;state.loading=true;state.revision++;state.prepared=null;lock();try{const image=new Image();image.src=source;await image.decode();if(id!==state.loadId)return;if(image.naturalWidth*image.naturalHeight>24000000)throw Error(t('图片超过 2400 万像素，请先缩小'));sourceChanged(image,name,sample?'sample':'image',!!sample?.native&&sample.color===state.profile.color_name);state.sample=sample;}finally{if(id===state.loadId){state.loading=false;if(state.source)schedule();}lock();}}
  async function openFile(file){if(!file)return;if(state.busy||state.gate)return;if(!file.type.startsWith('image/')||file.size>30*1024*1024){notice(()=>t('请选择小于 30 MB 的图片'),true);return;}const url=URL.createObjectURL(file);try{await loadImage(url,file.name);}catch(e){notice(t('图片无法打开：{0}',e.message),true);}finally{URL.revokeObjectURL(url);}}
  $('open-image').onclick=()=>$('file').click();$('file').onchange=()=>{openFile($('file').files[0]);$('file').value='';};
  $('dropzone').addEventListener('dragover',e=>{e.preventDefault();if(!state.busy)$('dropzone').classList.add('drag-over');});$('dropzone').addEventListener('dragleave',()=>$('dropzone').classList.remove('drag-over'));$('dropzone').addEventListener('drop',e=>{e.preventDefault();$('dropzone').classList.remove('drag-over');openFile(e.dataTransfer.files[0]);});
  document.addEventListener('paste',e=>{const file=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'))?.getAsFile();if(file&&!document.querySelector('dialog[open]'))openFile(file);});
  function makeTest(){const p=state.profile,w=Math.max(p.visible[2],p.visible[3]),h=Math.min(p.visible[2],p.visible[3]),c=newCanvas(w,h),g=c.getContext('2d'),colors=C.COLORS[p.color_name],head=Math.min(28,Math.floor(h/6)),bottom=Math.floor(h*2/3);g.fillStyle='white';g.fillRect(0,0,w,h);colors.forEach((rgb,i)=>{g.fillStyle=`rgb(${rgb})`;g.fillRect(Math.floor(i*w/colors.length),head,Math.floor((i+1)*w/colors.length)-Math.floor(i*w/colors.length),bottom-head);});const cell=Math.max(1,Math.min(Math.floor(w/16),Math.floor((h-bottom)/4)));for(let y=bottom;y<h;y+=cell)for(let x=0;x<w;x+=cell){g.fillStyle=`rgb(${colors[(Math.floor(x/cell)+Math.floor((y-bottom)/cell))%colors.length]})`;g.fillRect(x,y,cell,cell);}g.fillStyle='black';g.font=`bold ${Math.max(8,Math.min(14,head-5))}px monospace`;g.fillText(`INK NFC  ${w}x${h}`,12,Math.min(head-3,17));g.fillRect(0,0,5,5);sourceChanged(c,()=>t('原生色测试图'),'test',true);}
  $('test-image').onclick=makeTest;
  function matchedSample(){const p=state.profile,w=Math.max(p.visible[2],p.visible[3]),h=Math.min(p.visible[2],p.visible[3]),color=['bwr','bwry','e6'].includes(p.color_name)?p.color_name:'bwr';return data.examples.filter(e=>e.color===color).sort((a,b)=>score(a)-score(b))[0];function score(e){return Math.abs(Math.log(w*h/(e.width*e.height)))+2*Math.abs(Math.log((w/h)/(e.width/e.height)));}}
  function loadMatchedSample(){const e=matchedSample();if(state.sample?.id===e.id){schedule();return;}loadImage(e.image,e.name,e).catch(error=>notice(error.message,true));}
  function renderExamples(){const color=$('example-color').value;$('example-grid').replaceChildren();for(const example of data.examples.filter(e=>e.color===color)){const button=document.createElement('button');button.className='example-item';button.dataset.sample=example.id;const img=new Image();img.src=example.image;I.bind(img,'@alt',()=>t(example.name));const title=document.createElement('strong'),description=document.createElement('span');I.bind(title,'textContent',()=>t(example.name));I.bind(description,'textContent',()=>t(colorNames[example.color])+' · '+example.width+'×'+example.height);button.append(img,title,description);button.onclick=async()=>{$('examples-dialog').close();try{await loadImage(example.image,example.name,example);}catch(e){notice(e.message,true);}};$('example-grid').append(button);}}
  $('examples').onclick=()=>{$('example-color').value=matchedSample().color;renderExamples();$('examples-dialog').showModal();};$('example-color').onchange=renderExamples;$('close-examples').onclick=()=>$('examples-dialog').close();
  function composed(){const p=state.profile,[vx,vy,w,h]=p.visible,c=newCanvas(p.width,p.height),g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);if(!state.source)return {canvas:c,coverage:new Uint8Array(w*h)};
    const v=newCanvas(w,h),vctx=v.getContext('2d');const source=state.source,sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height;
    const angle=state.rotation==='auto'?((sw>sh)!==(w>h)?90:0):Number(state.rotation),quarter=angle%180!==0,rw=quarter?sh:sw,rh=quarter?sw:sh,scale=Number($('scale').value),fit=$('fit').value;
    let sx,sy;if(fit==='stretch'){sx=(quarter?h:w)/sw*scale;sy=(quarter?w:h)/sh*scale;}else{const factor=(fit==='contain'?Math.min(w/rw,h/rh):Math.max(w/rw,h/rh))*scale;sx=sy=factor;}
    vctx.translate(w/2+state.panX,h/2+state.panY);vctx.rotate(angle*Math.PI/180);vctx.scale(sx,sy);vctx.drawImage(source,-sw/2,-sh/2);vctx.setTransform(1,0,0,1,0,0);
    const pixels=vctx.getImageData(0,0,w,h),coverage=new Uint8Array(w*h),brightness=Number($('brightness').value);for(let i=0;i<coverage.length;i++){coverage[i]=pixels.data[i*4+3];if(coverage[i]&&brightness)for(let k=0;k<3;k++)pixels.data[i*4+k]+=brightness;}vctx.putImageData(pixels,0,0);
    g.drawImage(v,vx,vy);
    if(state.ink){const layer=newCanvas(p.width,p.height),l=layer.getContext('2d'),mx=$('mirror-x').getAttribute('aria-pressed')==='true',my=$('mirror-y').getAttribute('aria-pressed')==='true';l.translate(mx?p.width:0,my?p.height:0);l.scale(mx?-1:1,my?-1:1);l.drawImage(state.ink,0,0,p.width,p.height);g.drawImage(layer,0,0);const alpha=l.getImageData(vx,vy,w,h).data;for(let i=0;i<coverage.length;i++)coverage[i]=Math.max(coverage[i],alpha[i*4+3]);}
    return {canvas:c,coverage};}
  function toBase64(bytes){let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out);}
  function fromBase64(value){const s=atob(value),bytes=new Uint8ClampedArray(s.length);for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);return bytes;}
  let worker,workerId=0;const waiting=new Map();
  function processImage(config){if(!worker){const url=URL.createObjectURL(new Blob([data.processor],{type:'text/javascript'}));worker=new Worker(url);URL.revokeObjectURL(url);worker.onmessage=({data:message})=>{const p=waiting.get(message.id);if(!p)return;waiting.delete(message.id);message.error?p.reject(Error(message.error)):p.resolve(message.result);};worker.onerror=e=>{for(const p of waiting.values())p.reject(Error(e.message||t('图像处理器启动失败')));waiting.clear();worker.terminate();worker=null;};}
    return new Promise((resolve,reject)=>{const id=++workerId;waiting.set(id,{resolve,reject});worker.postMessage({id,config});});}
  function indexed(image,p){const palette=C.COLORS[p.color_name],out=new Uint8Array(p.width*p.height);for(let i=0;i<out.length;i++){let best=Infinity,idx=0;for(let n=0;n<palette.length;n++){let d=0;for(let k=0;k<3;k++)d+=(image.data[i*4+k]-palette[n][k])**2;if(d<best){best=d;idx=n;}}out[i]=idx;for(let k=0;k<3;k++)image.data[i*4+k]=palette[idx][k];image.data[i*4+3]=255;}return out;}
  let renderTimer;
  function schedule(){state.revision++;state.prepared=null;clearTimeout(renderTimer);renderTimer=setTimeout(render,100);$('render-state').hidden=false;lock();}
  async function render(){if(state.rendering){state.queued=true;return;}if(state.loading||state.strokeActive||!state.source||!state.profile)return;state.rendering=true;const revision=state.revision,p=state.profile;labels();
    try{const result=composed(),c=result.canvas,g=c.getContext('2d'),[x,y,w,h]=p.visible;
      if(!state.native){const image=g.getImageData(x,y,w,h),processed=await processImage({width:w,height:h,data:toBase64(image.data),coverage:toBase64(result.coverage),color:{bw:1,bwr:2,bwry:3,gray4:4,e6:10}[p.color_name],algorithm:$('algorithm').value,preset:$('preset').value,contrast:Number($('contrast').value),strength:Number($('strength').value),heavyInk:$('heavy-ink').checked});g.putImageData(new ImageData(fromBase64(processed.data),w,h),x,y);}
      if($('mirror-x').getAttribute('aria-pressed')==='true'||$('mirror-y').getAttribute('aria-pressed')==='true'){const mirror=newCanvas(c.width,c.height),m=mirror.getContext('2d'),mx=$('mirror-x').getAttribute('aria-pressed')==='true',my=$('mirror-y').getAttribute('aria-pressed')==='true';m.translate(mx?c.width:0,my?c.height:0);m.scale(mx?-1:1,my?-1:1);m.drawImage(c,0,0);g.clearRect(0,0,c.width,c.height);g.drawImage(mirror,0,0);}
      const image=g.getImageData(0,0,c.width,c.height),indices=indexed(image,p),planes=C.pack(indices,p);
      if(revision!==state.revision)return;canvas.width=p.width;canvas.height=p.height;ctx.putImageData(image,0,0);presentPreview();state.prepared={revision,profile:p.id,planes};const {sourceName,sample}=state;live('image-title',typeof sourceName==='function'?sourceName:()=>sample?t(sourceName):sourceName);live('image-meta',()=>`${p.width} × ${p.height} · ${t(colorNames[p.color_name])} · ${(planes.reduce((n,v)=>n+v.length,0)/1024).toFixed(1)} KiB`);$('render-state').hidden=true;notice(()=>selectionPrompt()||t('预览就绪'));
    }catch(e){if(revision===state.revision){$('render-state').hidden=true;notice(t('图像处理失败：{0}',e.message),true);}}
    finally{state.rendering=false;lock();if(state.queued||revision!==state.revision){state.queued=false;renderTimer=setTimeout(render,0);}}
  }
  for(const id of ['scale','brightness','contrast','strength','fit','preset','heavy-ink'])$(id).addEventListener('input',()=>{if(['brightness','contrast','strength','preset','heavy-ink'].includes(id))state.native=false;labels();schedule();});
  $('algorithm').onchange=()=>{const a=data.algorithms.find(v=>v.name===$('algorithm').value);$('strength').max=a.direct_strength?'5':'1';if(Number($('strength').value)>Number($('strength').max))$('strength').value=$('strength').max;state.native=false;schedule();};
  $('brush').oninput=labels;
  $('rotate').onclick=()=>{const p=state.profile,sw=state.source.naturalWidth||state.source.width,sh=state.source.naturalHeight||state.source.height;const angle=state.rotation==='auto'?((sw>sh)!==(p.visible[2]>p.visible[3])?90:0):Number(state.rotation);state.rotation=(angle+90)%360;schedule();};
  for(const id of ['mirror-x','mirror-y'])$(id).onclick=()=>{$(id).setAttribute('aria-pressed',String($(id).getAttribute('aria-pressed')!=='true'));schedule();};
  $('reset').onclick=()=>{resetAdjustments();state.native=state.kind==='test'||state.kind==='solid';schedule();};$('fit-image').onclick=()=>{state.panX=state.panY=0;$('scale').value='1';schedule();};
  function setMode(mode){state.mode=mode;for(const name of ['move','draw','erase'])$(name+'-mode').setAttribute('aria-pressed',String(name===mode));preview.classList.toggle('drawing',mode!=='move');}
  function snapshot(){const g=state.ink.getContext('2d');state.undo.push(g.getImageData(0,0,state.ink.width,state.ink.height));if(state.undo.length>10)state.undo.shift();state.redo=[];lock();}
  function beginDrawing(){if(!state.source||state.loading)return false;const p=state.profile;if(!state.ink||state.ink.width!==p.width||state.ink.height!==p.height){const layer=newCanvas(p.width,p.height);if(state.ink)layer.getContext('2d').drawImage(state.ink,0,0,p.width,p.height);state.ink=layer;state.undo=[];state.redo=[];}return true;}
  $('move-mode').onclick=()=>setMode('move');$('draw-mode').onclick=()=>{if(beginDrawing()){setMode('draw');schedule();}};$('erase-mode').onclick=()=>{if(beginDrawing()){setMode('erase');schedule();}};
  function drawDraft(){const c=composed().canvas,mx=$('mirror-x').getAttribute('aria-pressed')==='true',my=$('mirror-y').getAttribute('aria-pressed')==='true';if(canvas.width!==c.width||canvas.height!==c.height){canvas.width=c.width;canvas.height=c.height;}ctx.save();ctx.translate(mx?c.width:0,my?c.height:0);ctx.scale(mx?-1:1,my?-1:1);ctx.drawImage(c,0,0);ctx.restore();presentPreview();}
  function historyUndo(from,to){if(!from.length||!state.ink)return;const g=state.ink.getContext('2d');to.push(g.getImageData(0,0,state.ink.width,state.ink.height));g.putImageData(from.pop(),0,0);drawDraft();schedule();}
  $('undo').onclick=()=>historyUndo(state.undo,state.redo);$('redo').onclick=()=>historyUndo(state.redo,state.undo);
  $('solid').onclick=()=>{const c=newCanvas(state.profile.width,state.profile.height),g=c.getContext('2d'),rgb=C.COLORS[state.profile.color_name][state.paint];g.fillStyle=`rgb(${rgb})`;g.fillRect(0,0,c.width,c.height);sourceChanged(c,()=>t('{0}填充',t(rgbName(rgb))),'solid',true);};
  let pointer;
  function point(e){const r=preview.getBoundingClientRect(),sx=(e.clientX-r.left)*preview.width/r.width,sy=(e.clientY-r.top)*preview.height/r.height;return previewTurn?{x:canvas.width-sy,y:sx}:{x:sx,y:sy};}
  preview.onpointerdown=e=>{if(state.busy||state.gate||state.loading||!state.source||canvas.width!==state.profile.width||canvas.height!==state.profile.height)return;if(state.mode!=='move'&&!beginDrawing())return;e.preventDefault();preview.setPointerCapture(e.pointerId);if(state.mode!=='move'){state.strokeActive=true;snapshot();}const p=point(e);pointer={...p,panX:state.panX,panY:state.panY};if(state.mode!=='move')paint(p,p);};
  function paint(a,b){const rgb=state.mode==='erase'?[255,255,255]:C.COLORS[state.profile.color_name][state.paint];for(const g of [state.ink.getContext('2d'),ctx,display]){g.strokeStyle=`rgb(${rgb})`;g.lineWidth=Number($('brush').value);g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x+.001,b.y+.001);g.stroke();}state.kind='drawing';state.native=false;state.revision++;state.prepared=null;clearTimeout(renderTimer);$('send').disabled=true;}
  preview.onpointermove=e=>{if(!pointer)return;const p=point(e);if(state.mode==='move'){state.panX=pointer.panX+p.x-pointer.x;state.panY=pointer.panY+p.y-pointer.y;schedule();}else{paint(pointer,p);pointer={...pointer,...p};}};
  preview.onpointerup=preview.onpointercancel=()=>{const painted=state.strokeActive;pointer=null;state.strokeActive=false;if(painted)schedule();};preview.addEventListener('wheel',e=>{if(state.busy||state.mode!=='move')return;e.preventDefault();$('scale').value=String(Math.max(.25,Math.min(4,Number($('scale').value)*(e.deltaY<0?1.08:.925))));schedule();},{passive:false});
  $('download').onclick=()=>canvas.toBlob(blob=>blob&&download(blob,'ink-nfc-'+state.profile.name+'.png'));
  function number(id,min,max){const v=Number($(id).value);if(!Number.isFinite(v)||v<min||v>max)throw Error(t('{0}超出允许范围',$(id).parentElement.textContent.trim()));return v;}
  function defaultDETimeout(){return state.profile?.id==='osptek_ht0154a10_e6_strict'?40:5;}
  function settings(){return {keep:!$('overwrite-driver').checked,board:$('board').value,reader:$('reader').value,transport:$('transport').value,passes:$('passes').value,charge:number('charge',0,30000),packetDelay:number('packet-delay',0,5000),preRefresh:number('pre-refresh',0,30000),firstDE:number('first-de',0,30000),deHz:number('de-hz',.1,20),deTimeout:($('de-timeout').value===''?defaultDETimeout():number('de-timeout',2,60))*1000,e6:$('e6').checked,twoPass:data.twoPass,codec:window.Lzo};}
  function board(info){state.fields=info.fields;$('board-uid').textContent=info.uid;$('board-appid').textContent=info.appid;$('board-geometry').textContent=info.geometry;$('board-wake').textContent=info.wake+' · 7-bit';}
  function progress(value){live('operation-title',()=>t(value.phase==='upload'?'正在传图':'正在刷新'));live('operation-detail',()=>t(value.phase==='upload'?'图片传输中':'刷新进行中，请保持线圈位置不动'));$('progress-label').textContent=value.label;if(value.value===null)$('progress').removeAttribute('value');else $('progress').value=value.value;}
  function operationLog(level,stage,text){log(level,stage,text);if(state.busy){live('operation-title',()=>t(stage==='寻卡'?'等待驱动板':stage==='传图'?'正在传图':stage==='刷新'?'正在刷新':stage==='结果'?'刷新周期结束':stage));$('operation-detail').textContent=text;}}
  async function rfOff(){if(!state.pn)return;state.pn.signal=null;try{await state.pn.setRF(false);}catch(e){log('WARN','射频',t('未能确认关场：{0}；请断开读写器 USB。',e.message));}}
  $('connect').onclick=async()=>{if(state.busy||state.gate||state.io)return;state.gate=true;lock();let port;try{port=await navigator.serial.requestPort();}catch(e){if(e.name!=='NotFoundError')notice(t('无法选择串口：{0}',e.message),true);state.gate=false;lock();return;}
    state.busy=true;lock();let io;
    try{io=new C.SerialIO(port);await io.open(Number($('baud').value));const pn=new C.Pn532(io);await pn.init();state.io=io;state.pn=pn;log('SUCCESS','连接',t('PN532 兼容读写器已连接，固件 {0}；射频已关闭。',pn.firmware));notice(()=>t('读写器已连接'));setConnection(true);}
    catch(e){await io?.close();notice(t('连接失败：{0}',e.message),true);state.io=state.pn=null;}
    finally{state.busy=false;state.gate=false;setConnection(!!state.pn);}if(state.pn)await operate('probe');
  };
  $('disconnect').onclick=async()=>{if(state.busy||state.gate)return;state.busy=true;lock();try{await rfOff();await state.io?.close();}finally{state.io=state.pn=null;state.busy=false;setConnection(false);notice(()=>t('已断开读写器'));}};
  navigator.serial?.addEventListener('disconnect',e=>{if(state.io&&e.target===state.io.port){state.io.error=Error(t('读写器 USB 已断开'));state.io.notify();state.abort?.abort();if(!state.busy){const io=state.io;state.io=state.pn=null;io.close();setConnection(false);}notice(()=>t('读写器已断开，当前操作不自动重试'),true);}});
  function confirmWrite(p,options){$('confirm-screen').textContent=p.name;$('confirm-risk').checked=false;$('confirm-write').disabled=true;$('split-warning').hidden=!['auto','two','first','second'].includes(options.passes)||!data.twoPass[p.id];$('confirm-dialog').showModal();return new Promise(resolve=>{
    const finish=value=>{$('confirm-dialog').close();$('confirm-dialog').onclose=null;$('confirm-dialog').oncancel=null;resolve(value);};
    $('confirm-risk').onchange=()=>$('confirm-write').disabled=!$('confirm-risk').checked;$('confirm-write').onclick=()=>finish($('confirm-risk').checked);$('confirm-cancel').onclick=$('confirm-close').onclick=()=>finish(false);$('confirm-dialog').oncancel=e=>{e.preventDefault();finish(false);};
  });}
  async function operate(action){if(state.busy||state.gate||!state.pn)return;state.gate=true;lock();let options,p;
    try{options=settings();p=state.profile;if(action!=='probe'&&!state.selectionReady)throw Error(t('请先读取 D1 并确认屏幕，或切换到手动选择'));if(action!=='probe'&&p.requires_e6_wiring_confirmation&&!options.e6)throw Error(t('请先核对并确认六色屏第 16 脚接线'));
      if(action==='send'&&(!state.prepared||state.prepared.revision!==state.revision))throw Error(t('图片仍在处理中，请稍后'));
      if(action!=='probe'&&action!=='refresh'&&!options.keep&&!(await confirmWrite(p,options)))return;
      state.busy=true;state.abort=new AbortController();state.pn.signal=state.abort.signal;
      $('operation-message').hidden=true;$('operation-dialog').classList.add('running');live('operation-title',()=>t('等待驱动板'));live('operation-detail',()=>t('请将驱动板线圈贴稳在读写器感应区'));$('progress-label').textContent='';$('progress').value=0;live('cancel-operation',()=>t('取消'));$('operation-dialog').showModal();lock();
      const fmsc=new C.Fmsc(state.pn,{log:operationLog,progress,info:board});fmsc.statuses=data.statuses;
      try{if(action==='probe'){await fmsc.connect(options);detectScreen();const access=await fmsc.apdu(t('D8（不验证 PIN）'),C.D8,{required:false});operationLog('SUCCESS','只读检查',t('身份检查完成，D8={0}；未认证、未写配置、未传图。',access.sw.toString(16).toUpperCase()));}
        else{let planes=state.prepared?.planes.map(v=>v.slice());if(action==='clear'){const palette=C.COLORS[p.color_name],white=palette.findIndex(c=>c.every(v=>v===255));planes=C.pack(new Uint8Array(p.width*p.height).fill(white),p);}await sleepFrame();await fmsc.run(action,p,planes,options);}
        live('operation-message',()=>t(action==='probe'?'只读检查结束。':'驱动板已结束忙状态；请检查实际画面和颜色。'));$('operation-message').className='notice success';$('operation-message').hidden=false;$('progress').value=1;notice(()=>action==='probe'?(selectionPrompt()||t('D1 已读取，请确认屏幕并选择图片')):t('刷新周期结束，请确认实际画面'));$('operation-dot').className='status-dot on';if(action==='probe')$('operation-dialog').close();
      }catch(e){const stopped=e.name==='AbortError';const text=stopped?t('已取消；已执行的写入无法自动撤销。'):e.message;log(stopped?'WARN':'ERROR',fmsc.stage,text);live('operation-title',()=>t(stopped?'已取消':'操作未完成'));live('operation-detail',()=>t(stopped?'已停止当前流程':'未自动重试认证、写入或刷新'));$('operation-message').textContent=text;$('operation-message').className=stopped?'notice':'notice error';$('operation-message').hidden=false;notice(()=>t(stopped?'已取消':'操作未完成，日志已保留'),!stopped);}
      finally{await rfOff();state.pn.signal=null;state.busy=false;state.abort=null;$('operation-dialog').classList.remove('running');live('cancel-operation',()=>t('关闭'));if(state.io?.error){await state.io.close();state.io=state.pn=null;setConnection(false);}}
    }catch(e){notice(e.message,true);}finally{state.gate=false;lock();}}
  function sleepFrame(){return new Promise(resolve=>requestAnimationFrame(()=>resolve()));}
  function cancelOperation(){if(state.busy){state.abort?.abort();log('WARN','取消',t('已请求停止，正在尝试关闭射频场。'));}if($('operation-dialog').open)$('operation-dialog').close();}
  $('cancel-operation').onclick=$('operation-close').onclick=cancelOperation;$('operation-dialog').oncancel=e=>{e.preventDefault();cancelOperation();};
  $('send').onclick=()=>operate('send');$('clear').onclick=()=>operate('clear');$('refresh').onclick=()=>operate('refresh');$('probe').onclick=()=>operate('probe');
  window.addEventListener('beforeunload',e=>{if(state.busy){e.preventDefault();e.returnValue='';}});
  if(!serialAvailable){$('browser-notice').hidden=false;live('browser-notice',()=>t(mobile?'手机版不支持连接读写器或使用手机 NFC 刷屏。请在电脑 Chrome / Edge 中打开，并通过 USB 连接 PN532 / PCR532；此处仅可编辑图片。':'当前环境无法访问 Web Serial。请使用桌面 Chrome / Edge，通过本地 HTML 文件、localhost 或 HTTPS 打开，并通过 USB 连接 PN532 / PCR532。图片编辑仍可使用。'));}
  log('INFO','就绪',t('离线工作台 v{0}；图片和日志仅在本地处理。',data.version));
  filterScreens(preferences.screen||'panel_generic_33');labels();loadMatchedSample();lock();
  // Exposed state contains no serial permissions; tests exercise the same public operation buttons.
  window.InkNfcApp={state,data,render,schedule,composed};
})();
