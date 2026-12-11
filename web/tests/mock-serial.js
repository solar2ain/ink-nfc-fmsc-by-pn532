/* Deterministic PN532/UART/ISO-DEP simulator. Never opens host hardware. */
(() => {
  const control={apdus:[],commands:[],off:0,on:0,aborts:0,private:false,authenticated:false,fault:null,stallDE:false,geometry:null,scan:null,slots:null,queue:[],timers:new Set(),fields:null};
  window.__mockSerial=control;
  let receiver;
  const port=new EventTarget();
  port.getInfo=()=>({usbVendorId:0x1a86,usbProductId:0x7523});
  port.setSignals=async()=>{};
  port.open=async()=>{
    port.readable=new ReadableStream({start(c){receiver=c;},cancel(){}});
    port.writable=new WritableStream({write(bytes){host(bytes);}});
  };
  port.close=async()=>{};
  const serial=new EventTarget();serial.requestPort=async()=>port;serial.getPorts=async()=>[];
  Object.defineProperty(navigator,'serial',{configurable:true,value:serial});
  function later(fn,ms=1){const id=setTimeout(()=>{control.timers.delete(id);fn();},ms);control.timers.add(id);}
  function host(bytes){const C=window.InkNfc;
    if(C.same(bytes,C.ACK)){control.aborts++;for(const id of control.timers)clearTimeout(id);control.timers.clear();return;}
    const f=C.frames(bytes).found.find(v=>v.kind==='DATA');if(!f)throw Error('Simulator: invalid host frame');
    if(f.data[0]!==212)throw Error('Simulator: wrong TFI');const cmd=f.data[1],args=f.data.slice(2);control.commands.push({cmd,length:bytes.length,extended:bytes[3]===255&&bytes[4]===255});
    let data=C.B();
    if(cmd===2)data=C.B(50,1,6,7);
    else if(cmd===50&&args[0]===1){if(args[1])control.on++;else control.off++;}
    else if(cmd===8){control.registers||={};for(let i=0;i<args.length;i+=3)control.registers[args[i]*256+args[i+1]]=args[i+2];}
    else if(cmd===6){const out=[];for(let i=0;i<args.length;i+=2)out.push(control.registers?.[args[i]*256+args[i+1]]||0);data=C.B(...out);}
    else if(cmd===66){data=rf(args);if(data===null){later(()=>receiver.enqueue(C.ACK));return;}}
    const wire=C.frame(C.concat(C.B(213,cmd+1),data));
    later(()=>{receiver.enqueue(C.ACK.slice(0,2));receiver.enqueue(C.concat(C.ACK.slice(2),wire.slice(0,5)));receiver.enqueue(wire.slice(5));});
  }
  function rf(bytes){const C=window.InkNfc,code=bytes[0],ok=v=>C.concat(C.B(0),v);
    if((control.registers?.[0x633d]&7)===7){if((control.private&&![122,125].includes(code))||(!control.private&&![38,82].includes(code)))return C.B(1);return ok(C.B(4,0));}
    if(code===0x93&&bytes[1]===32)return ok(C.B(0x0e,0x68,0x1e,0x1e,0x0e^0x68^0x1e^0x1e));
    if(code===0x93&&bytes[1]===112)return ok(C.B(32));
    if(code===224){control.queue=[];return ok(C.unhex('067800810200'));}
    if((code&0xe2)!==2)throw Error('Simulator: unexpected ISO-DEP frame '+C.hex(bytes));
    const at=code&8?2:1;control.queue.push(bytes.slice(at));
    if(code&16)return ok(C.B(0xa2|(code&1)));
    const apdu=C.concat(...control.queue);control.queue=[];control.apdus.push(Array.from(apdu));
    if(apdu[1]===0xde&&control.stallDE)return null;
    let value=C.B(),sw=0x9000;
    const profile=window.InkNfcApp.state.profile;
    if(control.fault?.command===apdu[1])sw=control.fault.sw;
    else if(apdu[1]===0xd1){control.geometry||=profile.expected_d1_a0;control.scan||=profile.expected_d1_a1;const field=(tag,v)=>C.concat(C.B(tag,v.length),v);value=C.concat(field(0xa0,C.unhex(control.geometry)),field(0xa1,C.unhex(control.scan)),field(0xb1,C.B(control.slots||profile.planes)),field(0xc0,C.unhex(control.private?'00000001':'201EA001')),field(0xc1,C.unhex('0E681E1E')),field(0xd1,C.B(1,0,0,0,0,0,0)));}
    else if(apdu[1]===0xd8){if(control.private&&!control.authenticated)sw=0x6985;}
    else if(apdu[1]===0x20)control.authenticated=true;
    else if(apdu[1]===0xdb){if(apdu[2]===2)control.db=[];else{control.db||=[];control.db.push(apdu.slice(5));if(!apdu[2]){const raw=C.concat(...control.db);control.geometry='F0'+C.hex(raw.slice(2,8));}}}
    else if(apdu[1]===0xda){if(apdu[3]===1)control.scan='01'+C.hex(apdu.slice(5)).padEnd(12,'F');}
    else if(apdu[1]===0xd4){control.de=0;value=C.B(1);}
    else if(apdu[1]===0xde)value=C.B(control.de++<2?1:0);
    return ok(C.concat(C.B(2|(code&1)),value,C.B(sw>>8,sw&255)));
  }
})();
