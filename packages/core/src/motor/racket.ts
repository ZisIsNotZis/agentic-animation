type Point = [number,number];
type Box = {a:Point;b:Point};
export function racketTouches(gear:{x:number;y:number;rotation:number;aim?:Point;touchBox?:Box},cork:Box) {
  if (!gear.aim || !gear.touchBox) return false;
  const [u,v]=gear.aim, {a,b}=gear.touchBox;
  const radius=Math.min(u-a[0],b[0]-u,v-a[1],b[1]-v);
  const r=gear.rotation*Math.PI/180;
  const x=gear.x+u*Math.cos(r)-v*Math.sin(r);
  const y=gear.y+u*Math.sin(r)+v*Math.cos(r);
  return Math.hypot(x-Math.max(cork.a[0],Math.min(x,cork.b[0])),
    y-Math.max(cork.a[1],Math.min(y,cork.b[1])))<=radius;
}
