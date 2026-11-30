import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { momentById } from '../../src/moments';
import { MomentPage } from '../../src/screens/moments/MomentPage';

export default function MomentRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <MomentPage moment={momentById(id)} />;
}
