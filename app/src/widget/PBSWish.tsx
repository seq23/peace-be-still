// Android's widget (Glance, drawn by expo-widgets). The function is run apart from the app: it can use only its
// props, the environment and these imports, so the colours are written out (src/theme/tokens.ts).
import { Column, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, openURL, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { Shown } from './content';

function PBSWish(props: Shown, environment: WidgetEnvironment) {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const line = props.line || 'Peace Be Still';
  return (
    <Column horizontalAlignment="center" verticalArrangement="center"
      modifiers={[fillMaxSize(), background(dark ? '#0E1A22' : '#F4F0E6'), cornerRadius(24), paddingAll(12), openURL('peacebestill://wish')]}>
      <Text color={dark ? '#F4F0E6' : '#0E1A22'} style={{ fontSize: line.length > 70 ? 12 : line.length > 30 ? 14 : 17, textAlign: 'center' }} maxLines={9}>{line}</Text>
    </Column>
  );
}

export const makeWidget = (quiet: Shown) => createWidget('PBSWish', PBSWish, quiet);
