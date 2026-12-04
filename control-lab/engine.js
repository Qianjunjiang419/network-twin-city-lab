"use strict";
// Shared by the interactive bench and the classroom grader.
function controlBench(id) {
  if (!["drone","blower"].includes(id)) throw Error("Unknown experiment");
  const air=id==="drone", unit=air?"m":"rpm", base=air?3:1600, next=air?5:2200;
  const stages=[
    ["power","给 F28335 实验板上电","上电"],
    ["sensor",air?"接入模拟高度传感器":"连接霍尔测速线",air?"接入高度反馈":"接入霍尔反馈"],
    ["input",air?"使能 ADC 高度采样":"配置 eCAP 上升沿捕获",air?"使能 ADC":"使能 eCAP"],
    ["pwm","装载 ePWM 时基","配置 ePWM"],
    ["drive",air?"接通四路共推力模型":"接通鼓风机驱动级","连接驱动"],
    ["target","把目标设为 "+base+" "+unit,"设置目标"],
    ["start","启动周期控制","启动控制器"],
    ["run",air?"运行至定高稳定":"运行至空载转速稳定","推进时间"],
    ["sample","采集基准工作点","采集探针"],
    ["load",air?"施加持续向下扰动":"给叶轮施加负载","施加扰动"],
    ["run","观察扰动后的稳态偏差","推进时间"],
    ["sample","记录反馈偏差与占空比","采集探针"],
    ["loop",air?"接入高度误差积分项":"接入测速 PI 闭环",air?"开启积分补偿":"闭合速度环"],
    ["run","运行至反馈重新跟踪目标","推进时间"],
    ["sample","采集补偿后的工作点","采集探针"],
    ["target","将目标调整到 "+next+" "+unit,"设置目标"],
    ["run","观察阶跃响应并等待稳定","推进时间"],
    ["sample","记录新的稳态工作点","采集探针"],
    ["unload",air?"撤去向下扰动":"卸下叶轮负载","撤去扰动"],
    ["run","检查卸载后的恢复过程","推进时间"],
    ["sample","采集恢复后的反馈","采集探针"],
    ["stop","停止控制并断开输出","停止输出"]
  ];
  const weights=stages.map((_,i)=>i<10?4:5);
  let pos=0,t=0,y=0,v=0,duty=0,integral=0,target=0,load=false,loop=false,running=false,age=0;
  const flags=new Set(),history=[],captures=[],events=[];
  const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
  function measured(){
    if(air)return Math.round(limit(y/8,0,1)*4095)*8/4095;
    return y>1?60*150000000/(2*Math.round(60*150000000/(2*y))):0;
  }
  function tick(){
    const dt=.02,error=target-measured();
    if(loop)integral=limit(integral+error*dt,air?-3:-1000,air?3:1000);
    duty=air?limit(.5+.15*error-.19*v+(loop?.08*integral:0),0,1):
      limit(target/3200+(loop?.00035*error+.00045*integral:0),0,1);
    if(air){v+=(19.62*(duty-.5)-.65*v-(load?1.4:0))*dt;y=Math.max(0,y+v*dt);if(y===0)v=Math.max(0,v)}
    else {const speed=3200*duty*(load?.76:1);v=(speed-y)*2;y+=v*dt}
    t+=dt;age+=dt;
  }
  function point(){return {t,y:measured(),target,duty}}
  function ready(stage){
    const normal=stage===7, offset=stage===10, released=stage===19;
    if(target!==(stage>=16?next:base)||load!==(!normal&&!released)||loop!==(stage>=13))return false;
    const error=target-measured();
    return age>=2 && Math.abs(v)<(air?.12:16) && (offset?error>(air?.35:220):Math.abs(error)<(air?.09:35));
  }
  function run(event){
    if(!controlBench.valid(id,event)||events.length>=4000)return false;
    events.push(event);
    const [action,arg]=event.split("="), expected=stages[pos]?.[0];
    let ok=false;
    const wire=["power","sensor","input","pwm","drive"].indexOf(action);
    if(wire>=0 && flags.size===wire){flags.add(action);ok=true}
    if(action==="target"&&flags.size===5){target=Number(arg);age=0;ok=target===(pos===5?base:next)}
    if(action==="start"&&flags.size===5&&target){running=true;ok=true}
    if(running){
      if(action==="run"){for(let i=0;i<50;i++){tick();if(i%5===4)history.push(point())}
        if(history.length>240)history.splice(0,history.length-240);ok=ready(pos)}
      if(action==="sample"){captures.unshift(point());if(captures.length>16)captures.pop();ok=ready(pos-1)}
      if(action==="load"||action==="unload"){load=action==="load";age=0;ok=true}
      if(action==="loop"||action==="open"){loop=action==="loop";integral=0;age=0;ok=true}
      if(action==="stop"){running=false;duty=0;ok=true}
    }
    const passed=ok&&action===expected;
    if(passed)pos++;
    return passed;
  }
  return {stages,weights,events,history,captures,flags,run,base,next,unit,air,
    get state(){return {pos,t,y:measured(),v,duty,target,load,loop,running,age}}};
}
controlBench.valid=(id,e)=>typeof e==="string"&&(["power","sensor","input","pwm","drive","start","run","sample","load","loop","open","unload","stop"].includes(e)||
  (id==="drone"?/^target=[1-7]$/:/^target=(?:[89]00|[12][0-9]00)$/).test(e));
if(typeof module!=="undefined")module.exports=controlBench;
