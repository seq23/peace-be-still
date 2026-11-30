import React from 'react';
import { momentById } from '../src/moments';
import { MomentPage } from '../src/screens/moments/MomentPage';

/** "For when you've lost someone" keeps its own address (shared links, the store's grief page): the grief moment. */
export default function GriefPage() {
  return <MomentPage moment={momentById('grief')} />;
}
