import type {MotorTrajectory} from '../motor';

// A catch consumes the subscription, even if the same prop falls again later.
export function landingFrame(motor: MotorTrajectory | undefined, prop: string, from: number) {
  const frames = motor?.props[prop];
  if (!motor || !frames) return;
  let airborne = false;
  for (let i = Math.max(0, from); i < frames.length; i++) {
    if (frames[i]!.falling) {
      if (!frames[i-1]?.falling) airborne = true;
    } else if (airborne) {
      for (const actor of Object.values(motor.actors)) {
        if (actor[i]?.holds === prop || actor[i]?.holdsL === prop) return;
      }
      return i;
    }
  }
}
