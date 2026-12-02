import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, Icon, Snackbar, Text } from 'react-native-paper';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/src/contexts/AuthContext';
import { getVersion, latestVersion } from '@/src/benchmark/registry';
import { useBenchmarkProfile, useBenchmarkSessions, useEntryDraft, type EntryDraft } from '@/src/benchmark/hooks';
import { deleteSession, saveSession } from '@/src/benchmark/data';
import { boxLines, formatDate, formatFeet, formatFtIn, formatValue, fromIsoDate, toIsoDate } from '@/src/benchmark/engine/format';
import { prefillFrom } from '@/src/benchmark/engine/progress';
import { shortDate } from '@/src/benchmark/components/Charts';
import { ExplainProvider, InfoLink, useExplain } from '@/src/benchmark/components/Explain';
import { TestThumb, testExplainContent } from '@/src/benchmark/components/Bits';
import { PickerSheet } from '@/src/benchmark/components/PickerSheet';
import { TimerSheet } from '@/src/benchmark/components/TimerSheet';
import { B, TAP } from '@/src/benchmark/theme';
import type { BenchmarkVersion, Session } from '@/src/benchmark/types';
import { AppButton } from '@/src/components/AppButton';

const NOTE_SEEN_KEY = 'benchmark:testDayNoteSeen';

type Form = EntryDraft;

const emptyForm = (): Form => ({ bodyweight: null, heightIn: null, results: {}, wallSquatFaults: [] });

function formFromSession(s: Session): Form {
  return {
    bodyweight: s.bodyweight,
    heightIn: s.heightIn,
    results: { ...s.results },
    wallSquatFaults: [...(s.wallSquatFaults ?? [])],
  };
}

/** Most recent result for a test, skipping the benchmark being edited. */
function lastResult(sessions: Session[], key: string, skipDate: string | null): number | null {
  for (const s of sessions) {
    if (s.date === skipDate) continue;
    const v = s.results?.[key];
    if (typeof v === 'number') return v;
  }
  return null;
}

export default function EntryScreen() {
  return (
    <ExplainProvider>
      <Entry />
    </ExplainProvider>
  );
}

function Entry() {
  const params = useLocalSearchParams<{ date: string }>();
  const { appUser, firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const insets = useSafeAreaInsets();
  const explain = useExplain();

  const { loading: sLoading, sessions } = useBenchmarkSessions(uid);
  const { loading: pLoading, profile } = useBenchmarkProfile(uid);

  // Which saved benchmark this screen is editing (null = not saved yet).
  const [savedDate, setSavedDate] = useState<string | null>(null);
  const [date, setDate] = useState<string>(params.date === 'new' ? toIsoDate(new Date()) : params.date);
  const [version, setVersion] = useState<number>(latestVersion().version);
  const [form, setForm] = useState<Form>(emptyForm());
  const [saved, setSaved] = useState<Form | null>(null);
  const [ready, setReady] = useState(false);

  const draftKey = savedDate ?? 'new';
  const { loaded: draftLoaded, draft, write: writeDraft, clear: clearDraft } = useEntryDraft(uid, draftKey);

  const [picking, setPicking] = useState<string | null>(null);
  // The test being timed stays set while the sheet animates closed.
  const [timing, setTiming] = useState<string | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(true);
  const [inited, setInited] = useState(false);
  const draftApplied = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(NOTE_SEEN_KEY)
      .then((v) => {
        if (v) setNoteOpen(false);
        else AsyncStorage.setItem(NOTE_SEEN_KEY, '1').catch(() => {});
      })
      .catch(() => {});
  }, []);

  // Initialise once: the saved benchmark for this date (if any), then any device draft on top.
  useEffect(() => {
    if (inited || sLoading || pLoading || !draftLoaded) return;
    const target = params.date === 'new' ? toIsoDate(new Date()) : params.date;
    // "New benchmark" goes back to an unfinished one on this phone first.
    const unfinished = params.date === 'new' && draft !== null;
    const existing = unfinished ? null : (sessions.find((s) => s.date === target) ?? null);
    if (existing) {
      setSavedDate(existing.date);
      setVersion(existing.version);
      const f = formFromSession(existing);
      if (f.heightIn == null) f.heightIn = profile?.heightIn ?? null;
      setForm(f);
      setSaved(formFromSession(existing));
    } else {
      // A new benchmark starts from the last results, each marked "Same as
      // <date>" until it's changed or confirmed. Only the tests you redo change.
      const pre = prefillFrom(sessions, latestVersion());
      const f = emptyForm();
      f.bodyweight = sessions[0]?.bodyweight ?? null;
      f.heightIn = profile?.heightIn ?? null;
      f.results = { ...pre.results };
      f.wallSquatFaults = pre.wallSquatFaults;
      f.carried = pre.from;
      setForm(f);
    }
    setInited(true);
  }, [inited, sLoading, pLoading, draftLoaded, draft, sessions, profile, params.date]);

  // Apply the device draft for this benchmark once it's loaded (after init).
  useEffect(() => {
    if (!inited || draftApplied.current || !draftLoaded) return;
    draftApplied.current = true;
    if (draft) {
      const { date: draftDate, writtenOn: _writtenOn, unsent: _unsent, ...rest } = draft;
      setForm((f) => {
        const results = { ...f.results, ...rest.results };
        // Drafts from before pre-fill have no `carried`: keep a mark only where
        // the draft still holds last time's value.
        const carried =
          rest.carried ??
          Object.fromEntries(
            Object.entries(f.carried ?? {}).filter(([k]) => results[k] === f.results[k]),
          );
        return { ...f, ...rest, results, carried };
      });
      if (draftDate) setDate(draftDate);
      setToast(savedDate ? 'Restored your unsaved results' : 'Picked up where you left off');
    }
    setReady(true);
  }, [inited, draftLoaded, draft, savedDate]);

  const v: BenchmarkVersion | null = getVersion(version);
  const readOnly = !v;

  const update = (patch: Partial<Form>) => {
    setForm((f) => {
      const next = { ...f, ...patch };
      writeDraft({ ...next, date });
      return next;
    });
  };

  // Choosing a value, even the same one, confirms it: it's no longer "same as last time".
  const setResult = (key: string, value: number | null) => {
    // A second number (weight on the bar, reps, …) confirms its test too.
    const test = v?.logOrder.find((k) => v.companion(k)?.key === key) ?? key;
    const { [test]: _confirmed, ...carried } = form.carried ?? {};
    update({ results: { ...form.results, [key]: value }, carried });
  };
  const carried = form.carried ?? {};
  const lane = (v?.lane && form.results[v.lane.key]) || v?.lane?.fallback || 0;

  // Distances entered today were counted in lengths of the lane, so a new
  // lane length scales them. "Same as" results keep last time's distance.
  const changeLane = (next: number) => {
    if (!v?.lane) return;
    const scale = (key: string, test: string) => {
      const x = form.results[key];
      return typeof x === 'number' && !carried[test] ? { [key]: Math.round(((x * next) / lane) * 100) / 100 } : {};
    };
    update({ results: { ...form.results, [v.lane.key]: next, ...scale('sled', 'sled'), ...scale('farmerft', 'farmer') } });
  };

  // What's changed since the last save.
  const changed = useMemo(() => {
    const base = saved ?? emptyForm();
    const resultKeys = (v?.logOrder ?? []).filter(
      (k) => (form.results[k] ?? null) !== (base.results[k] ?? null),
    );
    const newResults = resultKeys.filter((k) => form.results[k] != null && !form.carried?.[k]);
    const other =
      (v?.extraKeys ?? []).some((k) => (form.results[k] ?? null) !== (base.results[k] ?? null)) ||
      form.bodyweight !== base.bodyweight ||
      form.heightIn !== base.heightIn ||
      [...form.wallSquatFaults].sort().join() !== [...base.wallSquatFaults].sort().join() ||
      (savedDate !== null && date !== savedDate);
    return { resultKeys: new Set(resultKeys), newCount: newResults.length, any: resultKeys.length > 0 || other || !saved };
  }, [form, saved, savedDate, date, v]);

  const hasAnyResult = Object.values(form.results).some((x) => typeof x === 'number');
  const dirty = changed.any && (hasAnyResult || saved !== null);
  // A new benchmark needs at least one result entered today: one made only of
  // last time's numbers would show progress that never happened.
  const nothingNew = !saved && changed.newCount === 0;

  const collides = sessions.some((s) => s.date === date && s.date !== savedDate);
  // Why the benchmark can't save yet, or null when it can.
  const blocker = !v
    ? 'This benchmark can’t be changed'
    : nothingNew
      ? 'Enter a result from today'
      : form.bodyweight == null
        ? 'Add your bodyweight to save'
        : typeof form.results.bj === 'number' && form.heightIn == null
          ? 'Add your height to save the broad jump'
          : null;
  const [saveError, setSaveError] = useState(false);
  const deleting = useRef(false);
  // The form as it is now, for a save that finishes after more changes.
  const latest = useRef(form);
  useEffect(() => {
    latest.current = form;
  });

  /**
   * Saves the form as it is now: by Submit for a new benchmark, and by
   * auto-save shortly after each change once it's been submitted. An offline
   * write stays queued on the phone, so it gives up waiting after a few
   * seconds instead of spinning. Says whether the server has it yet.
   */
  const persist = async (f: Form = form, d: string = date): Promise<'landed' | 'queued' | 'failed'> => {
    // A save that lands after Delete would bring the benchmark back.
    if (!uid || !v || f.bodyweight == null || deleting.current) return 'failed';
    const moving = savedDate !== null && d !== savedDate;
    setSaving(true);
    try {
      const write = saveSession({
        uid,
        name: appUser ? `${appUser.firstName} ${appUser.lastName}`.trim() : '',
        session: {
          date: d,
          version,
          bodyweight: f.bodyweight,
          heightIn: f.heightIn,
          results: {
            ...Object.fromEntries(v.logOrder.map((k) => [k, f.results[k] ?? null])),
            ...Object.fromEntries(v.extraKeys.map((k) => [k, f.results[k] ?? null])),
            // A second number goes with its test: saved as shown when left alone
            // (bodyweight, 5 reps, …), and dropped when the test was cleared.
            ...Object.fromEntries(
              v.logOrder.flatMap((k) => {
                const c = v.companion(k);
                if (!c) return [];
                if (typeof f.results[k] !== 'number') return [[c.key, null]];
                return [[c.key, f.results[c.key] ?? c.fallback(f.bodyweight)]];
              }),
            ),
            // The lane as shown, when a lane test was done.
            ...(v.lane && (typeof f.results.sled === 'number' || typeof f.results.farmer === 'number')
              ? { [v.lane.key]: f.results[v.lane.key] ?? v.lane.fallback }
              : {}),
          },
          wallSquatFaults: f.wallSquatFaults,
        },
        previousDate: savedDate,
        isNew: savedDate === null,
        // Only touch the profile height if it was changed here or was never set.
        profileHeightIn:
          f.heightIn != null && (f.heightIn !== (saved?.heightIn ?? null) || profile?.heightIn == null)
            ? f.heightIn
            : undefined,
      });
      // With no signal the write waits in memory, and closing the app loses it,
      // so the phone copy stays until the server has it.
      const landed = await Promise.race([
        write.then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 6000)),
      ]);
      const dropPhoneCopy = () => {
        // Unless something changed while this was saving.
        if (latest.current !== f) return;
        clearDraft(draftKey);
        if (moving || savedDate === null) clearDraft(d);
      };
      if (landed) dropPhoneCopy();
      else write.then(dropPhoneCopy).catch(() => setSaveError(true));
      setSavedDate(d);
      setSaved({ ...f, results: { ...f.results }, wallSquatFaults: [...f.wallSquatFaults] });
      setSaveError(false);
      setToast(landed ? 'Saved ✓' : 'Saved on this phone. It uploads when you have signal.');
      return landed ? 'landed' : 'queued';
    } catch {
      setSaveError(true);
      return 'failed';
    } finally {
      setSaving(false);
    }
  };

  // A new benchmark stays on this phone until it's submitted, so coaches and
  // the leaderboard only ever see finished ones.
  const submitted = savedDate !== null;

  // Auto-save, once submitted: a moment after the last change, unless
  // something blocks it or the date now clashes with another benchmark (that
  // needs a yes first).
  const canAutoSave = submitted && ready && !readOnly && !saving && dirty && !blocker && !collides && !saveError;
  useEffect(() => {
    if (!canAutoSave) return;
    const t = setTimeout(() => void persist(), 700);
    return () => clearTimeout(t);
    // persist reads this render's form and date; it changes every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAutoSave, form, date]);

  // Leaving within that moment still saves.
  const flush = useRef<(() => void) | null>(null);
  useEffect(() => {
    flush.current = canAutoSave ? () => void persist() : null;
  });
  useEffect(() => () => flush.current?.(), []);

  // Tests done today: entered or confirmed, not still "Same as" last time.
  const total = v?.logOrder.length ?? 0;
  const done = (v?.logOrder ?? []).filter((k) => typeof form.results[k] === 'number' && !carried[k]).length;
  const allDone = total > 0 && done === total;

  /** Submit: sends the finished benchmark, then goes back to the Benchmark tab. */
  const submit = async () => {
    const result = await persist();
    if (result === 'failed') return;
    if (result === 'queued') {
      Alert.alert('Submitted', 'It’s saved on this phone and uploads when you have signal.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } else router.back();
  };

  const replaceAndSave = () =>
    Alert.alert(
      'Replace that benchmark?',
      `You already have a benchmark on ${formatDate(date)}. Saving will replace it.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: () => void (submitted ? persist() : submit()) },
      ],
    );

  /** Throws away a benchmark that was never submitted. */
  const discard = () =>
    Alert.alert('Discard this benchmark?', 'The results on this phone will be removed. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          clearDraft('new');
          router.back();
        },
      },
    ]);

  const remove = () => {
    if (!uid || !savedDate) return;
    Alert.alert('Delete this benchmark?', `${formatDate(savedDate)} will be removed. This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          deleting.current = true;
          try {
            await deleteSession(uid, savedDate);
            clearDraft(savedDate);
            router.back();
          } catch (e: any) {
            deleting.current = false;
            Alert.alert('Couldn’t delete', String(e?.message ?? e));
          }
        },
      },
    ]);
  };

  const onDateChange = (iso: string) => {
    if (iso === date) return;
    setDate(iso);
    writeDraft({ ...form, date: iso });
  };

  if (!ready) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Benchmark' }} />
        <ActivityIndicator />
      </View>
    );
  }

  const pickerKey = picking;
  const pickerSpec = pickerKey && v ? v.picker(pickerKey, { results: form.results }) : null;
  const pickingCompanion =
    v && pickerKey ? v.logOrder.map((k) => v.companion(k)).find((c) => c?.key === pickerKey) : null;
  const pickerValue =
    pickerKey === 'bw'
      ? form.bodyweight
      : pickerKey === 'height'
        ? form.heightIn
        : pickerKey === v?.lane?.key
          ? lane
          : pickingCompanion
          ? (form.results[pickingCompanion.key] ?? pickingCompanion.fallback(form.bodyweight))
          : pickerKey
            ? (form.results[pickerKey] ?? null)
            : null;
  const pickerFallback =
    pickerKey && v
      ? pickerKey === 'bw' || pickerKey === 'height'
        ? v.pickerDefault(pickerKey)
        : lastResult(sessions, pickerKey, savedDate) ?? v.pickerDefault(pickerKey)
      : 0;

  return (
    <View style={{ flex: 1, backgroundColor: B.background }}>
      <Stack.Screen
        options={{
          title: formatDate(date),
        }}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}>
        {readOnly ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>This benchmark was saved in a newer version. Update the app to see or edit it.</Text>
          </View>
        ) : null}

        <Pressable style={styles.note} onPress={() => setNoteOpen((o) => !o)} accessibilityRole="button">
          <View style={styles.rowBetween}>
            <Text style={styles.noteTitle}>Benchmark day</Text>
            <Text style={styles.muted}>{noteOpen ? 'Hide' : 'Show'}</Text>
          </View>
          {noteOpen ? (
            <View style={{ gap: 6, marginTop: 6 }}>
              <Text style={styles.bullet}>• Do the tests in any order the gym allows. The list isn’t a set order.</Text>
              <Text style={styles.bullet}>
                • Warm up 10 minutes first: 5 min easy bike or jog, then mobility. Do a few light practice reps before each
                heavy test.
              </Text>
              <Text style={styles.bullet}>• Tap a picture to see how a test is done. Tap a box to enter your result.</Text>
            </View>
          ) : null}
        </Pressable>

        <Text style={styles.group}>Details</Text>
        <View style={styles.card}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>Date</Text>
            {Platform.OS === 'ios' ? (
              <DateTimePicker
                value={fromIsoDate(date)}
                mode="date"
                display="compact"
                maximumDate={new Date()}
                disabled={readOnly}
                onChange={(_, d) => d && onDateChange(toIsoDate(d))}
                accentColor={B.green}
              />
            ) : (
              <Pressable style={styles.box} onPress={() => !readOnly && setShowDate(true)} accessibilityRole="button">
                <Text style={styles.boxText}>{formatDate(date)}</Text>
              </Pressable>
            )}
          </View>
          {showDate && Platform.OS === 'android' ? (
            <DateTimePicker
              value={fromIsoDate(date)}
              mode="date"
              maximumDate={new Date()}
              onChange={(e, d) => {
                setShowDate(false);
                if (e.type === 'set' && d) onDateChange(toIsoDate(d));
              }}
            />
          ) : null}
          <View style={styles.divider} />
          <View style={styles.fieldRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Bodyweight</Text>
              <InfoLink label="Why?" onPress={() => v && explain(v.explainer('bw'))} />
            </View>
            <ResultBox
              text={form.bodyweight != null ? `${form.bodyweight} lb` : null}
              unsaved={form.bodyweight !== (saved?.bodyweight ?? null)}
              onPress={() => !readOnly && setPicking('bw')}
              label="Bodyweight"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.fieldRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Height</Text>
              <InfoLink label="Why?" onPress={() => v && explain(v.explainer('height'))} />
            </View>
            <ResultBox
              text={form.heightIn != null ? formatFtIn(form.heightIn) : null}
              unsaved={form.heightIn !== (saved?.heightIn ?? null)}
              onPress={() => !readOnly && setPicking('height')}
              label="Height"
            />
          </View>
          {v?.lane ? (
            <>
              <View style={styles.divider} />
              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Lane length</Text>
                  <Text style={styles.muted}>For the sled and farmer’s carry, one way</Text>
                </View>
                <ResultBox
                  text={formatFeet(lane)}
                  unsaved={
                    (typeof form.results.sled === 'number' || typeof form.results.farmer === 'number') &&
                    lane !== (saved?.results[v.lane.key] ?? null)
                  }
                  onPress={() => !readOnly && setPicking(v.lane!.key)}
                  label="Lane length"
                />
              </View>
            </>
          ) : null}
        </View>

        {v ? (
          <>
            <View style={[styles.rowBetween, { marginTop: 16 }]}>
              <Text style={styles.group}>Results</Text>
              <InfoLink label="How this works" onPress={() => explain(v.explainer('howlog'))} />
            </View>
            <View style={styles.card}>
              {v.logOrder.map((key, i) => {
                const t = v.tests[key];
                const value = form.results[key] ?? null;
                const sameAs = value != null ? carried[key] : undefined;
                const note = v.entryNote(key, form.bodyweight);
                return (
                  <View key={key}>
                    {i > 0 ? <View style={styles.testDivider} /> : null}
                    <View style={styles.testRow}>
                      <TestThumb
                        testKey={key}
                        label={t.name}
                        onPress={() =>
                          explain(testExplainContent(v, key, { bodyweight: form.bodyweight, heightIn: form.heightIn }))
                        }
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.testName}>{t.name}</Text>
                        {note ? <Text style={styles.muted}>{note}</Text> : null}
                        {v.timer(key) && !readOnly ? (
                          <Pressable
                            onPress={() => {
                              setTiming(key);
                              setTimerOpen(true);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Timer for ${t.name}`}
                            hitSlop={6}
                            style={({ pressed }) => [styles.timerPill, pressed && { backgroundColor: B.greenSoft }]}
                          >
                            <Icon source="timer-outline" size={16} color={B.green} />
                            <Text style={styles.timerText}>Timer</Text>
                          </Pressable>
                        ) : null}
                        {sameAs ? <Text style={styles.sameAs}>Same as {shortDate(sameAs)}</Text> : null}
                      </View>
                      <ResultBox
                        text={value != null ? formatValue(t.input, value) : null}
                        unsaved={changed.resultKeys.has(key) && !sameAs}
                        sameAs={sameAs ? shortDate(sameAs) : undefined}
                        onPress={() => setPicking(key)}
                        label={t.name}
                      />
                    </View>
                    <CompanionRow
                      v={v}
                      testKey={key}
                      form={form}
                      saved={saved}
                      sameAs={sameAs ? shortDate(sameAs) : undefined}
                      onPress={(k) => !readOnly && setPicking(k)}
                    />
                    {key === 'splat' ? (
                      <View style={styles.faults}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.muted}>What stopped you?</Text>
                          <InfoLink label="Why?" onPress={() => explain(v.explainer('faults'))} />
                        </View>
                        <View style={styles.chips}>
                          {Object.entries(v.faults).map(([fk, f]) => {
                            const on = form.wallSquatFaults.includes(fk);
                            return (
                              <Chip
                                key={fk}
                                selected={on}
                                showSelectedCheck
                                onPress={() =>
                                  update({
                                    wallSquatFaults: on
                                      ? form.wallSquatFaults.filter((x) => x !== fk)
                                      : [...form.wallSquatFaults, fk],
                                  })
                                }
                                style={[styles.chip, on && { backgroundColor: B.greenSoft }]}
                                compact
                              >
                                {f.buttonLabel}
                              </Chip>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </>
        ) : null}

        {savedDate ? (
          <AppButton
            variant="secondary"
            icon="trash-can-outline"
            tone="danger"
            style={styles.deleteBtn}
            onPress={remove}
            disabled={saving}
          >
            Delete this benchmark
          </AppButton>
        ) : done > 0 && !readOnly ? (
          <AppButton
            variant="secondary"
            icon="trash-can-outline"
            tone="danger"
            style={styles.deleteBtn}
            onPress={discard}
            disabled={saving}
          >
            Discard this benchmark
          </AppButton>
        ) : null}
      </ScrollView>

      {!readOnly ? (
        <View style={[styles.saveBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.rowBetween}>
            <Text style={styles.progressText}>
              {done === total ? `All ${total} tests done ✓` : `${done} of ${total} tests done`}
            </Text>
            <Text style={styles.muted}>
              {saving
                ? 'Saving…'
                : saveError
                  ? 'Not saved yet'
                  : !submitted
                    ? allDone && blocker
                      ? blocker
                      : 'Kept on this phone'
                    : collides
                      ? ''
                      : blocker && (dirty || nothingNew)
                        ? blocker
                        : saved && !dirty
                          ? 'Saved ✓'
                          : ''}
            </Text>
          </View>
          <View
            style={styles.track}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Tests done"
            accessibilityValue={{ min: 0, max: total, now: done }}
          >
            <View style={[styles.fill, { width: `${total ? (done / total) * 100 : 0}%` }]} />
          </View>
          {!submitted ? (
            <AppButton
              icon="check"
              onPress={() => void (collides ? replaceAndSave() : submit())}
              disabled={saving || !allDone || !!blocker}
              accessibilityHint={allDone ? undefined : 'Finish all the tests to submit'}
            >
              {allDone
                ? collides
                  ? `Submit and replace ${shortDate(date)}`
                  : 'Submit benchmark'
                : `Submit · ${total - done} test${total - done === 1 ? '' : 's'} left`}
            </AppButton>
          ) : collides ? (
            <AppButton onPress={replaceAndSave} disabled={saving}>
              {`Replace the ${shortDate(date)} benchmark`}
            </AppButton>
          ) : saveError ? (
            <AppButton variant="secondary" onPress={() => void persist()} disabled={saving}>
              Try saving again
            </AppButton>
          ) : null}
        </View>
      ) : null}

      <PickerSheet
        spec={pickerSpec}
        visible={!!pickerKey}
        value={pickerValue}
        fallback={pickerFallback}
        clearable={pickerKey !== 'bw' && pickerKey !== 'height'}
        onClose={() => setPicking(null)}
        onDone={(val) => {
          if (pickerKey === 'bw') update({ bodyweight: val });
          else if (pickerKey === 'height') update({ heightIn: val });
          else if (pickerKey === v?.lane?.key && val != null) changeLane(val);
          else if (pickerKey) setResult(pickerKey, val);
          setPicking(null);
        }}
      />

      <TimerSheet
        visible={timerOpen}
        title={timing && v ? v.tests[timing].name : ''}
        timer={timing && v ? v.timer(timing) : null}
        onClose={() => setTimerOpen(false)}
        onResult={(secs) => {
          if (timing) setResult(timing, secs);
          setTimerOpen(false);
        }}
        onEnter={() => {
          setTimerOpen(false);
          // Let the timer sheet close before the picker opens over it.
          setTimeout(() => setPicking(timing), 350);
        }}
      />

      <Snackbar visible={!!toast} onDismiss={() => setToast(null)} duration={2000} style={{ marginBottom: 90 + insets.bottom }}>
        {toast ?? ''}
      </Snackbar>
    </View>
  );
}

/** The second number under a test (weight on the bar, reps, distance), or nothing. */
function CompanionRow({
  v,
  testKey,
  form,
  saved,
  sameAs,
  onPress,
}: {
  v: BenchmarkVersion;
  testKey: string;
  form: Form;
  saved: Form | null;
  sameAs?: string;
  onPress: (key: string) => void;
}) {
  const c = v.companion(testKey);
  if (!c) return null;
  // Only reps and distance come from last time; a weight starts at today's bodyweight.
  if (!c.carries) sameAs = undefined;
  const set = form.results[c.key] ?? null;
  const shown = set ?? c.fallback(form.bodyweight);
  const hint = c.hint(set != null);
  return (
    <View style={styles.subRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.fieldLabel}>{c.label}</Text>
        {hint ? <Text style={styles.muted}>{hint}</Text> : null}
      </View>
      <ResultBox
        text={shown != null ? c.format(shown) : null}
        unsaved={!sameAs && set !== (saved?.results[c.key] ?? null)}
        sameAs={sameAs}
        onPress={() => onPress(c.key)}
        label={`${v.tests[testKey].name}, ${c.label}`}
      />
    </View>
  );
}

function ResultBox({
  text,
  unsaved,
  sameAs,
  onPress,
  label,
}: {
  text: string | null;
  unsaved: boolean;
  /** Still last time's result (that benchmark's short date): shown greyed until changed or confirmed. */
  sameAs?: string;
  onPress: () => void;
  label: string;
}) {
  // A distance shows its metres on a second line, so the box stays narrow.
  const [main, sub] = text ? boxLines(text) : [null, null];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text ?? 'empty'}${sameAs ? `, same as ${sameAs}` : ''}`}
      accessibilityHint={sameAs ? 'Change it, or press Done to keep it' : text ? 'Change result' : 'Add result'}
      style={[styles.box, !text && styles.boxEmpty, sameAs && styles.boxSame, unsaved && text != null && styles.boxUnsaved]}
    >
      <Text style={[styles.boxText, (!text || sameAs) && { color: B.muted, fontWeight: '400' }]}>
        {main ?? 'Tap to add'}
      </Text>
      {sub ? <Text style={styles.boxSub}>{sub}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  deleteBtn: { marginTop: 24, borderColor: B.danger },
  content: { padding: 16, gap: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  notice: { backgroundColor: B.goldSoft, padding: 12, borderRadius: 10 },
  noticeText: { color: B.text },
  note: { backgroundColor: B.greenSoft, borderRadius: 12, padding: 12, minHeight: TAP },
  noteTitle: { fontWeight: '700', color: B.green, fontSize: 16 },
  bullet: { color: B.text, lineHeight: 21 },
  group: { fontSize: 13, fontWeight: '700', color: B.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8 },
  card: { backgroundColor: B.surface, borderRadius: 12, paddingHorizontal: 12 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, gap: 12 },
  fieldLabel: { fontSize: 16, color: B.text, fontWeight: '500' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: B.border },
  // Between tests: darker and thicker than a field divider, so each test reads as its own block.
  testDivider: { height: 1, backgroundColor: B.divider },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: B.green,
    backgroundColor: B.surface,
  },
  timerText: { color: B.green, fontSize: 14, fontWeight: '600' },
  boxSub: { color: B.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  testName: { fontSize: 16, fontWeight: '600', color: B.text },
  muted: { color: B.muted, fontSize: 13 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  box: {
    minWidth: 96,
    minHeight: TAP,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: B.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: B.surface,
  },
  boxEmpty: { borderStyle: 'dashed', borderColor: B.muted },
  boxSame: { backgroundColor: B.background },
  sameAs: { color: B.goldText, fontSize: 13, fontWeight: '600' },
  boxUnsaved: { borderWidth: 2.5, borderColor: B.green },
  boxText: { fontSize: 16, fontWeight: '600', color: B.text, fontVariant: ['tabular-nums'] },
  faults: { paddingBottom: 12, gap: 6 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, paddingLeft: 68 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: B.background },
  progressText: { fontSize: 15, fontWeight: '600', color: B.text },
  track: { height: 8, borderRadius: 4, backgroundColor: B.border, overflow: 'hidden', marginTop: 8, marginBottom: 4 },
  fill: { height: 8, borderRadius: 4, backgroundColor: B.green },
  saveBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: 'rgba(246,246,244,0.96)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: B.border,
  },
});
