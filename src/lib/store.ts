import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { parseData, tidy } from './data';
import { emptyData, type AppData, type Note } from './types';

const KEY = 'nudge:data';
const DAMAGED_KEY = 'nudge:damaged';

interface State {
  ready: boolean;
  /** Stored data could not be read and was set aside. */
  damaged: boolean;
  data: AppData;
  /** Recently deleted note, while Undo is offered */
  deleted?: Note;
}

export const useStore = create<State>(() => ({ ready: false, damaged: false, data: emptyData() }));

const read = async (): Promise<AppData> => {
  const json = await AsyncStorage.getItem(KEY);
  if (json === null) return emptyData();
  try {
    return parseData(json);
  } catch {
    // Keep the unreadable copy so it is never overwritten.
    await AsyncStorage.setItem(`${DAMAGED_KEY}:${Date.now()}`, json);
    await AsyncStorage.removeItem(KEY);
    useStore.setState({ damaged: true });
    return emptyData();
  }
};

let queue: Promise<unknown> = Promise.resolve();
const inOrder = <T>(work: () => Promise<T>): Promise<T> => {
  const result = queue.then(work);
  queue = result.catch(() => undefined);
  return result;
};

/** Reads from storage each time, because a background task may have written since. */
export const load = (): Promise<AppData> =>
  inOrder(async () => {
    const data = tidy(await read(), Date.now());
    useStore.setState({ data, ready: true });
    return data;
  });

export const update = (change: (data: AppData) => AppData): Promise<AppData> =>
  inOrder(async () => {
    const data = tidy(change(await read()), Date.now());
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
    useStore.setState({ data, ready: true });
    return data;
  });
