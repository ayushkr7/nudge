import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hush } from '../lib/actions';
import { when } from '../lib/format';
import { attempt } from '../lib/report';
import { tomorrowMorning } from '../lib/schedule';
import { useColors } from '../lib/theme';
import { Button, Heading, IconButton, Txt } from './ui';

const CHOICES = [
  { label: '30 minutes', until: (now: number) => now + 30 * 60_000 },
  { label: '1 hour', until: (now: number) => now + 60 * 60_000 },
  { label: '2 hours', until: (now: number) => now + 120 * 60_000 },
  { label: 'Until tomorrow', until: tomorrowMorning },
];

export function HushSheet({ visible, now, onClose }: { visible: boolean; now: number; onClose: () => void }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const [choice, setChoice] = useState(1);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: c.scrim }} />
      <View style={{ backgroundColor: c.scrim }}>
        <View style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: 24 + inset.bottom }]}>
          <View style={styles.top}>
            <Heading size={22}>Hush all reminders</Heading>
            <IconButton icon={X} label="Close" onPress={onClose} />
          </View>
          <Txt tone="mid">They start again by themselves.</Txt>
          <View style={{ gap: 8 }}>
            {CHOICES.map(({ label, until }, i) => {
              const on = i === choice;
              const color = on ? c.onInk : c.ink;
              return (
                <Pressable
                  key={label} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setChoice(i)}
                  style={[styles.choice, { backgroundColor: on ? c.ink : c.card, borderColor: on ? c.ink : c.line }]}
                >
                  <Txt size={17} weight={500} style={{ color }}>{label}</Txt>
                  <Txt style={{ color }}>{when(until(now), now)}</Txt>
                </Pressable>
              );
            })}
          </View>
          <Button label="Hush" onPress={() => attempt(async () => { await hush(CHOICES[choice].until(Date.now())); onClose(); })} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -12, marginBottom: -12 },
  choice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 58, borderRadius: 14, borderWidth: 1, paddingHorizontal: 18 },
});
