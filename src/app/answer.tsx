import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Screen, Txt } from '../components/ui';
import { clock } from '../lib/format';
import { leave } from '../lib/leave';
import { recordAnswer, type ReminderData } from '../lib/notifications';
import { attempt } from '../lib/report';
import type { AnswerKind } from '../lib/types';

export default function AnswerScreen() {
  const p = useLocalSearchParams<{ reminderId: string; noteId: string; kind: string; text: string; round: string }>();
  const [opened] = useState(Date.now);
  const reminder: ReminderData = {
    reminderId: p.reminderId, noteId: p.noteId, text: p.text, round: Number(p.round) || 0,
    kind: p.kind === 'follow_up' ? 'follow_up' : 'reminder',
  };
  const answer = (kind: AnswerKind) => attempt(async () => {
    await recordAnswer(reminder, kind);
    if (kind === 'drifted') router.replace({ pathname: '/wayback', params: { noteId: p.noteId, round: p.round } });
    else leave();
  });
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
        <Txt size={17} tone="mid">{clock(opened)}</Txt>
        <Txt size={40} weight={600} accessibilityRole="header">{p.text}</Txt>
      </View>
      <View style={{ gap: 12 }}>
        <Button size="large" kind="secondary" label="On track" onPress={() => answer('on_track')} />
        <Button size="large" kind="secondary" label="Drifted" onPress={() => answer('drifted')} />
      </View>
    </Screen>
  );
}
