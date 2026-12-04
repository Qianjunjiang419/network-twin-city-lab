(async()=>{
"use strict";
const $=id=>document.getElementById(id), id=new URLSearchParams(location.search).get("lab");
if(!["drone","blower"].includes(id)){location.replace("../#city");return}
let m=controlBench(id), timer=null, phase=0;
const {air,unit}=m,key="control-bench-v1/"+id,name=air?"无人机定高控制":"座舱鼓风机调速";
try{for(const e of JSON.parse(sessionStorage.getItem(key)||"[]"))m.run(e)}catch{}
document.title=name+" · DSP 实验室";$("title").textContent=name+"实验台";$("back").href="../#city/"+id;
$("plantTitle").textContent=air?"飞行高度 / 单轴教学模型":"叶轮转速 / 电机教学模型";
$("path").textContent=air?"高度传感器 → ADC → C28x → ePWM":"霍尔传感器 → eCAP → C28x → ePWM";
$("theory").textContent=(air?"模拟高度传感器把 0–8 m 映射到 12 位 ADC。初始控制器使用高度误差和速度阻尼；持续向下的扰动会留下高度偏差。开启积分后，对误差的积累会提高共同推力。":"霍尔传感器每转产生两个上升沿，eCAP 测量相邻沿的时钟差。初始控制按目标转速给定占空比；负载使转速下降。闭合 PI 环后，CPU 根据测速误差修正占空比。")+" 模型每 20 ms 更新一次。ePWM 使用 37.5 MHz 时基、向上计数、TBPRD=7499，对应 5 kHz。PWM 配置参考《ICETEK-F28335-AF 评估板及教学实验箱实验指导书》实验 3.7；控制对象为网页仿真。";
const slider=$("target");Object.assign(slider,{min:air?1:800,max:air?7:2900,step:air?1:100,value:m.state.target||(air?1:800)});
slider.oninput=()=>$("value").textContent=slider.value+" "+unit;slider.oninput();
const buttons=new Map();
function add(a,label,group){const b=document.createElement("button");b.textContent=label;b.onclick=()=>act(a);$(group).append(b);buttons.set(a,b);return b}
for(const [a,,label] of m.stages){if(buttons.has(a)||a==="target")continue;add(a,a==="run"?"推进 1 秒":label,["power","sensor","input","pwm","drive","start"].includes(a)?"setup":["run","sample","stop"].includes(a)?"debug":"controls")}
add("open",air?"关闭积分补偿":"切回开环","controls");
buttons.set("target",$("apply"));$("apply").onclick=()=>act("target="+slider.value);
const play=document.createElement("button");$("debug").prepend(play);
function pause(){clearInterval(timer);timer=null;play.textContent="连续运行"}
pause();play.onclick=()=>{if(timer){pause();return}play.textContent="暂停";timer=setInterval(()=>act("run"),450)};
for(const [,title] of m.stages){const li=document.createElement("li");li.textContent=title;$("rail").append(li)}
function act(e){const passed=m.run(e);
 $("msg").textContent=passed?"✓ 已记录该步操作":e==="sample"?"已采样。请核对当前目标、扰动和稳定程度。":e==="run"?"已推进 1 秒。":"设置已处理，请按任务条件继续。";
 if(passed||e==="stop"||m.events.length>=4000)pause();
 if(m.events.length>=4000)$("msg").textContent="操作记录已满，请提交或重新实验。";
 try{sessionStorage.setItem(key,JSON.stringify(m.events))}catch{}draw()}
const fmt=x=>air?x.toFixed(2):Math.round(x);
function plot(){const c=$("plot").getContext("2d");c.clearRect(0,0,900,140);
 c.font="13px system-ui";c.fillStyle="#a7bfbd";c.fillText((air?"8 m":"3200 rpm")+" / 100%",5,15);c.fillText("0",8,126);
 for(const [field,color,max] of [["target","#f0be75",air?8:3200],["y","#78dfc1",air?8:3200],["duty","#a7adff",1]]){
 c.beginPath();c.strokeStyle=color;c.lineWidth=2;m.history.forEach((p,i)=>{let x=80+i*3.4,y=126-Math.min(p[field]/max,1)*112;i?c.lineTo(x,y):c.moveTo(x,y)});c.stroke()}}
function plant(){const c=$("plant").getContext("2d"),s=m.state;c.clearRect(0,0,520,156);
 c.strokeStyle="#2e4b50";for(let i=0;i<6;i++){c.beginPath();c.moveTo(0,12+26*i);c.lineTo(520,12+26*i);c.stroke()}
 c.fillStyle="#88d9bf";c.strokeStyle="#85d6bc";c.lineWidth=4;
 if(air){const y=134-Math.min(8,s.y)*14;c.save();c.translate(260,y);
  for(const side of [-1,1]){c.beginPath();c.moveTo(0,0);c.lineTo(46*side,-8);c.stroke();c.fillRect(46*side-22,-14,44,4)}c.fillRect(-16,-6,32,12);c.restore();
  c.fillStyle="#efc27e";c.fillRect(4,134-s.target*14,72,2)}
 else{c.save();c.translate(260,78);c.beginPath();c.arc(0,0,66,0,Math.PI*2);c.stroke();c.rotate(phase);for(let i=0;i<7;i++){c.rotate(Math.PI*2/7);c.beginPath();c.ellipse(27,0,29,9,-.48,0,Math.PI*2);c.fill()}c.restore()}}
function draw(){const s=m.state,st=m.stages[s.pos];$("goal").textContent=st?.[1]||"实验完成";$("stage").textContent=st?"步骤 "+(s.pos+1)+" / 22":"22 / 22";
 $("hint").textContent=st?.[0]==="run"?"使用连续运行或单步推进。观察目标、反馈及占空比，达到本步条件时自动暂停。":st?.[0]==="target"?"拖动目标滑块，再将设定写入控制器。":st?.[0]==="sample"?"点击采集探针，记录此刻的反馈和 PWM 输出。":st?"在实验板上操作「"+st[2]+"」。":"可回看各次采样并比较扰动前后的输出。";
 $("bar").value=s.pos;$("score").textContent=m.weights.slice(0,s.pos).reduce((a,b)=>a+b,0)+" / 100 分";
 Array.from($("rail").children).forEach((li,i)=>{li.className=i<s.pos?"done":i===s.pos?"current":"";if(i===s.pos)$("rail").scrollTop=Math.max(0,li.offsetTop-$("rail").firstChild.offsetTop-95)});
 for(const [a,b] of buttons){b.classList.toggle("next",a===st?.[0]);b.disabled=s.pos===22||m.flags.has(a)||(["run","sample","loop","open","load","unload","stop"].includes(a)&&!s.running)}
 play.disabled=!s.running;slider.disabled=s.pos===22;$("read").textContent="反馈 "+fmt(s.y)+" "+unit+"　目标 "+s.target+" "+unit+"　"+(s.load?"扰动已施加":"无扰动");
 $("reg").textContent="t = "+s.t.toFixed(1)+" s　"+(air?"ADCRESULT = "+Math.round(s.y/8*4095):"捕获周期 = "+(s.y>1?Math.round(4500000000/s.y)+" ticks":"等待脉冲"))+"　CMPA = "+Math.round(7500*s.duty)+"　占空比 "+(100*s.duty).toFixed(1)+"%";
 $("log").textContent=m.captures.map(p=>p.t.toFixed(1)+" s　目标 "+p.target+"　反馈 "+fmt(p.y)+" "+unit+"　PWM "+(100*p.duty).toFixed(1)+"%").join("\n")||"等待首次探针采样";plot();plant()}
function spin(){if(!air&&timer&&m.state.running){phase+=m.state.y/3200*.26;plant()}requestAnimationFrame(spin)}draw();if(!air)requestAnimationFrame(spin);
$("reset").onclick=()=>{if(!confirm("清除这次实验的操作记录？"))return;pause();m=controlBench(id);try{sessionStorage.removeItem(key)}catch{}slider.value=slider.min;slider.oninput();$("msg").textContent="";draw()};
try{const r=await fetch("../traffic601/api/status");if(r.ok&&(await r.json()).classroom){$("classroom").hidden=false;$("back").hidden=true;$("mode").textContent="课堂模式 · 使用教师发放的实验码提交成绩。"}}catch{}
$("submit").onclick=async()=>{if(!confirm("使用此实验码提交当前成绩？"))return;try{const r=await fetch("../traffic601/api/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({lab:id,code:$("code").value,events:m.events})});const v=await r.json();$("mode").textContent=r.ok?"后台已记录 "+v.scores.reduce((a,b)=>a+b,0)+" 分。":v.error}catch{$("mode").textContent="连接失败，请重试。"}};
})()
