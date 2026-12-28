/* Add the emcee script to the existing media-kit ZIP without recompressing photos. */
(function(){
  'use strict';
  function crc32(bytes){
    let c=0xffffffff;
    for(const b of bytes){
      c^=b;
      for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);
    }
    return (c^0xffffffff)>>>0;
  }
  function addFileToZip(original,name,data){
    const old=new Uint8Array(original);
    const v=new DataView(old.buffer,old.byteOffset,old.byteLength);
    let end=-1;
    for(let i=old.length-22;i>=Math.max(0,old.length-65557);i--){
      if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===old.length){end=i;break;}
    }
    if(end<0||v.getUint16(end+4,true)!==0||v.getUint16(end+6,true)!==0)throw Error('Unsupported archive');
    const n=v.getUint16(end+10,true),size=v.getUint32(end+12,true),off=v.getUint32(end+16,true);
    if(n!==v.getUint16(end+8,true)||n>=65534||size===0xffffffff||off===0xffffffff||off+size!==end)throw Error('Unsupported archive layout');
    const fileName=new TextEncoder().encode(name),crc=crc32(data);
    const local=new Uint8Array(30+fileName.length+data.length);
    const l=new DataView(local.buffer);
    l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);
    l.setUint16(12,0x5d9c,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,fileName.length,true);
    local.set(fileName,30);local.set(data,30+fileName.length);
    const central=new Uint8Array(46+fileName.length);
    const d=new DataView(central.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);
    d.setUint16(14,0x5d9c,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,fileName.length,true);d.setUint32(42,off,true);
    central.set(fileName,46);
    if(off+local.length>0xffffffff||size+central.length>0xffffffff)throw Error('Archive too large');
    const tail=old.slice(end);
    const t=new DataView(tail.buffer);
    t.setUint16(8,n+1,true);t.setUint16(10,n+1,true);t.setUint32(12,size+central.length,true);t.setUint32(16,off+local.length,true);
    return new Blob([old.subarray(0,off),local,old.subarray(off,end),central,tail],{type:'application/zip'});
  }
  const link=document.getElementById('download-full-kit');
  const status=document.getElementById('kit-download-status');
  if(!link||!status||!window.fetch||!window.TextEncoder||!window.Blob||!window.URL?.createObjectURL)return;
  let busy=false;
  link.addEventListener('click',async event=>{
    event.preventDefault();
    if(busy)return;
    busy=true;link.setAttribute('aria-busy','true');status.textContent='Preparing your media kit…';
    try{
      const [zip,intro]=await Promise.all([fetch(link.href),fetch(new URL('assets/mc-introduction.txt',document.baseURI))]);
      if(!zip.ok||!intro.ok)throw Error('Download unavailable');
      const blob=addFileToZip(await zip.arrayBuffer(),'emcee-introduction.txt',new Uint8Array(await intro.arrayBuffer()));
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download='vivian-cobb-media-kit.zip';document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='Media kit ready.';
    }catch{
      status.replaceChildren(document.createTextNode('Could not combine the downloads. '));
      const a=document.createElement('a');a.href=link.href;a.download='vivian-cobb-media-kit.zip';a.textContent='Download original media kit';status.append(a,document.createTextNode(' and '));
      const b=document.createElement('a');b.href='assets/mc-introduction.txt';b.download='emcee-introduction.txt';b.textContent='download emcee introduction separately';status.append(b,document.createTextNode('.'));
    }finally{busy=false;link.removeAttribute('aria-busy');}
  });
})();
