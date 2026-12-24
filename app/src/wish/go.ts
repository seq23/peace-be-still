// Where each way opens. Today's "Begin" and the chooser use the same list, so they never disagree.
import type { useRouter } from 'expo-router';
import { isOn } from './open';
import type { WayId } from './ways';

export function openWay(router: ReturnType<typeof useRouter>, way: WayId) {
  if (way === 'pages') router.push('/pages');
  else if (way === 'declaration') router.push({ pathname: '/today/[page]', params: { page: 'declaration' } });
  else if (way === 'scene') router.navigate('/nights');
  else router.push({ pathname: '/way/[way]', params: { way } });
}

/** One way from each of Write, Say, See and Notice, in turn. */
const ROTATION: WayId[] = ['pages', 'repeat', 'one', 'showing'];
/** The way Today offers: the one she chose last; until she has, the rotation. A way switched off is never offered. */
export function wayFor(chosen: WayId | null | undefined, day: string): WayId {
  if (chosen && isOn(chosen)) return chosen;
  const on = ROTATION.filter(isOn);
  return on[Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000) % on.length] ?? 'pages';
}
