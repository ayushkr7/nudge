import type { LucideIcon } from 'lucide-react-native';
import { Children, isValidElement, type ReactNode } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, useColors } from '../lib/theme';

interface TxtProps extends TextProps {
  size?: number;
  weight?: 400 | 500 | 600;
  tone?: 'ink' | 'mid';
  style?: StyleProp<TextStyle>;
}

export function Txt({ size = 16, weight = 400, tone = 'ink', style, ...rest }: TxtProps) {
  const c = useColors();
  const base: TextStyle = {
    fontFamily: font[weight], fontSize: size, color: c[tone],
    lineHeight: Math.round(size * (size > 26 ? 1.12 : 1.4)), letterSpacing: size > 26 ? -size * 0.025 : 0,
  };
  return <Text style={[base, style]} {...rest} />;
}

export const Heading = (p: TxtProps) => <Txt accessibilityRole="header" weight={600} size={17} {...p} />;

interface ButtonProps {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  kind?: 'primary' | 'secondary' | 'plain';
  size?: 'normal' | 'large';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, icon: Icon, kind = 'primary', size = 'normal', disabled, style }: ButtonProps) {
  const c = useColors();
  const large = size === 'large';
  const look = disabled
    ? { bg: c.soft, fg: c.mid, line: c.soft }
    : { primary: { bg: c.ink, fg: c.onInk, line: c.ink }, secondary: { bg: c.card, fg: c.ink, line: c.line }, plain: { bg: 'transparent', fg: c.ink, line: 'transparent' } }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { minHeight: large ? 76 : 54, borderRadius: large ? 18 : 12, backgroundColor: look.bg, borderColor: look.line, opacity: pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {Icon && <Icon size={18} color={look.fg} strokeWidth={1.9} />}
      <Txt size={large ? 19 : 15.5} weight={600} style={{ color: look.fg, textAlign: 'center' }}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.icon, pressed && { opacity: 0.5 }]}>
      <Icon size={22} color={c.ink} strokeWidth={1.8} />
    </Pressable>
  );
}

/** A grouped card with a thin line between its rows */
export function Group({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.group, { backgroundColor: c.card, borderColor: c.line }]}>
      {Children.toArray(children).filter(isValidElement).map((child, i) => (
        <View key={child.key ?? i} style={i > 0 && { borderTopWidth: 1, borderTopColor: c.line }}>{child}</View>
      ))}
    </View>
  );
}

interface RowProps { title: string; detail?: string; right?: ReactNode; onPress?: () => void }

export function Row({ title, detail, right, onPress }: RowProps) {
  const content = (
    <>
      <View style={styles.fill}>
        <Txt size={15.5} weight={500}>{title}</Txt>
        {detail && <Txt size={14} tone="mid">{detail}</Txt>}
      </View>
      {right}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} aria-checked={value} onPress={() => onChange(!value)} style={styles.toggleHit}>
      <View style={[styles.toggle, { backgroundColor: value ? c.ink : c.edge, alignItems: value ? 'flex-end' : 'flex-start' }]}>
        <View style={[styles.knob, { backgroundColor: value ? c.onInk : c.card }]} />
      </View>
    </Pressable>
  );
}

interface ChipProps { label: string; selected: boolean; onPress: () => void; accessibilityLabel?: string; grow?: boolean }

export function Chip({ label, selected, onPress, accessibilityLabel, grow }: ChipProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected }} onPress={onPress}
      style={[styles.chip, grow ? styles.grow : { paddingHorizontal: 14 }, { backgroundColor: selected ? c.ink : c.card, borderColor: selected ? c.ink : c.line }]}
    >
      <Txt size={15} weight={500} style={{ color: selected ? c.onInk : c.ink }}>{label}</Txt>
    </Pressable>
  );
}

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return <View style={{ gap: 8 }}><Txt size={14} weight={500} tone="mid">{label}</Txt>{children}</View>;
}

export function Input({ size = 16, style, ...rest }: TextInputProps & { size?: number }) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.mid} cursorColor={c.ink} selectionColor={c.edge} textAlignVertical={rest.multiline ? 'top' : 'center'}
      style={[styles.input, { backgroundColor: c.card, borderColor: c.line, color: c.ink, fontSize: size, fontFamily: font[size > 18 ? 500 : 400] }, style]}
      {...rest}
    />
  );
}

interface ScreenProps { children: ReactNode; header?: ReactNode; footer?: ReactNode; gap?: number; insideTabs?: boolean }

/** Scrolls when needed, and keeps the footer in reach. */
export function Screen({ children, header, footer, gap = 28, insideTabs }: ScreenProps) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const bottom = insideTabs ? 0 : inset.bottom;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top }}>
      {header}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, gap, paddingHorizontal: 20, paddingTop: 12, paddingBottom: footer ? 24 : 28 + bottom }}>
        {children}
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: 14 + bottom }]}>{footer}</View>}
    </View>
  );
}

export function TopBar({ title, icon, label, onPress }: { title: string; icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <View style={styles.topBar}>
      <IconButton icon={icon} label={label} onPress={onPress} />
      <Txt accessibilityRole="header" weight={600}>{title}</Txt>
      <View style={{ width: 48 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  group: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 9 },
  toggleHit: { minHeight: 48, justifyContent: 'center' },
  toggle: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12 },
  chip: { minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  input: { minHeight: 52, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 10 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 4 },
});
