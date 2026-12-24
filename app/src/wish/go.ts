// Where each way opens. Today's "Begin" and the chooser use the same list, so they never disagree.
import type { useRouter } from 'expo-router';
import type { WayId } from './ways';

export function openWay(router: ReturnType<typeof useRouter>, way: WayId) {
  if (way === 'pages') router.push('/pages');
  else if (way === 'declaration') router.push({ pathname: '/today/[page]', params: { page: 'declaration' } });
  else if (way === 'scene') router.navigate('/nights');
  else router.push({ pathname: '/way/[way]', params: { way } });
}

/** The way Today offers: the one she chose last; until she has, writing one day and saying the next. */
export const wayFor = (chosen: WayId | null | undefined, day: string): WayId =>
  chosen ?? (Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000) % 2 ? 'repeat' : 'pages');
