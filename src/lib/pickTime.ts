import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { toMinutes } from './schedule';

/** Opens the phone's clock and returns "HH:MM". Nothing happens if it is cancelled. */
export const pickTime = (time: string, onPick: (time: string) => void): void => {
  if (Platform.OS === 'web') {
    const typed = globalThis.prompt?.('Time (HH:MM)', time);
    if (typed && /^([01]\d|2[0-3]):[0-5]\d$/.test(typed)) onPick(typed);
    return;
  }
  if (Platform.OS !== 'android') return;
  const value = new Date();
  value.setHours(0, toMinutes(time), 0, 0);
  DateTimePickerAndroid.open({
    mode: 'time', is24Hour: true, value,
    onChange: (event, date) => {
      if (event.type !== 'set' || !date) return;
      onPick(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
    },
  });
};
