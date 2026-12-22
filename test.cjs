const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    /<script src="(.*?)"><\/script>/g,
    (_, file) => "<script>" + fs.readFileSync(file, "utf8") + "</script>",
  );
const { window: w } = new JSDOM(html, { runScripts: "dangerously" });
const doc = w.document;
const check = (s) => assert.ok(w.eval(s), s);
const errors = [];
w.addEventListener("error", (e) => errors.push(e.message));
doc.querySelector("dialog").showModal = () => {};
doc.querySelector("dialog").close = () => {};
async function test() {
  assert.equal(doc.querySelectorAll(".key").length, 39);
  doc.querySelector(".key").click();
  doc.querySelector(".palette button").click();
  check("p.layers[0][0]===4");
  doc.getElementById("undo").click();
  check("p.layers[0][0]===20");
  w.eval("addLayer();addLayer();addLayer();shiftLayer(0)");
  check("p.layers.length===8");
  for (let i = 0; i < 5; i++) {
    w.eval("tab=" + i + ";render()");
    for (let b of doc.querySelectorAll("button[onclick]"))
      new Function(b.getAttribute("onclick"));
  }
  w.eval("go(1);pick(22);pick(6);addCombo()");
  check("p.extra.combos[0][0]===0x412c");
  w.eval("go(2)");
  let row = doc.querySelector(".entry select");
  row.value = "6";
  row.dispatchEvent(new w.Event("change"));
  check("p.extra.rows[0]===6");
  w.eval("go(3)");
  assert.equal(doc.querySelectorAll("progress").length, 5);
  assert.deepEqual(errors, []);
  await w.eval(`(async()=>{
  let ok=(b)=>{if(!b)throw Error('protocol test')}
  class Mock extends EventTarget {
   async sendReport(id,data){
    let r=Array.from(data),[cmd,i,j,k,h,l]=r
    if(cmd===1)r[2]=12
    if(cmd===2)r[5]=1
    if(cmd===17)r[1]=memory.layers.length
    if(cmd===18)r.splice(4,k,...memory.layers.flat().flatMap(n=>[n>>8,n&255]).slice(i*256+j,i*256+j+k))
    if(cmd===5){writes++;if(!broken)memory.layers[i][j*6+k]=256*h+l}
    if(cmd===4){let code=memory.layers[i][j*6+k];r[4]=code>>8;r[5]=code&255}
    if(cmd===243){
      if(!memory.extra)throw Error("unexpected extension")
      if(j===0)r.splice(4,3,75,83,variant)
      if(j===1)r.splice(4,18,...encode(memory.extra).slice(k*18,k*18+18))
      if(j===2)buf.splice(k*18,18,...r.slice(4,22))
      if(j===3)memory.extra=decode(buf)
    }
    this.dispatchEvent(Object.assign(new Event('inputreport'),{reportId:0,data:new DataView(Uint8Array.from(r).buffer)}))
   }
  }
  let variant=1,memory={layers:copy(initial),extra:defaults()},buf=[],writes=0,broken=false
  const dev=new Keyboard(new Mock())
  let original=await dev.read()
  ok(equal(memory,original))
  await dev.write(original,p)
  ok(equal(memory,p))
  variant=2;await dev.read();ok(dev.variant===2);let full=copy(p);full.extra.combos=range(8).map(i=>[4+i,17+i,41])
  await dev.write(p,full)
  ok(equal(memory,full))
  memory={layers:copy(initial.slice(0,6)),extra:null}
  let stock=await dev.read(),target=copy(stock);target.layers[5][47]=0x422c
  await dev.write(stock,target)
  ok(equal(memory,target))
  let failed=false
  try{await dev.write(stock,target)}catch{failed=true}
  ok(failed)
  broken=true;failed=false
  try{await dev.write(target,stock)}catch{failed=true}
  ok(failed)
  ok(writes===2)
  for(let n=0;n<100;n++){
   const e={...defaults(),term:15+n,combos:[[0x412c,4+n,41]]}
   ok(equal(e,decode(encode(e))))
  }
 })()`);
  console.log(
    "OK: 39 keys, layers, LT combos, OLED, capacity, VIA, Studio, conflict and failed readback",
  );
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
