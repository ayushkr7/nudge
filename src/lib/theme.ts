import { useColorScheme } from 'react-native';
import { useStore } from './store';

const light = {
  dark: false, bg: '#F6F6F4', card: '#ECECE8', line: '#DADAD5', ink: '#3A3A37', mid: '#61615C', soft: '#DEDED9',
  onInk: '#F3F3F0', edge: '#858580', scrim: 'rgba(58,58,55,0.45)',
  heat: ['#E6E6E1', '#CFCFC9', '#A8A8A2', '#74746F', '#3A3A37'],
  // The full-screen "Way back" moment
  calm: { bg: '#3A3A37', ink: '#F3F3F0', mid: '#C6C6C0' },
};
const dark: typeof light = {
  dark: true, bg: '#262624', card: '#31312F', line: '#40403D', ink: '#E3E3DE', mid: '#AEAEA8', soft: '#434340',
  onInk: '#2A2A28', edge: '#8A8A84', scrim: 'rgba(20,20,19,0.55)',
  heat: ['#343432', '#4C4C49', '#74746F', '#A9A9A3', '#E3E3DE'],
  calm: { bg: '#31312F', ink: '#E3E3DE', mid: '#AEAEA8' },
};

export type Colors = typeof light;

export const useColors = (): Colors => {
  const system = useColorScheme();
  const choice = useStore((s) => s.data.settings.theme);
  return (choice === 'system' ? system : choice) === 'dark' ? dark : light;
};

export const font = { 400: 'Geist_400Regular', 500: 'Geist_500Medium', 600: 'Geist_600SemiBold' } as const;
