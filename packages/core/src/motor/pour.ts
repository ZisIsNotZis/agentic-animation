import type {MotorPropFrame} from "./index";

// Positive rotation is clockwise in the stage's downward y axis.
export function tilt(progress:number):number {
  const t=Math.max(0,Math.min(1,progress*3,(1-progress)*3));
  return 34*t*t*(3-2*t);
}

export type Tea = {level:number; steam:number; stream?:[number,number]};
type Beat={kind:"pour.tilt"|"pour.stream_start"|"pour.stream_end"; at:number};

/** Cup-local endpoints in the same 200x160 viewBox as the native art.
 * The teapot opening is (177,69), base (100,142). Cup rim is (100,92),
 * base (100,140). Never bend a missed vertical stream toward the cup. */
export function bakeTea(pot:MotorPropFrame[],cup:MotorPropFrame[],potScale:number,cupScale:number,start:number,duration:number,fps:number):Beat[] {
  const beats:Beat[]=[{kind:"pour.tilt",at:start}];
  let flowing=false;
  let level=0;
  const first=Math.round(start*fps);
  const rest=cup[first];
  if(!rest || pot.length!==cup.length) throw new Error("pour needs matching pot and cup frames");
  for(let i=first;i<cup.length;i++){
    const p=pot[i]!, c=cup[i]!, at=i/fps;
    if(at<start+duration && (c.x!==rest.x || c.y!==rest.y || c.rotation))
      throw new Error("pour requires a stationary upright cup");
    const degrees=at<start+duration ? p.rotation??0 : 0;
    const flow=Math.max(0,(degrees-26)/8);
    if((flow>0)!==flowing){
      flowing=!flowing;
      beats.push({kind:flowing?"pour.stream_start":"pour.stream_end",at});
    }
    if(!flowing && !level)continue;
    const a=degrees*Math.PI/180;
    const x=100+(p.x-c.x+potScale*(77*Math.cos(a)+73*Math.sin(a)))/cupScale;
    const y=140+(p.y-c.y+potScale*(77*Math.sin(a)-73*Math.cos(a)))/cupScale;
    if(flowing && (Math.abs(x-100)>26 || y>=92))throw new Error(`pour misses cup rim at ${at.toFixed(3)}s: spout (${x.toFixed(1)}, ${y.toFixed(1)})`);
    level=Math.min(1,level+flow*.72/fps);
    c.tea={level,steam:Math.min(1,level*2.5),...(flowing?{stream:[x,y] as [number,number]}:{})};
  }
  if(!level||flowing)throw new Error("pour needs a complete tilt and recovery");
  return beats;
}
