// iPhone's widget (WidgetKit, drawn by expo-widgets). The function is run apart from the app: it can use only its
// props, the environment and these imports, so the colours are written out (src/theme/tokens.ts).
import { Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, minimumScaleFactor, multilineTextAlignment, privacySensitive, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { Shown } from './content';

function PBSWish(props: Shown, environment: WidgetEnvironment) {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const line = props.line || 'Peace Be Still';
  return (
    <VStack modifiers={[containerBackground(dark ? '#0E1A22' : '#F4F0E6', 'widget'), widgetURL('peacebestill://wish')]}>
      <Text modifiers={[font({ size: line.length > 70 ? 14 : 17 }), foregroundStyle(dark ? '#F4F0E6' : '#0E1A22'),
        multilineTextAlignment('center'), minimumScaleFactor(0.6), privacySensitive()]}>{line}</Text>
    </VStack>
  );
}

export const makeWidget = (quiet: Shown) => createWidget('PBSWish', PBSWish, quiet);
