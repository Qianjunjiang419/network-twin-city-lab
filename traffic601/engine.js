"use strict";
function bench(lesson) {
  const flags=new Set(), trace=[], notes=[], events=[];
  let count=0, sub=0, pending=false, held=false, resume=0, pos=0, elapsed=0;
  const boundaries=[160,184,200,216,376,400,416,448];
  function lamps(){
    if(!flags.has("start")) return [0,0];
    if(held) return [0x24,0x64];
    if(count<160)return [0x24,0x49];
    if(count<184)return [0x24,(count-160)%5<=2?0x49:0x40];
    if(count<200 || count>=416)return [0x24,0x52];
    if(count<216 || count>=400)return [0x12,0x64];
    if(count<376)return [9,0x64];
    return [(count-376)%5<=2?9:0,0x64];
  }
  function tick(){
    elapsed++;sub=(sub+1)%5;
    if(sub)return;
    count=(count+1)%448;
    if(held && count===160){held=false;pending=false;count=resume;}
    else if(pending&&!held&&(count===160||count===376)){held=true;resume=count===160?216:0;count=0;}
    trace.push(lamps());if(trace.length>192)trace.shift();
  }
  function run(action){
    if(events.length>=4000)return "本次操作记录已满，请提交或重新开始。";
    const expected=lesson.steps[pos], before=count, wasHeld=held;
    let valid=false,msg="", reading=false;
    if(pos<8 && action===expected[0]){
      flags.add(action);valid=true;msg=expected[3];
    }else if(flags.has("start")){
      if(action==="one"){tick();valid=sub===1;msg="执行一次 Timer0 ISR。";}
      if(action==="five"){let n=5-sub;while(n--)tick();valid=sub===0;msg="分频点到达，nTimeCount 已递增。";}
      if(action==="sample"){reading=true;valid=pos===10?count<160&&!held:pos===16?count>=216&&count<376&&!held:pos===19?held:pos===21?!held&&count<160:false;}
      if(action==="edge" || action==="clock"){
        const end=held?160:boundaries.find(x=>x>count);
        let n=action==="clock"?5:(end-count)*5-sub;while(n--)tick();
        valid=({11:160,13:184,14:200,15:216})[pos]===count || (pos===18&&held&&!wasHeld) || (pos===20&&wasHeld&&!held);
        msg="已运行至相位边界。";
      }
      if(action==="flash"){for(let i=0;i<25;i++)tick();valid=before>=160&&before<=178;msg="已记录连续五个计数的灯码。";}
      if(action==="request"&&!pending&&(count<160||(count>=216&&count<376))){
        pending=true;count=Math.max(count,count<160?80:296);valid=true;msg="GPIO61 → XINT3，bHold 已置位。";
      }
    }
    if(!expected || (expected[0]!==action && !(action==="clock" && expected[0]==="edge")))valid=false;
    if(reading){msg="采样 EW / SN："+lamps().map(x=>"0x"+x.toString(16).toUpperCase().padStart(2,"0")).join(" / ");}
    if(valid)pos++;
    events.push(action);
    const feedback=(msg||"当前操作条件未满足。")+(valid?"　✓ 已记录":"　此操作未计分");
    if(action!=="clock"||valid)notes.unshift("["+elapsed+" ISR] "+feedback);if(notes.length>16)notes.pop();
    return feedback;
  }
  return {run,flags,trace,notes,events,lamps,get state(){return {count,sub,pending,held,pos,elapsed};}};
}
if(typeof module!=="undefined")module.exports=bench;
