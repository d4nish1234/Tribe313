import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, HelperText, Icon, IconButton, Text } from 'react-native-paper';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { readWorkout } from '@/src/firebase/fn';
import { AppButton } from '@/src/components/AppButton';
import { Field } from '@/src/components/Field';
import { SegmentedToggle } from '@/src/components/SegmentedToggle';
import { PinnedFooter } from '@/src/components/PinnedFooter';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';
import { chooseFiles, choosePhotos, filesProblem, takePhoto, type PickedFile } from '@/src/components/workout/files';
import { exerciseLibrary } from '@/src/benchmark/exercises';
import { WORKOUT_LIMITS, appendRead } from '@/src/lib/workout';
import { getWorkoutDraft, setWorkoutDraft } from '@/src/lib/workoutDraft';
import { errorMessage } from '@/src/lib/errors';
import { palette } from '@/src/theme';

type Mode = 'text' | 'photos';

/**
 * Paste a workout or add photos / PDFs of one, and have it read into a list.
 * Opened from the run's Workout section (`mode`), or from the review screen
 * with `append=1` to add a second read to the list being checked.
 */
export default function AddWorkout() {
  const params = useLocalSearchParams<{ id: string; mode?: Mode; append?: string }>();
  const id = params.id;
  const append = params.append === '1';
  const { isAdmin } = useAuth();

  const [mode, setMode] = useState<Mode>(params.mode === 'photos' ? 'photos' : 'text');
  const [text, setText] = useState('');
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [reading, setReading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Cancel can't stop the request; it just means the answer is ignored.
  // Leaving the screen does the same, so a late answer can't navigate.
  const attempt = useRef(0);
  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text>Coaches only.</Text>
      </View>
    );
  }

  const room = WORKOUT_LIMITS.files - files.length;

  async function add(pick: () => Promise<PickedFile[] | null>) {
    setErr(null);
    setPreparing(true);
    try {
      const got = await pick();
      if (got) setFiles((f) => [...f, ...got].slice(0, WORKOUT_LIMITS.files));
    } catch (e: any) {
      setErr(errorMessage(e, 'Couldn’t add that. Please try again.'));
    } finally {
      setPreparing(false);
    }
  }

  const ready = mode === 'text' ? text.trim().length > 0 : files.length > 0;

  async function read() {
    setErr(null);
    const problem = mode === 'photos' ? filesProblem(files) : null;
    if (problem) return setErr(problem);
    const mine = ++attempt.current;
    setReading(true);
    try {
      const library = exerciseLibrary()
        .all()
        .map((e) => ({ id: e.id, name: e.name, aliases: e.aliases }));
      const res = (
        await readWorkout(
          mode === 'text'
            ? { text: text.trim(), library }
            : { files: files.map((f) => ({ mimeType: f.mimeType, data: f.data })), library },
        )
      ).data;
      if (mine !== attempt.current) return;
      if (res.sections.length === 0) {
        setErr(
          mode === 'text'
            ? 'We couldn’t find any exercises in that text.'
            : 'We couldn’t find any exercises in that. Try a clearer photo, or type it in.',
        );
        return;
      }
      if (append) {
        const current = getWorkoutDraft(id) ?? { sections: [] };
        setWorkoutDraft(id, appendRead(current, res));
        router.back();
      } else {
        setWorkoutDraft(id, res);
        router.replace({ pathname: '/event/workout/[id]', params: { id, from: 'draft' } });
      }
    } catch (e: any) {
      if (mine !== attempt.current) return;
      setErr(readError(e));
    } finally {
      if (mine === attempt.current) setReading(false);
    }
  }

  if (reading) {
    return (
      <View style={[styles.center, { padding: 24, gap: 16 }]}>
        <ActivityIndicator size="large" />
        <Text variant="titleMedium" style={{ fontWeight: '700' }} accessibilityRole="header">
          Reading your workout…
        </Text>
        <Text style={[cardStyles.muted, { fontSize: 15, textAlign: 'center', maxWidth: 300 }]}>
          This usually takes about 10 seconds. You’ll check everything before it’s saved.
        </Text>
        <AppButton
          variant="text"
          onPress={() => {
            attempt.current++;
            setReading(false);
          }}
        >
          Cancel
        </AppButton>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={cardStyles.content}>
        <SegmentedToggle<Mode>
          value={mode}
          onChange={(v) => {
            setErr(null);
            setMode(v);
          }}
          options={[
            { value: 'text', label: 'Text' },
            { value: 'photos', label: 'Photos or files' },
          ]}
        />

        {mode === 'text' ? (
          <>
            <Field
              label="Workout"
              required
              value={text}
              onChangeText={setText}
              multiline
              maxLength={WORKOUT_LIMITS.text}
              style={{ minHeight: 260 }}
              placeholder={'Warm-up\n400 m easy jog\n…'}
            />
            <Text style={cardStyles.muted}>
              Paste it from WhatsApp, Notes or an email. Any layout is fine, and you’ll check the list before it’s
              saved.
            </Text>
          </>
        ) : (
          <>
            {files.length ? (
              <>
                <SectionHeader title={countLabel(files)} />
                <View style={styles.grid}>
                  {files.map((f, i) => (
                    <View key={f.key} style={styles.tile}>
                      {f.mimeType === 'application/pdf' ? (
                        <View style={styles.pdf}>
                          <Icon source="file-pdf-box" size={36} color={palette.primary} />
                          <Text numberOfLines={2} style={styles.pdfName}>
                            {f.name}
                          </Text>
                        </View>
                      ) : (
                        <Image source={{ uri: f.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                      )}
                      <IconButton
                        icon="close"
                        size={16}
                        iconColor="#FFFFFF"
                        containerColor="rgba(26,26,26,0.72)"
                        style={styles.remove}
                        accessibilityLabel={`Remove ${f.mimeType === 'application/pdf' ? f.name : `photo ${i + 1}`}`}
                        onPress={() => setFiles((all) => all.filter((x) => x.key !== f.key))}
                      />
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {preparing ? (
              <View style={{ paddingVertical: 16 }}>
                <ActivityIndicator />
              </View>
            ) : room > 0 ? (
              <CardBox>
                <CardRow
                  first
                  left={<Icon source="camera-outline" size={22} color={palette.primary} />}
                  title="Take a photo"
                  chevron={null}
                  onPress={() => add(takePhoto)}
                />
                <CardRow
                  left={<Icon source="image-multiple-outline" size={22} color={palette.primary} />}
                  title="Choose from photos"
                  chevron={null}
                  onPress={() => add(() => choosePhotos(room))}
                />
                <CardRow
                  left={<Icon source="file-document-outline" size={22} color={palette.primary} />}
                  title="Choose a file (PDF or image)"
                  chevron={null}
                  onPress={() => add(() => chooseFiles(room))}
                />
              </CardBox>
            ) : null}
            <Text style={cardStyles.muted}>
              Up to {WORKOUT_LIMITS.files} photos or files. They’re only used to read the workout, then thrown
              away.
            </Text>
          </>
        )}

        {err ? <HelperText type="error">{err}</HelperText> : null}
      </ScrollView>
      <PinnedFooter>
        <AppButton onPress={read} disabled={!ready || preparing}>
          {mode === 'photos' && files.length ? `Read ${countLabel(files)}` : 'Read workout'}
        </AppButton>
      </PinnedFooter>
    </View>
  );
}

/** The function says what's wrong with what was sent ("Those files are too big together."), so show that. */
function readError(e: unknown): string {
  const { code, message } = (e ?? {}) as { code?: string; message?: string };
  if (code === 'functions/invalid-argument' && message) return message;
  return errorMessage(e, 'Couldn’t read the workout just now. Please try again.');
}

/** "1 photo", "3 photos", "2 files" (any PDF makes them files). */
function countLabel(files: PickedFile[]): string {
  const word = files.some((f) => f.mimeType === 'application/pdf') ? 'file' : 'photo';
  return `${files.length} ${word}${files.length === 1 ? '' : 's'}`;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '31%',
    aspectRatio: 3 / 4,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: palette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border,
  },
  pdf: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 },
  pdfName: { fontSize: 12, textAlign: 'center', color: palette.text },
  remove: { position: 'absolute', top: 0, right: 0, margin: 4 },
});
