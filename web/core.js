/* SPDX-License-Identifier: GPL-3.0-or-later */
(function (root) {
  'use strict';
  const locale=typeof module==='object'&&module.exports?require('./i18n.js'):window.InkNfcLocale;
  const {t}=locale;
  const B = (...v) => Uint8Array.from(v), hex = v => Array.from(v || [], x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  const unhex = s => { if (!/^(?:[0-9a-f]{2})+$/i.test(s)) throw Error('Invalid hex'); return Uint8Array.from(s.match(/../g), x => parseInt(x, 16)); };
  const concat = (...items) => { const out = new Uint8Array(items.reduce((n, v) => n + v.length, 0)); let at = 0; for (const v of items) { out.set(v, at); at += v.length; } return out; };
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
  const ACK = unhex('0000FF00FF00'), D1 = unhex('00D1000000'), D8 = unhex('F0D8000005000000000E'), DE = unhex('F0DE000001');
  const cancelled = signal => { if (signal?.aborted) throw new DOMException(t('已取消'), 'AbortError'); };
  function sleep(ms, signal) {
    cancelled(signal);
    return new Promise((resolve, reject) => {
      const abort = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); reject(new DOMException(t('已取消'), 'AbortError')); };
      const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, Math.max(0, ms));
      signal?.addEventListener('abort', abort, {once: true});
    });
  }
  const RF_NAMES = {1:'RF_TIMEOUT',2:'RF_CRC_ERROR',3:'RF_PARITY_ERROR',4:'RF_BIT_COUNT_ERROR',5:'RF_FRAMING_ERROR',6:'RF_COLLISION',7:'COMM_BUFFER_TOO_SMALL',9:'RF_BUFFER_OVERFLOW',10:'RF_FIELD_ERROR',11:'RF_PROTOCOL_ERROR',13:'PN532_TEMPERATURE_ERROR',14:'INTERNAL_BUFFER_OVERFLOW',16:'INVALID_PARAMETER',35:'UID_CHECK_BYTE_ERROR',37:'INVALID_DEVICE_STATE',41:'TARGET_RELEASED',45:'PN532_OVER_CURRENT'};
  function frame(data) {
    if (!data.length || data.length > 65535) throw Error('Invalid host frame size');
    const n = data.length, header = n <= 255 ? B(0,0,255,n,(-n)&255) : B(0,0,255,255,255,n>>8,n&255,(-((n>>8)+(n&255)))&255);
    return concat(header, data, B((-data.reduce((a,b) => a+b,0))&255,0));
  }
  function frames(raw) {
    const found = []; let i = 0;
    while (i + 5 <= raw.length) {
      if (raw[i] || raw[i+1] || raw[i+2] !== 255) { i++; continue; }
      const a = raw[i+3], b = raw[i+4];
      if ((a === 0 && b === 255) || (a === 255 && b === 0)) {
        if (i+6 > raw.length) break;
        if (raw[i+5]) { i++; continue; }
        found.push({kind:a === 0 ? 'ACK' : 'NACK', data:B()}); i+=6; continue;
      }
      let n = a, head = 5;
      if (a === 255 && b === 255) {
        if (i+8 > raw.length) break;
        if ((raw[i+5]+raw[i+6]+raw[i+7])&255) { i++; continue; }
        n = raw[i+5]*256+raw[i+6]; head = 8;
      } else if (!a || ((a+b)&255)) { i++; continue; }
      if (!n || n > 8192) { i++; continue; }
      if (i+head+n+2 > raw.length) break;
      const data = raw.slice(i+head,i+head+n);
      if (((data.reduce((s,v)=>s+v,0)+raw[i+head+n])&255) || raw[i+head+n+1]) found.push({kind:'INVALID',data:B()});
      else found.push({kind:data.length === 1 && data[0] === 127 ? 'ERROR' : 'DATA',data});
      i += head+n+2;
    }
    return {found, consumed:i};
  }
  function ats(raw) {
    if (!raw.length || raw[0] !== raw.length || raw.length > 20) throw Error(t('ATS 长度无效'));
    const sizes = [16,24,32,40,48,64,96,128,256]; let fsci=2,fwi=4,sfgi=0,tc=null,at=1;
    if (raw.length > 1) {
      const t=raw[1]; fsci=t&15; at=2;
      if (t&128 || fsci > 8) throw Error(t('ATS FSCI 无效'));
      for (const mask of [16,32,64]) if (t&mask) {
        if (at >= raw.length) throw Error(t('ATS 接口字节缺失'));
        const v=raw[at++]; if (mask === 32) { fwi=v>>4; sfgi=v&15; } if (mask === 64) tc=v;
      }
    }
    if (fwi === 15 || sfgi === 15) throw Error(t('ATS FWI/SFGI 保留值'));
    return {raw,fsc:sizes[fsci],fwt:4096/13560000*2**fwi*1000,cid:!!(tc&2)};
  }
  class SerialIO {
    constructor(port) { this.port=port; this.buffer=B(); this.error=null; this.waiters=new Set(); this.closing=false; }
    async open(baud=115200) {
      await this.port.open({baudRate:baud, dataBits:8,stopBits:1,parity:'none',flowControl:'none',bufferSize:16384});
      try { await this.port.setSignals({dataTerminalReady:false,requestToSend:false}); } catch (_) { /* Some bridges do not expose signals. */ }
      this.writer=this.port.writable.getWriter(); this.reader=this.port.readable.getReader(); this.reading=this.readLoop();
    }
    notify() { for (const fn of [...this.waiters]) fn(); }
    async readLoop() {
      try {
        while (!this.closing) {
          const {value,done}=await this.reader.read();
          if (done) { if (!this.closing) this.error=Error(t('串口已断开')); break; }
          this.buffer=concat(this.buffer,value);
          if (this.buffer.length>32768) throw Error(t('串口接收缓冲区超限'));
          this.notify();
        }
      } catch (e) { if (!this.closing) this.error=e; }
      finally { this.notify(); this.reader.releaseLock(); }
    }
    async write(data) {
      if (this.error || this.closing) throw this.error || Error(t('串口已关闭'));
      let timer;
      try { await Promise.race([this.writer.write(data),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(t('串口写入超时'))),1500);})]); }
      finally { clearTimeout(timer); }
    }
    wait(ms,signal) {
      cancelled(signal);
      if (this.error) return Promise.reject(this.error);
      return new Promise((resolve,reject)=>{
        const cleanup=()=>{clearTimeout(timer);this.waiters.delete(done);signal?.removeEventListener('abort',abort);};
        const done=()=>{cleanup();resolve();};
        const abort=()=>{cleanup();reject(new DOMException(t('已取消'),'AbortError'));};
        const timer=setTimeout(done,ms); this.waiters.add(done); signal?.addEventListener('abort',abort,{once:true});
      });
    }
    drain() { this.buffer=B(); }
    async close() {
      this.closing=true; this.notify();
      try { await this.reader?.cancel(); await this.reading; } catch (_) {}
      try { await this.writer?.abort(); this.writer?.releaseLock(); } catch (_) {}
      try { await this.port.close(); } catch (_) {}
    }
  }
  const RAW = {'6301':61,'6302':0,'6303':0,'6304':128,'6305':64,'6306':16,'6307':132,'6308':133,'6309':77,'630C':98,'630D':0,'6313':111,'6314':38,'6315':135,'6316':89,'6317':244,'6318':63,'6319':17,'6338':0,'633C':16,'633D':0,'633E':128};
  class Pn532 {
    constructor(io) { this.io=io; this.signal=null; this.rf=false; this.timer=null; this.pending=false; }
    async command(cmd,expected,{timeout=2000,wake=false}={}) {
      cancelled(this.signal); if (this.pending) throw Error(t('串口命令重叠')); this.pending=true; this.io.drain();
      try {
        await this.io.write(concat(wake ? B(85,85,...Array(14).fill(0)) : B(),frame(concat(B(212),cmd))));
        const until=performance.now()+timeout; let acknowledged=false;
        while (performance.now()<until) {
          cancelled(this.signal); if (this.io.error) throw this.io.error;
          const parsed=frames(this.io.buffer); this.io.buffer=this.io.buffer.slice(parsed.consumed);
          for (const f of parsed.found) {
            if (f.kind==='ACK') acknowledged=true;
            if (['NACK','ERROR','INVALID'].includes(f.kind)) throw Error(t('读写器响应异常：{0}',f.kind));
            if (f.kind==='DATA' && f.data[0]===213 && f.data[1]===expected) return f.data.slice(2);
          }
          await this.io.wait(Math.min(50,Math.max(1,until-performance.now())),this.signal);
        }
        throw Error(acknowledged?t('读写器已 ACK，但命令回包超时'):t('未收到 PN532 的串口 ACK 或有效回包'));
      } catch(e) {
        try { await this.io.write(ACK); await sleep(100); this.io.drain(); } catch (_) {}
        throw e;
      } finally { this.pending=false; }
    }
    async init() {
      await sleep(100); await this.command(B(20,1),21,{wake:true});
      const v=await this.command(B(2),3); if (v.length<4 || v[0]!==50) throw Error(t('不是兼容 PN532 协议的串口读写器'));
      this.firmware=v[1]+'.'+v[2]; await this.setRF(false);
      await this.command(unhex('1224'),19); await this.command(unhex('3205FF0100'),51);
    }
    async registers(values) {
      const cmd=[8]; for (const address of Object.keys(values).sort()) cmd.push(parseInt(address,16)>>8,parseInt(address,16)&255,values[address]);
      if ((await this.command(B(...cmd),9)).length) throw Error(t('CIU 寄存器写入回包异常'));
    }
    async readRegisters(addresses) {
      const cmd=[6]; for (const a of addresses) cmd.push(a>>8,a&255);
      const v=await this.command(B(...cmd),7); if (v.length!==addresses.length) throw Error(t('CIU 寄存器读取长度错误')); return v;
    }
    async framing(bits,crc) {
      const mode=crc?128:0; await this.registers({'6302':mode,'6303':mode,'633D':bits&7});
      const v=await this.readRegisters([0x6302,0x6303,0x633D]);
      if (v[0]!==mode || v[1]!==mode || (v[2]&0x77)!==(bits&7)) throw Error(t('CIU 帧格式核对失败'));
    }
    async setRF(on) { await this.command(B(50,1,+on),51,{timeout:1500}); this.rf=on; }
    async prepare() {
      await this.registers({...RAW,'6304':this.rf?131:128});
      await this.command(unhex('3202000B0A'),51); this.timer=10; await this.command(unhex('320400'),51);
    }
    async thru(data,wait=100,host=Infinity) {
      if (!(wait>0 && wait<=30000)) throw Error(t('RF 等待时间无效'));
      let code=0,actual=wait;
      for(let c=1;c<=16;c++) if(0.1*2**(c-1)>=wait) {code=c;actual=0.1*2**(c-1);break;}
      if(this.timer!==code) {await this.command(B(50,2,0,11,code),51);this.timer=code;}
      const result=await this.command(concat(B(66),data),67,{timeout:Math.min((code?actual:wait)+700,host)});
      if(!result.length) throw Error(t('RF 空响应'));
      if(result[0]) {const e=Error(RF_NAMES[result[0]&63]||'RF_STATUS_'+result[0]);e.rf=result[0]&63;throw e;}
      return result.slice(1);
    }
    async select(atqa,code) {
      if(atqa.length!==2) throw Error(t('ATQA 长度错误')); const uid=[]; let sak=0;
      for(let level=1;level<=3;level++) {
        const sel=0x91+2*level; await this.framing(8,false); const block=await this.thru(B(sel,32));
        if(block.length!==5 || (block[0]^block[1]^block[2]^block[3])!==block[4]) throw Error(t('UID/BCC 校验失败'));
        await this.framing(8,true); const s=await this.thru(concat(B(sel,112),block));
        if(s.length!==1) throw Error(t('SAK 长度错误')); sak=s[0]; const ct=level<3 && block[0]===136;
        if(sak&4) {if(!ct) throw Error(t('UID 级联标记缺失'));uid.push(...block.slice(1,4));if(level===3)throw Error(t('UID 级联未结束'));continue;}
        if(ct) throw Error(t('UID 级联状态异常'));uid.push(...block.slice(0,4));break;
      }
      if(!(sak&32)) throw Error(t('标签不支持 ISO-DEP'));
      return {uid:B(...uid),atqa,sak,ats:ats(await this.thru(unhex('E080'))),wake:code};
    }
    async activate(mode='auto') {
      const codes={auto:[38,82,122,125],huawei:[122,125],iphone:[38,82]}[mode];
      if(!codes)throw Error(t('未知寻卡方式')); let last;
      for(const delay of [200,200]) {
        await this.setRF(false); const started=performance.now();await this.prepare();await this.framing(7,false);
        await sleep(Math.max(0,300-(performance.now()-started)),this.signal);await this.setRF(true);await sleep(delay,this.signal);
        for(const c of codes) try {await this.prepare();await this.framing(7,false);return await this.select(await this.thru(B(c)),c);}
        catch(e) {if(e.name==='AbortError')throw e;last=e;}
      }
      throw Error(t('未找到驱动板：{0}',last?.message||t('无响应')));
    }
  }
  function isoBlock(raw,fsc,cidAllowed) {
    if(!raw.length || raw.length+2>fsc)throw Error(t('ISO-DEP 帧长度错误'));
    const pcb=raw[0];let at=1;
    if(pcb&8){if(!cidAllowed||raw.length<2||raw[1]!==0)throw Error(t('ISO-DEP CID 错误'));at++;}
    if((pcb&0xe2)===2){if(pcb&4)throw Error(t('ISO-DEP NAD 未协商'));return {kind:'I',number:pcb&1,more:!!(pcb&16),data:raw.slice(at),pcb};}
    if((pcb&0xe6)===0xa2){if(raw.length!==at)throw Error(t('R-block 长度错误'));return {kind:pcb&16?'NAK':'ACK',number:pcb&1,pcb};}
    if((pcb&0xf7)===0xf2){const factor=raw[at]&63;if(raw.length!==at+1 || !factor || factor>59)throw Error(t('WTX 无效'));return {kind:'WTX',factor,pcb,raw};}
    throw Error(t('ISO-DEP 响应类型不支持：{0}',hex(raw)));
  }
  class IsoDep {
    constructor(pn,activation,limit=240){this.pn=pn;this.a=activation;this.limit=limit;this.number=0;this.cid=false;this.active=true;}
    control(pcb){return this.cid?B(pcb|8,0):B(pcb);}
    async exchange(apdu,timeout=5000,onWTX=()=>{}) {
      if(!this.active)throw Error(t('ISO-DEP 会话已失效')); if(apdu.length<4||apdu.length>4096)throw Error(t('APDU 长度错误'));
      const until=performance.now()+timeout,base=Math.max(1000,this.a.ats.fwt*1.1+20);let offset=0,end=0,more=false,out=B(),wtx=0;
      const next=()=>{const size=Math.min(this.limit,this.a.ats.fsc-(this.cid?4:3));end=Math.min(apdu.length,offset+size);more=end<apdu.length;return concat(this.control(2|this.number|(more?16:0)),apdu.slice(offset,end));};
      let tx=next(),wait=base,rounds=0;
      try {
        for(;;) {
          if(++rounds>Math.max(128,timeout/10+32) || performance.now()+wait>until)throw Error(t('ISO-DEP 命令等待超时'));
          const block=isoBlock(await this.pn.thru(tx,wait,until-performance.now()),this.a.ats.fsc,this.a.ats.cid);
          if(block.pcb&8)this.cid=true;
          if(block.kind==='WTX') {if(++wtx>Math.max(256,timeout/10+1))throw Error(t('WTX 次数超限'));wait=Math.max(base,this.a.ats.fwt*block.factor*1.1+20);tx=block.raw;onWTX(wtx);continue;}
          if(more) {if(block.kind!=='ACK'||block.number!==this.number)throw Error(t('ISO-DEP 分片确认错误'));this.number^=1;offset=end;tx=next();wait=base;continue;}
          if(block.kind!=='I'||block.number!==this.number)throw Error(t('ISO-DEP 回包序号错误'));out=concat(out,block.data);if(out.length>4096)throw Error(t('APDU 回包超限'));this.number^=1;
          if(!block.more)return out;tx=this.control(0xa2|this.number);wait=base;
        }
      } catch(e){this.active=false;throw e;}
    }
  }
  function tlv(data) {
    const f={};let at=0;
    while(at<data.length){if(at+2>data.length)throw Error(t('D1 TLV 头缺失'));const tag=data[at++],n=data[at++];if(at+n>data.length||f[tag])throw Error(t('D1 TLV 数据异常'));f[tag]=data.slice(at,at+n);at+=n;}return f;
  }
  function boardInfo(data,uid){const f=tlv(data);if(!same(f[193],uid)||![4,7,10].includes(uid.length)||f[192]?.length!==4||f[160]?.length!==7||f[209]?.length!==7||f[177]?.length!==1)throw Error(t('D1 身份或配置结构核对失败'));return f;}
  function scanCompatible(f,g,s) {
    return same(f[161],s)||(['00000001','201EA001'].includes(hex(f[192]))&&hex(f[160])==='F0C72006000228'&&hex(g)==='F0C72006000228'&&hex(s)==='01120030FFFFFF'&&hex(f[161])==='00120030FFFFFF');
  }
  function storedMatches(p,fields) {
    const f=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,typeof v==='string'?unhex(v):v]));
    return same(f[160],unhex(p.expected_d1_a0))&&scanCompatible(f,unhex(p.expected_d1_a0),unhex(p.expected_d1_a1))&&(f[177]?.[0]||0)>=p.planes;
  }
  function matchScreens(profiles,fields) {return profiles.filter(p=>storedMatches(p,fields));}
  const COLORS={bw:[[0,0,0],[255,255,255]],bwr:[[0,0,0],[255,255,255],[220,48,38]],bwry:[[0,0,0],[255,255,255],[235,194,25],[220,48,38]],gray4:[[0,0,0],[85,85,85],[170,170,170],[255,255,255]],e6:[[0,0,0],[255,255,255],[220,48,38],[235,194,25],[19,116,99],[44,97,165]]};
  function pack(indices,p) {
    const w=p.width,h=p.height,fmt=p.packing,palette=COLORS[p.color_name];
    if(indices.length!==w*h||indices.some(i=>i>=palette.length))throw Error(t('像素与屏幕不匹配'));
    if(fmt==='huawei_2bpp') {
      const raw=new Uint8Array(w*h/4);let at=0;
      for(let x=w-1;x>=0;x--)for(let y=0;y<h;y+=4)raw[at++]=(indices[y*w+x]<<6)|(indices[(y+1)*w+x]<<4)|(indices[(y+2)*w+x]<<2)|indices[(y+3)*w+x];
      let mapped=raw;
      if(['a0_interleaved','a0_half_swap'].includes(p.row_mapping)){mapped=new Uint8Array(raw.length);for(let r=0;r<552;r++){const target=r<276?r*2:1103-r*2,source=p.row_mapping==='a0_half_swap'?(r+276)%552:r;mapped.set(raw.subarray(source*192,(source+1)*192),target*192);}}
      const padded=new Uint8Array(p.plane_bytes).fill(85);padded.set(mapped);return [padded];
    }
    let data=indices;
    if(p.reverse_rows){data=new Uint8Array(indices.length);for(let y=0;y<h;y++)data.set(indices.slice((h-1-y)*w,(h-y)*w),y*w);}
    let planes=Array.from({length:p.planes},()=>new Uint8Array(p.plane_bytes));
    if(['bw','bwr','bwr_inverted','gray4_planes'].includes(fmt)) {
      if(fmt!=='gray4_planes')planes.forEach(v=>v.fill(255));const stride=Math.ceil(w/8);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const code=data[y*w+x],off=y*stride+(x>>3),bit=128>>(x&7);
        if(fmt==='gray4_planes'){for(let k=0;k<2;k++)if(!(code&(1<<k)))planes[k][off]|=bit;}
        else{if(code===0||(fmt==='bwr'&&code!==1))planes[0][off]&=~bit;if(planes.length===2&&code===2)planes[1][off]&=~bit;}
      }
      if(fmt==='bwr_inverted')planes=planes.map(v=>v.map(b=>b^255));
    } else if(fmt==='indexed_2bpp') {
      const c=i=>p.color===3&&i===2?3:i;
      for(let i=0;i<data.length;i+=4)planes[0][i/4]=(c(data[i])<<6)|(c(data[i+1])<<4)|(c(data[i+2])<<2)|c(data[i+3]);
    } else if(fmt==='indexed_4bpp') {const codes=[0,1,3,2,6,5];for(let i=0;i<data.length;i+=2)planes[0][i/2]=(codes[data[i]]<<4)|codes[data[i+1]];}
    else throw Error(t('未支持的屏幕编码'));
    return planes.map((v,k)=>(p.invert_planes||0)&(1<<k)?v.map(b=>b^255):v);
  }
  function packets(planes,transport,codec) {
    if(!['d2','d3'].includes(transport))throw Error(t('传输方式无效'));const out=[];
    planes.forEach((raw,slot)=>{
      if(!raw.length||raw.length>(transport==='d2'?64000:512000))throw Error(t('图像超出传输索引范围'));
      if(transport==='d2'){for(let off=0;off<raw.length;off+=250){const chunk=raw.slice(off,off+250);out.push(concat(B(240,210,slot,off/250,chunk.length),chunk));}return;}
      for(let off=0;off<raw.length;off+=2000){const part=raw.slice(off,off+2000),stream=codec.lzo1xCompress(part);if(!same(codec.lzo1xDecompress(stream,part.length),part))throw Error(t('LZO 压缩回验失败'));for(let sub=0,start=0;start<stream.length;sub++,start+=250){const chunk=stream.slice(start,start+250);out.push(concat(B(240,211,slot,+(start+chunk.length===stream.length),chunk.length+2,off/2000,sub),chunk));}}
    });return out;
  }
  function jobs(profile,planes,{capacity=200000,keep=true,passes='auto',transport='d3',twoPass={},codec}={}) {
    if(planes.length!==profile.planes||planes.some(v=>v.length!==profile.plane_bytes))throw Error(t('图像数据长度与所选屏幕不匹配'));
    if(!['auto','full','two','first','second'].includes(passes))throw Error(t('分段模式无效'));
    const bytes=planes.reduce((n,v)=>n+v.length,0),mode=passes==='auto'?(bytes>capacity?'two':'full'):passes;
    if(keep && mode!=='full')throw Error(t('保留板内驱动不能自动分段；图像超过容量预算，未写入任何配置'));
    if(mode==='full') {
      if(bytes>capacity)throw Error(t('图像超过容量预算；压缩不能扩大驱动板存储'));
      return [{name:t('整帧'),geometry:unhex(profile.expected_d1_a0),scan:unhex(profile.expected_d1_a1),config:keep?[]:[profile.db_clear,...profile.db_apdus,profile.da_apdu,profile.da_scan_apdu].map(unhex),planes,packets:packets(planes,transport,codec),d4:unhex(profile.d4_apdu),timeout:profile.refresh_timeout_seconds*1000,minimum:profile.minimum_observation_seconds*1000,half:null}];
    }
    const split=twoPass[profile.id];
    if(profile.id==='huawei_a11_jd79665'||!split||planes.length!==1||planes[0].length!==105984||capacity<52992||transport==='d2')throw Error(t('此屏幕没有适用的分段方案或容量不足'));
    return split.passes.filter(p=>mode==='two'||(mode==='first'?p.half===0:p.half===1)).map(p=>{
      const raw=new Uint8Array(52992);for(let r=0;r<552;r++)raw.set(planes[0].slice(r*192+p.half*96,r*192+p.half*96+96),r*96);
      return {name:t('第 {0}/2 段',p.half+1),geometry:unhex(split.expected_d1_a0),scan:unhex(split.expected_d1_a1),config:[split.db_clear,p.db_apdu,split.da_apdu,split.da_scan_apdu].map(unhex),planes:[raw],packets:packets([raw],'d3',codec),d4:unhex(split.d4_async),timeout:split.refresh_timeout_seconds*1000,minimum:split.minimum_observation_seconds*1000,half:p.half};
    });
  }
  class Fmsc {
    constructor(pn,{log=()=>{},progress=()=>{},info=()=>{}}={}){this.pn=pn;this.log=log;this.progress=progress;this.onInfo=info;this.stage='连接';}
    status(stage,text,level='INFO'){this.stage=stage;this.log(level,stage,text);}
    async apdu(label,data,{timeout=5000,required=true,secret=false,quiet=false}={}) {
      const raw=await this.iso.exchange(data,timeout,n=>{if(n%20===0)this.log('INFO',this.stage,t('驱动板请求延时（WTX={0}）...',n));});
      if(raw.length<2)throw Error(t('{0}：APDU 状态字缺失',label));const sw=raw[raw.length-2]*256+raw[raw.length-1],value=raw.slice(0,-2),code=sw.toString(16).padStart(4,'0').toUpperCase();
      const meaning=t(this.statuses?.[code]||'未定义状态');
      if(!quiet||sw!==0x9000)this.log(sw===0x9000?'INFO':required?'ERROR':'WARN',this.stage,t('{0}：SW={1}{2}',label,code,sw===0x9000?'':t('（{0}）',meaning))+(!secret&&value.length&&data[1]===0xde?'; DATA='+hex(value):''));
      if(sw!==0x9000&&required)throw Error(t('{0}：SW={1}（{2}），已停止，不自动重试',label,code,meaning));
      return {data:value,sw};
    }
    async connect(options) {
      this.options=options;this.status('寻卡',t('正在寻找驱动板...'));
      const deadline=performance.now()+20000;let a,last;
      do {try{a=await this.pn.activate(options.board||'auto');break;}catch(e){if(e.name==='AbortError')throw e;last=e;}}while(performance.now()<deadline&&!this.pn.io.error);
      if(!a)throw last||Error(t('未找到驱动板'));this.activation=a;this.iso=new IsoDep(this.pn,a,options.reader==='pn532'?253:240);
      await sleep(options.charge??1000,this.pn.signal);const raw=await this.apdu('D1',D1,{quiet:true});this.fields=boardInfo(raw.data,a.uid);
      if(!['00000001','201EA001'].includes(hex(this.fields[192])))throw Error(t('未登记的 FMSC APPID，未认证或写入'));
      this.board=[122,125].includes(a.wake)?'huawei':'iphone';this.capacity=this.board==='huawei'?200000:80000;
      this.onInfo({uid:hex(a.uid),appid:hex(this.fields[192]),geometry:hex(this.fields[160]),scan:hex(this.fields[161]),wake:hex(B(a.wake)),board:this.board,capacity:this.capacity,fields:this.fields});
      this.status('连接',t('已连接 {0}，UID {1}',t(this.board==='huawei'?'华为Nova墨水屏手机壳NFC驱动板':'FMSC墨水屏NFC驱动板'),hex(a.uid)),'SUCCESS');
    }
    async authenticate() {
      this.status('权限',t('检查访问权限...'));let access=await this.apdu('D8',D8,{required:false,quiet:true});
      if(access.sw===0x9000)return;
      if(access.sw!==0x6985||this.board!=='huawei')throw Error(t('驱动板未允许访问，未尝试 PIN'));
      this.status('权限',t('D8=6985，验证一次已知 PIN...'));await this.apdu('PIN',unhex('00200001055265699919'),{secret:true});await this.apdu('D8',D8,{quiet:true});
    }
    async check(job) {
      const f=boardInfo((await this.apdu('D1',D1,{quiet:true})).data,this.activation.uid);
      if(!same(f[160],job.geometry)||!(this.options.keep?scanCompatible(f,job.geometry,job.scan):same(f[161],job.scan))||!same(f[192],this.fields[192])||f[177][0]<(job.slots||job.planes.length)) {
        throw Error(t('板内配置不匹配：A0={0}，所选={1}；A1={2}，所选={3}。未继续传图；原厂 552 行配置请核对 A1 图像格式，不要关闭保留驱动来绕过检查。',hex(f[160]),hex(job.geometry),hex(f[161]),hex(job.scan)));
      }
      this.fields=f;
    }
    async run(action,p,planes,options) {
      if(p.stored_only&&!options.keep&&action!=='refresh')throw Error(t('此选项只调整图像格式，不能覆盖内置驱动'));
      await this.connect(options);
      if(p.requires_e6_wiring_confirmation&&!options.e6)throw Error(t('请先确认六色屏第 16 脚已独立接线'));
      const capacity=options.capacity||this.capacity;let work;
      if(action==='refresh') {
        const job={name:t('已有图槽'),geometry:unhex(p.expected_d1_a0),scan:unhex(p.expected_d1_a1),config:[],planes:[],packets:[],slots:p.planes,d4:unhex(p.d4_apdu),timeout:p.refresh_timeout_seconds*1000,minimum:p.minimum_observation_seconds*1000,half:null};
        if(!same(this.fields[160],job.geometry)&&options.twoPass[p.id]&&hex(this.fields[160])==='F0C72003000228'){job.geometry=unhex('F0C72003000228');this.log('WARN','配置',t('当前是半屏图槽，仅重刷已保存部分。'));}
        work=[job];this.options.keep=true;
      } else work=jobs(p,planes,{...options,capacity});
      if(work.some(j=>j.packets[0]?.[1]===211)&&this.fields[209][0]!==1)throw Error(t('D1 未声明支持 D3 压缩传图'));
      if(options.keep||action==='refresh')await this.check(work[0]);
      await this.authenticate();
      for(const job of work) {
        cancelled(this.pn.signal);
        this.status('配置',options.keep?t('保留板内驱动，不写 DA/DB。'):t('{0}：写入所选屏幕配置...',job.name));
        for(let i=0;i<job.config.length;i++)await this.apdu(t('配置 {0}/{1}',i+1,job.config.length),job.config[i],{quiet:true});
        await this.check(job);
        if(job.packets.length)this.status('传图',t('{0}：{1} 包，{2}传输...',job.name,job.packets.length,t(options.transport==='d2'?'原始':'LZO 压缩')));
        for(let i=0;i<job.packets.length;i++) {
          if(i)await sleep(options.packetDelay||0,this.pn.signal);
          const label=t('传图 {0}/{1}',i+1,job.packets.length);
          try{await this.apdu(label,job.packets[i],{quiet:true});}
          catch(e){if(e.name==='AbortError'||e.message.startsWith(label))throw e;throw Error(t('{0}：{1}',label,e.message));}
          this.progress({phase:'upload',value:(i+1)/job.packets.length,label:`${job.name} · ${i+1}/${job.packets.length}`});
        }
        if(job.packets.length)this.status('传图',t('{0}：{1}/{2} 包已收到确认。',job.name,job.packets.length,job.packets.length),'SUCCESS');
        await sleep(options.preRefresh||0,this.pn.signal);await this.observe(job,options);
      }
      this.status('结果',t('驱动板报告刷新周期结束，请确认实际画面是否完整、颜色是否正确。'),'SUCCESS');
    }
    async observe(job,options) {
      this.status('刷新',t('{0}：正在启动刷新...',job.name));const started=performance.now(),deadline=started+job.timeout;
      const d4=await this.apdu('D4',job.d4,{timeout:options.d4Timeout||8000});if(!['','00','01'].includes(hex(d4.data)))throw Error(t('D4 返回内容异常'));
      await sleep(options.firstDE||0,this.pn.signal);let seen=false,idles=0,last=-Infinity;
      while(performance.now()<deadline-2000) {
        const poll=performance.now(),r=await this.apdu('DE',DE,{timeout:Math.min(options.deTimeout||5000,deadline-poll),quiet:true});
        if(!same(r.data,B(0))&&!same(r.data,B(1)))throw Error(t('DE 未返回有效忙状态'));
        const busy=r.data[0]===1;seen||=busy;idles=busy?0:idles+1;const elapsed=performance.now()-started;
        if(performance.now()-last>=1000){this.log('INFO','刷新',t('{0}，已用 {1} 秒（DE={2}，SW=9000）{3}',t(busy?'正在刷新':'驱动板报告空闲'),(elapsed/1000).toFixed(1),hex(r.data),busy?'...':locale.language==='en'?'.':'。'));last=performance.now();}
        this.progress({phase:'refresh',value:null,label:t('{0} · {1} 秒 · DE={2}',job.name,(elapsed/1000).toFixed(1),hex(r.data))});
        if(!busy&&idles>=3&&(seen||elapsed>=job.minimum)) {
          if(job.half!==null&&!seen)throw Error(t('此分段未观察到 BUSY，不继续下一段'));
          if(!seen)this.log('WARN','刷新',t('未观察到忙状态，不能仅凭空闲确认刷新成功。'));return;
        }
        await sleep(Math.max(0,1000/(options.deHz||9)-(performance.now()-poll)),this.pn.signal);
      }
      throw Error(t('刷新观察超时，未重发 D4；RF_TIMEOUT 本身不能证明掉电'));
    }
  }
  const api={B,hex,unhex,concat,same,sleep,frame,frames,ats,SerialIO,Pn532,IsoDep,isoBlock,tlv,boardInfo,scanCompatible,storedMatches,matchScreens,COLORS,pack,packets,jobs,Fmsc,ACK,D1,D8,DE};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.InkNfc=api;
})(globalThis);
