const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../core.js');
test('normal and extended UART framing, partial frames, CRC rejection',()=>{
  for(const n of [1,20,255,256,512]){const data=Uint8Array.from({length:n},(_,i)=>i&255),raw=C.frame(data);assert.deepEqual(C.frames(raw).found,[{kind:'DATA',data}]);assert.equal(C.frames(raw.slice(0,-1)).found.length,0);}
  const damaged=C.frame(C.B(213,3,50));damaged[6]^=1;assert.equal(C.frames(damaged).found[0].kind,'INVALID');
  assert.equal(C.frames(C.ACK).found[0].kind,'ACK');
});
test('ATS validation and ISO block parsing',()=>{
  const a=C.ats(C.unhex('067800810200'));assert.equal(a.fsc,256);assert.equal(a.cid,true);assert(a.fwt>70);
  assert.throws(()=>C.ats(C.unhex('028F')));assert.throws(()=>C.isoBlock(C.B(0xf2,0),256,false));
  assert.throws(()=>C.isoBlock(C.B(0x0a,1,0),256,true));
});
test('257-byte FMSC APDU is fragmented at ISO-DEP, not application stride',async()=>{
  const sent=[],pn={async thru(data){sent.push(data);return sent.length===1?C.B(0xa2):C.B(3,0x90,0);}};
  const iso=new C.IsoDep(pn,{ats:{fsc:256,fwt:5,cid:false}},240);
  const command=new Uint8Array(257);command.set(C.unhex('F0D30001FC'));
  assert.equal(C.hex(await iso.exchange(command)),'9000');assert.equal(sent[0].length,241);assert.equal(sent[1].length,18);
  assert.deepEqual(C.concat(sent[0].slice(1),sent[1].slice(1)),command);
  for(const wire of sent)assert(C.frame(C.concat(C.B(212,66),wire)).length<=262);
});
test('WTX response is echoed without repeating the application command',async()=>{
  const tx=[],pn={async thru(data){tx.push(data);return tx.length===1?C.unhex('F202'):C.unhex('029000');}};
  const iso=new C.IsoDep(pn,{ats:{fsc:256,fwt:5,cid:false}});assert.equal(C.hex(await iso.exchange(C.D1)),'9000');assert.equal(C.hex(tx[1]),'F202');
});
test('invalid chained ACK stops, no write replay',async()=>{
  let calls=0;const iso=new C.IsoDep({async thru(){calls++;return C.B(0xa3);}},{ats:{fsc:256,fwt:5,cid:false}});
  await assert.rejects(iso.exchange(new Uint8Array(257)));assert.equal(calls,1);assert.equal(iso.active,false);
});
test('known factory vertical scan is compatible only with matching 552-row geometry',()=>{
  const f={160:C.unhex('F0C72006000228'),161:C.unhex('00120030FFFFFF'),192:C.unhex('201EA001')};
  assert(C.scanCompatible(f,f[160],C.unhex('01120030FFFFFF')));
  assert(!C.scanCompatible(f,C.unhex('F0C72006000258'),C.unhex('01120030FFFFFF')));
});
test('only one known PIN attempt; non-Huawei is not authenticated',async()=>{
  for(const board of ['huawei','iphone']){const app=new C.Fmsc({});app.board=board;const sent=[];app.apdu=async(label,data)=>{sent.push(C.hex(data));if(data[1]===32)throw Error('PIN rejected');return {sw:0x6985};};await assert.rejects(app.authenticate());assert.equal(sent.filter(x=>x.startsWith('0020')).length,board==='huawei'?1:0);}
});
test('cancel wakes a silent serial exchange, sends abort, releases command ownership',async()=>{
  const io={buffer:C.B(),drain(){},async write(v){this.sent.push(v);},sent:[],wait(ms,signal){return C.sleep(ms,signal);}};
  const pn=new C.Pn532(io),abort=new AbortController();pn.signal=abort.signal;const pending=pn.command(C.B(2),3);setTimeout(()=>abort.abort(),15);
  await assert.rejects(pending,{name:'AbortError'});assert.equal(pn.pending,false);assert.deepEqual(io.sent.at(-1),C.ACK);
});
