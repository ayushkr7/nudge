import { Tabs } from 'expo-router/js-tabs';
import { House, LayoutGrid, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from '../../components/ui';
import { useColors } from '../../lib/theme';

/** The open tab has a solid pill and a bold label, so it does not rely on shade alone. */
function TabIcon({ icon: Icon, focused }: { icon: LucideIcon; focused: boolean }) {
  const c = useColors();
  return (
    <View style={{ width: 64, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? c.ink : 'transparent' }}>
      <Icon size={21} color={focused ? c.onInk : c.mid} strokeWidth={focused ? 2.1 : 1.8} />
    </View>
  );
}

const tab = (title: string, icon: LucideIcon) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon={icon} focused={focused} />,
  tabBarLabel: ({ focused }: { focused: boolean }) => (
    <Txt size={13} weight={focused ? 600 : 400} tone={focused ? 'ink' : 'mid'} maxFontSizeMultiplier={1.3}>{title}</Txt>
  ),
});

export default function TabLayout() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line, elevation: 0, height: 74 + bottom, paddingTop: 8, paddingBottom: 6 + bottom },
        tabBarIconStyle: { width: 64, height: 32 },
        tabBarLabelPosition: 'below-icon',
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={tab('Home', House)} />
      <Tabs.Screen name="pattern" options={tab('Pattern', LayoutGrid)} />
    </Tabs>
  );
}
