import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Input, Row, Screen, Toggle, Txt } from '../components/ui';
import { setWayBack, startFollowUp } from '../lib/actions';
import { clock } from '../lib/format';
import { leave } from '../lib/leave';
import { attempt } from '../lib/report';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import { TEXT_LIMIT, type FollowUp } from '../lib/types';

export default function WayBack() {
  const { noteId, round } = useLocalSearchParams<{ noteId: string; round: string }>();
  // A new follow-up reuses this screen, so each round starts fresh.
  return <Step key={`${noteId}:${round}`} noteId={noteId} round={Number(round) || 0} />;
}

function Step({ noteId, round }: { noteId: string; round: number }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const note = useStore((s) => s.data.notes.find((n) => n.id === noteId));
  const [step, setStep] = useState('');
  const [keep, setKeep] = useState(true);
  const [done, setDone] = useState<{ check?: FollowUp }>();

  const begin = () => attempt(async () => {
    if (note && !note.wayBack && keep && step.trim()) await setWayBack(note.id, step.trim());
    setDone({ check: await startFollowUp(noteId, round) });
  });

  if (!done && !note?.wayBack) {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior="padding">
        <Screen footer={<Button style={{ flex: 1 }} label="I’m on it" onPress={begin} />}>
          <View style={{ flex: 1, justifyContent: 'center', gap: 20 }}>
            <Txt size={38} weight={600} accessibilityRole="header">What is the smallest next step?</Txt>
            <Input multiline maxLength={TEXT_LIMIT} value={step} onChangeText={setStep} accessibilityLabel="Next step" placeholder="Something you can do in two minutes" style={{ minHeight: 80 }} />
            {note && (
              <View style={{ marginHorizontal: -16 }}>
                <Row title="Keep it for next time" detail="Saves it as this note’s way back" right={<Toggle label="Keep it for next time" value={keep} onChange={setKeep} />} />
              </View>
            )}
          </View>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  const { bg, ink, mid } = c.calm;
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: inset.top, paddingBottom: 24 + inset.bottom, paddingHorizontal: 24 }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 14, paddingVertical: 24 }}>
        {!done && <Txt size={17} style={{ color: mid }}>Just this:</Txt>}
        <Txt size={40} weight={600} accessibilityRole="header" style={{ color: ink }}>{done ? 'Good. Put the phone down.' : note?.wayBack}</Txt>
        {done && <Txt size={18} style={{ color: mid }}>{done.check ? `One quick check at ${clock(done.check.at)}.` : 'Your normal reminders carry on.'}</Txt>}
      </ScrollView>
      <Pressable
        accessibilityRole="button" onPress={done ? leave : begin}
        style={({ pressed }) => ({ minHeight: 76, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? 'transparent' : ink, opacity: pressed ? 0.75 : 1 })}
      >
        <Txt size={19} weight={600} style={{ color: done ? ink : bg }}>{done ? 'Close' : 'I’m on it'}</Txt>
      </Pressable>
    </View>
  );
}
