const fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../core.js'),codec=require('../vendor/lzo1x.cjs');
const request=JSON.parse(fs.readFileSync(0,'utf8'));
const result=request.profiles.map(p=>{
  const n=C.COLORS[p.color_name].length,indices=Uint8Array.from({length:p.width*p.height},(_,i)=>(Math.floor(i/p.width)+i%p.width)%n);
  const planes=C.pack(indices,p),packets=C.packets(planes,'d3',codec);
  return {id:p.id,sha256:planes.map(v=>crypto.createHash('sha256').update(v).digest('hex')),packets:packets.map(v=>Buffer.from(v).toString('base64'))};
});
const splits=request.profiles.filter(p=>request.twoPass[p.id]).map(p=>{
  const indices=Uint8Array.from({length:p.width*p.height},(_,i)=>(Math.floor(i/p.width)+i%p.width)%4);
  return {id:p.id,jobs:C.jobs(p,C.pack(indices,p),{capacity:80000,keep:false,twoPass:request.twoPass,codec}).map(j=>({geometry:C.hex(j.geometry),scan:C.hex(j.scan),config:j.config.map(C.hex),sha256:crypto.createHash('sha256').update(j.planes[0]).digest('hex')}))};
});
const matches=(request.matchFields||[]).map(fields=>C.matchScreens(request.profiles,fields).map(p=>p.id));
process.stdout.write(JSON.stringify({result,splits,matches}));
