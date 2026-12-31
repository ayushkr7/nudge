import { syncReminders } from './notifications';
import { nextFollowUp } from './schedule';
import { update, useStore } from './store';
import { emptyData, type AppData, type FollowUp, type Note, type NoteInput, type ThemeChoice } from './types';

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const change = async (fn: (data: AppData) => AppData): Promise<void> => {
  await update(fn);
  // Scheduling can take a moment, and the screen does not need to wait for it.
  void syncReminders();
};

const editNote = (id: string, patch: Partial<NoteInput>) => (data: AppData): AppData => ({
  ...data,
  notes: data.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n)),
});

export const saveNote = (input: NoteInput, id?: string): Promise<void> => {
  if (id) return change(editNote(id, input));
  const now = new Date().toISOString();
  return change((d) => ({ ...d, notes: [...d.notes, { ...input, id: newId(), createdAt: now, updatedAt: now }] }));
};

export const setActive = (id: string, active: boolean) => change(editNote(id, { active }));
export const setWayBack = (id: string, wayBack: string) => change(editNote(id, { wayBack }));

let undoTimer: ReturnType<typeof setTimeout> | undefined;

export const deleteNote = async (note: Note): Promise<void> => {
  await change((d) => ({
    ...d,
    notes: d.notes.filter((n) => n.id !== note.id),
    followUps: d.followUps.filter((f) => f.noteId !== note.id),
  }));
  clearTimeout(undoTimer);
  useStore.setState({ deleted: note });
  undoTimer = setTimeout(() => useStore.setState({ deleted: undefined }), 8000);
};

export const undoDelete = async (): Promise<void> => {
  const note = useStore.getState().deleted;
  if (!note) return;
  useStore.setState({ deleted: undefined });
  await change((d) => (d.notes.some((n) => n.id === note.id) ? d : { ...d, notes: [...d.notes, note] }));
};

export const hush = (until?: number) =>
  change((d) => ({ ...d, settings: { ...d.settings, hushUntil: until ? new Date(until).toISOString() : undefined } }));

export const setTheme = (theme: ThemeChoice) => update((d) => ({ ...d, settings: { ...d.settings, theme } }));

/** Schedules the check after "I'm on it". Returns it, or undefined when none is due. */
export const startFollowUp = async (noteId: string, round: number): Promise<FollowUp | undefined> => {
  let next: FollowUp | undefined;
  await change((d) => {
    const note = d.notes.find((n) => n.id === noteId);
    next = note && nextFollowUp(note, round, Date.now());
    if (next && d.settings.hushUntil && Date.parse(d.settings.hushUntil) > next.at) next = undefined;
    const others = d.followUps.filter((f) => f.noteId !== noteId);
    return { ...d, followUps: next ? [...others, next] : others };
  });
  return next;
};

export const removeAnswer = (id: string) =>
  update((d) => ({ ...d, answers: d.answers.filter((a) => a.id !== id) }));

export const replaceAll = async (data: AppData): Promise<void> => {
  await change(() => data);
  useStore.setState({ damaged: false });
};
export const eraseAll = () => replaceAll(emptyData());
