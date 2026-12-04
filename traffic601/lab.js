(async()=>{
const $=id=>document.getElementById(id), lesson=await (await fetch("lesson.json")).json(), key="lab601-actions-v2";
let model=bench(lesson);
try{for(const a of JSON.parse(sessionStorage.getItem(key)||"[]"))model.run(a)}catch{}
const phases=["上电与接线","单步调试与换向","外部中断与恢复"];
$("rail").innerHTML=lesson.steps.map(x=>"<li>"+x[1]+"</li>").join("");
for(const id of ["ew","ns"])for(const c of ["#fb7374","#ffc665","#63e9a5"]){const lamp=document.createElement("i");lamp.className="bulb";lamp.style.setProperty("--lamp",c);$(id).append(lamp)}
const buttons=new Map();
for(const [i,[action,,label]] of lesson.steps.entries()){
 if(buttons.has(action))continue;
 const b=document.createElement("button");b.textContent=label;b.onclick=()=>operate(action);
 buttons.set(action,b);$(i<8||action==="request"?"controls":"debug").append(b);
}
$("controls").className="group";
const live=document.createElement("button");let ticker=null;
function pause(){clearInterval(ticker);ticker=null;live.textContent="连续运行"}
pause();live.onclick=()=>{if(ticker){pause();return}live.textContent="暂停";ticker=setInterval(()=>{const prev=model.state.pos;operate("clock");if(model.state.pos!==prev||model.events.length>=4000)pause()},100)};
$("debug").append(live);
function operate(action){const previous=model.state.pos;const message=model.run(action);if(action!=="clock"||previous!==model.state.pos)$("feedback").textContent=message;try{sessionStorage.setItem(key,JSON.stringify(model.events))}catch{}draw()}
function draw(){
 const {pos,count,sub,pending,held}=model.state;live.disabled=!model.flags.has("start");
 $("stage").textContent=pos===22?"实验结束":phases[pos<8?0:pos<17?1:2]+"　/　步骤 "+(pos+1)+" · 22";
 $("goal").textContent=lesson.steps[pos]?.[1]||"调试完成";
 $("hint").textContent=lesson.steps[pos]?.[3]||"可以对照采样记录与 C 源码，查看全红保持前后的输出。";
 $("bar").value=pos;$("score").textContent=pos+" / 22 项完成 · "+lesson.weights.slice(0,pos).reduce((a,b)=>a+b,0)+" 分";
 Array.from($("rail").children).forEach((li,i)=>{li.className=i<pos?"done":i===pos?"current":"";if(i===pos)$("rail").scrollTop=Math.max(0,li.offsetTop-$("rail").children[0].offsetTop-100)});
 for(const [a,b] of buttons){b.disabled=model.flags.has(a);b.setAttribute("aria-pressed",String(model.flags.has(a)))}
 const codes=model.lamps();
 ["ew","ns"].forEach((id,i)=>{Array.from($(id).children).forEach((l,j)=>l.classList.toggle("lit",Boolean(codes[i]&[4,2,1][j])))});
 $("regs").textContent="nTimeMS "+sub+" / 5　 nTimeCount "+count+"　 bHold "+Number(pending)+"　"+(held?"全红保持":"")+"　 EW / SN "+codes.map(v=>"0x"+v.toString(16).toUpperCase().padStart(2,"0")).join(" / ");
 $("log").textContent=model.notes.join("\n")||"等待接入灯板探针";
 const ctx=$("scope").getContext("2d");ctx.clearRect(0,0,840,108);
 ["EW 绿灯位","SN 绿灯位"].forEach((name,j)=>{let y=46+50*j;ctx.fillStyle="#bbd4ce";ctx.font="15px sans-serif";ctx.fillText(name,8,y-10);ctx.strokeStyle=j?"#f5c781":"#7be8ca";ctx.beginPath();let prev=y;model.trace.forEach((v,i)=>{let h=y-(v[j]&1)*25,x=104+i*3.7;if(i)ctx.lineTo(x,prev);else ctx.moveTo(x,h);ctx.lineTo(x,h);prev=h});ctx.stroke()});
}
$("reset").onclick=()=>{if(model.events.length&&!confirm("清除本次操作并重新接线？"))return;pause();model=bench(lesson);try{sessionStorage.removeItem(key)}catch{}$("feedback").textContent="";draw()};
draw();
$("mode").textContent="公开练习 · 本次操作在当前标签页保存。";
try{const r=await fetch("api/status");if(r.ok&&(await r.json()).classroom){$("classroom").hidden=false;$("mode").textContent="课堂模式 · 提交后，教师可查看操作记录及分项成绩。";$("back").hidden=true}}catch{}
$("submit").onclick=async()=>{if(!confirm("提交当前操作记录？每个实验码可提交一次。"))return;try{const r=await fetch("api/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:$("code").value,events:model.events})});const v=await r.json();$("mode").textContent=r.ok?"已提交，后台核定 "+v.scores.reduce((a,b)=>a+b,0)+" 分。":v.error}catch{$("mode").textContent="连接失败，可重试提交。"}};
})().catch(e=>document.getElementById("goal").textContent="实验资源载入失败，请刷新重试。");
