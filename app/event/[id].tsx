import { EventMap } from "@/src/components/EventMap";
import { RideCard } from "@/src/components/RideCard";
import { RsvpPicker } from "@/src/components/RsvpPicker";
import { RunWorkout } from "@/src/components/workout/RunWorkout";
import { useAuth } from "@/src/contexts/AuthContext";
import { db } from "@/src/firebase/config";
import { geocodeAddress } from "@/src/firebase/fn";
import { useCarpoolLocations } from "@/src/hooks/useCarpoolLocations";
import { useEvent, useNow } from "@/src/hooks/useEvents";
import { useEventSeries } from "@/src/hooks/useEventSeries";
import { editTarget } from "@/src/lib/eventForm";
import { eventHasPassed } from "@/src/lib/events";
import { useFirstTimeGuide } from "@/src/guides/useFirstTimeGuide";
import { useMembers } from "@/src/hooks/useMembers";
import { useRides } from "@/src/hooks/useRides";
import { useRsvps } from "@/src/hooks/useRsvps";
import { useMarkSeen } from "@/src/activity/track";
import type { RsvpStatus } from "@/src/types";
import { router, useLocalSearchParams } from "expo-router";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import {
  ActivityIndicator,
  Dialog,
  Icon,
  Portal,
  RadioButton,
  Snackbar,
  Text,
} from "react-native-paper";
import { AppButton } from '@/src/components/AppButton';
import { Field } from '@/src/components/Field';
import { FormDialog } from '@/src/components/FormDialog';
import { fullDate, timeOfDay } from '@/src/lib/dates';
import { errorMessage } from '@/src/lib/errors';
import { palette } from '@/src/theme';
import { CardBox, CardRow, SectionHeader, cardStyles } from '@/src/components/Cards';

const details = { fontSize: 14, color: palette.muted };
/** Whose rides these are: a step down from the section headings. */
const rideGroup = { fontSize: 15, fontWeight: "600", color: palette.text } as const;

// pickupMode is 'home', 'custom', or a carpoolLocation ID
function resolveMode(
  pickupAddress: string,
  home: string | undefined,
  carpoolLocations: { id: string; address: string }[],
): string {
  if (home && pickupAddress === home) return "home";
  const match = carpoolLocations.find((l) => l.address === pickupAddress);
  if (match) return match.id;
  return "custom";
}

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { firebaseUser, appUser, isAdmin } = useAuth();
  const { event, loading } = useEvent(id);
  const { rsvps } = useRsvps(id);
  const { rides } = useRides(id);
  const { members } = useMembers();
  const { locations: carpoolLocations } = useCarpoolLocations();
  // The run's screen is where carpool lives, so opening it counts as carpool.
  useMarkSeen('carpool');
  // Admins only: whether a recurring date's series still exists decides where Edit goes.
  const { series, loading: seriesLoading } = useEventSeries(isAdmin ? event?.seriesId : undefined);
  const now = useNow();
  // "How rides work", once, the first time someone opens a run that's still to come.
  const upcoming = !!event && !eventHasPassed(event.startsAt.toMillis(), now);
  useFirstTimeGuide("carpool", upcoming);

  const [rideDialog, setRideDialog] = useState(false);
  const [editingRideId, setEditingRideId] = useState<string | null>(null);
  const [pickupMode, setPickupMode] = useState("home");
  const [customPickup, setCustomPickup] = useState("");
  const [rideBusy, setRideBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [pendingRsvpNo, setPendingRsvpNo] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const myRsvp = useMemo(
    () => rsvps.find((r) => r.uid === firebaseUser?.uid),
    [rsvps, firebaseUser?.uid],
  );
  const myActiveRide = useMemo(
    () =>
      rides.find(
        (r) => r.requesterUid === firebaseUser?.uid && r.status !== "cancelled",
      ),
    [rides, firebaseUser?.uid],
  );
  const iAmDriving = useMemo(
    () =>
      rides.some(
        (r) => r.driverUid === firebaseUser?.uid && r.status !== "cancelled",
      ),
    [rides, firebaseUser?.uid],
  );
  const myDrivingRides = useMemo(
    () =>
      rides.filter(
        (r) => r.driverUid === firebaseUser?.uid && r.status === "matched",
      ),
    [rides, firebaseUser?.uid],
  );
  const visibleRides = useMemo(
    () => rides.filter((r) => r.status !== "cancelled"),
    [rides],
  );

  const nameFor = (uid: string) => {
    const m = members.find((x) => x.uid === uid);
    return m ? `${m.firstName} ${m.lastName}` : "Member";
  };
  const firstNameFor = (uid: string) => {
    const m = members.find((x) => x.uid === uid);
    return m?.firstName ?? "Member";
  };

  const rideGroups = useMemo(() => {
    const unassigned = visibleRides.filter((r) => !r.driverUid);
    const byDriver = new Map<string, typeof visibleRides>();
    for (const r of visibleRides) {
      if (!r.driverUid) continue;
      const arr = byDriver.get(r.driverUid) ?? [];
      arr.push(r);
      byDriver.set(r.driverUid, arr);
    }
    const driverSections = Array.from(byDriver.entries()).map(
      ([uid, items]) => ({
        uid,
        title:
          uid === firebaseUser?.uid
            ? "My Rides"
            : `${firstNameFor(uid)}'s Rides`,
        rides: items,
        isMine: uid === firebaseUser?.uid,
      }),
    );
    driverSections.sort((a, b) => {
      if (a.isMine) return -1;
      if (b.isMine) return 1;
      return a.title.localeCompare(b.title);
    });
    return { unassigned, driverSections };
  }, [visibleRides, members, firebaseUser?.uid]);
  const memberPins = members
    .filter((m) => m.shareLocation && m.addressGeo)
    .map((m) => ({
      uid: m.uid,
      name: `${m.firstName} ${m.lastName}`,
      lat: m.addressGeo!.lat,
      lng: m.addressGeo!.lng,
    }));

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!event || !firebaseUser) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text>Event not found.</Text>
      </View>
    );
  }

  function openRideDialog(rideId?: string) {
    if (rideId) {
      const ride = rides.find((r) => r.id === rideId);
      const currentAddress = ride?.pickup?.address ?? "";
      const mode = resolveMode(
        currentAddress,
        appUser?.address ?? undefined,
        carpoolLocations,
      );
      setPickupMode(mode);
      setCustomPickup(mode === "custom" ? currentAddress : "");
      setEditingRideId(rideId);
    } else {
      setPickupMode(
        appUser?.address ? "home" : (carpoolLocations[0]?.id ?? "custom"),
      );
      setCustomPickup("");
      setEditingRideId(null);
    }
    setRideDialog(true);
  }

  function resolvedPickup(): {
    address: string;
    geo: { lat: number; lng: number } | null;
  } {
    if (pickupMode === "home") {
      return {
        address: appUser?.address ?? "",
        geo: appUser?.addressGeo ?? null,
      };
    }
    if (pickupMode === "custom") {
      return { address: customPickup.trim(), geo: null };
    }
    // carpool location ID
    const loc = carpoolLocations.find((l) => l.id === pickupMode);
    return loc
      ? { address: loc.address, geo: { lat: loc.lat, lng: loc.lng } }
      : { address: "", geo: null };
  }

  async function submitRide() {
    if (!firebaseUser || !event) return;
    const { address: src, geo: cachedGeo } = resolvedPickup();
    if (!src) {
      setSnack("Enter a pickup address or save one in Settings.");
      return;
    }
    setRideBusy(true);
    try {
      let geo = cachedGeo;
      if (!geo) {
        try {
          const res = await geocodeAddress({ address: src });
          geo = { lat: res.data.lat, lng: res.data.lng };
        } catch {
          /* allow without coords */
        }
      }
      const pickup = {
        label: src,
        address: src,
        lat: geo?.lat ?? 0,
        lng: geo?.lng ?? 0,
      };

      try {
        if (editingRideId) {
          await updateDoc(doc(db, "events", event.id, "rides", editingRideId), {
            pickup,
          });
          setSnack("Pickup updated");
        } else {
          await addDoc(collection(db, "events", event.id, "rides"), {
            requesterUid: firebaseUser.uid,
            pickup,
            status: "open",
            createdAt: serverTimestamp(),
          });
          setSnack("Ride requested");
        }
        setRideDialog(false);
      } catch (e: any) {
        setSnack(errorMessage(e, "Couldn’t send that. Check your internet and try again."));
      }
    } finally {
      setRideBusy(false);
    }
  }

  async function writeRsvp(status: RsvpStatus) {
    if (!firebaseUser || !event) return;
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (!myRsvp) payload.attended = false;
    await setDoc(
      doc(db, "events", event.id, "rsvps", firebaseUser.uid),
      payload,
      { merge: true },
    );
  }

  async function setRsvp(status: RsvpStatus) {
    if (!firebaseUser || !event) return;
    if (status === "no" && (myActiveRide || myDrivingRides.length > 0)) {
      setPendingRsvpNo(true);
      return;
    }
    try {
      await writeRsvp(status);
    } catch (e: any) {
      setSnack(errorMessage(e, "Couldn’t save your RSVP. Check your internet and try again."));
    }
  }

  async function confirmRsvpNoCancelRide() {
    if (!event) {
      setPendingRsvpNo(false);
      return;
    }
    try {
      if (myActiveRide) {
        await updateDoc(doc(db, "events", event.id, "rides", myActiveRide.id), {
          status: "cancelled",
        });
      }
      for (const r of myDrivingRides) {
        await updateDoc(doc(db, "events", event.id, "rides", r.id), {
          status: "open",
          driverUid: deleteField(),
          matchedAt: deleteField(),
        });
      }
      await writeRsvp("no");
    } catch (e: any) {
      setSnack(errorMessage(e, "Couldn’t save your RSVP. Check your internet and try again."));
    } finally {
      setPendingRsvpNo(false);
    }
  }

  async function offerRide(rideId: string) {
    if (!firebaseUser || !event) return;
    try {
      await updateDoc(doc(db, "events", event.id, "rides", rideId), {
        status: "matched",
        driverUid: firebaseUser.uid,
        matchedAt: serverTimestamp(),
      });
      setSnack("Ride offered");
    } catch (e: any) {
      setSnack(errorMessage(e, "Couldn’t offer the ride. Check your internet and try again."));
    }
  }

  /** The driver gives one ride back: it's open again for someone else (the requester and admins get a push). */
  async function stopDriving(rideId: string) {
    if (!event) return;
    try {
      await updateDoc(doc(db, "events", event.id, "rides", rideId), {
        status: "open",
        driverUid: deleteField(),
        matchedAt: deleteField(),
      });
      setSnack("Back in Needs a ride for someone else");
    } catch (e: any) {
      setSnack(errorMessage(e, "Couldn’t change the ride. Check your internet and try again."));
    }
  }

  async function cancelRide(rideId: string) {
    if (!event) return;
    try {
      await updateDoc(doc(db, "events", event.id, "rides", rideId), {
        status: "cancelled",
      });
    } catch (e: any) {
      setSnack(errorMessage(e, "Couldn’t cancel the ride. Check your internet and try again."));
    }
  }

  async function deleteEvent() {
    if (!event) return;
    try {
      // One date of a recurring event: mark it skipped first, so the nightly
      // sync doesn't make it again. The series may already be gone.
      if (event.seriesId && event.seriesDate) {
        await updateDoc(doc(db, "eventSeries", event.seriesId), {
          skipDates: arrayUnion(event.seriesDate),
        }).catch((e) => {
          if (e?.code !== "not-found") throw e;
        });
      }
      await deleteDoc(doc(db, "events", event.id));
      router.back();
    } catch (e: any) {
      setSnack(errorMessage(e, "Couldn’t delete the event. Check your internet and try again."));
    }
  }

  async function toggleAttended(uid: string, next: boolean) {
    if (!event) return;
    await setDoc(
      doc(db, "events", event.id, "rsvps", uid),
      { attended: next, updatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  const yesCount = rsvps.filter((r) => r.status === "yes").length;
  // Once an event has started it's read-only: no RSVP, ride or edit changes.
  // Admins can still mark attendance and delete it.
  const passed = eventHasPassed(event.startsAt.toMillis(), now);
  const rsvpWords = { yes: "Going", maybe: "Maybe", no: "Not going" } as const;

  return (
    <ScrollView contentContainerStyle={[cardStyles.content, { paddingBottom: 40 }]}>
      <View>
        <Text variant="headlineSmall">{event.title}</Text>
        <Text style={details}>
          {fullDate(event.startsAt.toDate())} · {timeOfDay(event.startsAt.toDate())}
        </Text>
        <Text style={details}>{event.location?.label}</Text>
        {event.seriesLabel ? (
          <Text style={details}>Repeats: {event.seriesLabel}</Text>
        ) : null}
        {event.description ? (
          <Text style={{ marginTop: 8 }}>{event.description}</Text>
        ) : null}
      </View>

      {event.location?.lat ? (
        <EventMap
          event={event}
          rides={rides}
          memberPins={memberPins}
          carpoolPins={carpoolLocations.map((l) => ({
            id: l.id,
            label: l.label,
            lat: l.lat,
            lng: l.lng,
          }))}
          viewerUid={firebaseUser.uid}
        />
      ) : null}

      <RunWorkout event={event} isAdmin={isAdmin} passed={passed} />

      <SectionHeader title="Your RSVP" />
      {passed ? (
        <Text>
          {myRsvp?.status ? rsvpWords[myRsvp.status] : "You didn’t RSVP"}
          <Text style={{ color: palette.muted }}> · This event has passed.</Text>
        </Text>
      ) : (
        <RsvpPicker value={myRsvp?.status} onChange={setRsvp} />
      )}
      <Text style={cardStyles.muted}>{yesCount} {passed ? "said they’d go" : "going"}</Text>

      <SectionHeader
        title="Rides"
        right={
          !passed && !myActiveRide && !iAmDriving ? (
            <AppButton variant="secondary" onPress={() => openRideDialog()}>
              I need a ride
            </AppButton>
          ) : null
        }
      />

      {visibleRides.length === 0 ? (
        <Text style={cardStyles.muted}>
          {passed ? "No rides were requested." : "No ride requests yet."}
        </Text>
      ) : (
        <>
          {rideGroups.driverSections.map((section) => (
            <View key={section.uid} style={{ gap: 8 }}>
              <Text style={rideGroup} accessibilityRole="header">{section.title}</Text>
              <CardBox>
              {section.rides.map((r, i) => {
                const isOwner = r.requesterUid === firebaseUser.uid;
                return (
                  <RideCard
                    key={r.id}
                    first={i === 0}
                    ride={r}
                    requesterName={nameFor(r.requesterUid)}
                    canOffer={false}
                    isOwner={isOwner}
                    onEdit={isOwner && !passed ? () => openRideDialog(r.id) : undefined}
                    onCancel={
                      (isOwner || isAdmin) && !passed ? () => cancelRide(r.id) : undefined
                    }
                    onStopDriving={
                      !passed && r.status === "matched" && r.driverUid === firebaseUser.uid
                        ? () => stopDriving(r.id)
                        : undefined
                    }
                  />
                );
              })}
              </CardBox>
            </View>
          ))}
          {rideGroups.unassigned.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={rideGroup} accessibilityRole="header">Needs a ride</Text>
              <CardBox>
              {rideGroups.unassigned.map((r, i) => {
                const isOwner = r.requesterUid === firebaseUser.uid;
                const canOffer = !passed && !isOwner && !myActiveRide;
                return (
                  <RideCard
                    key={r.id}
                    first={i === 0}
                    ride={r}
                    requesterName={nameFor(r.requesterUid)}
                    canOffer={canOffer}
                    isOwner={isOwner}
                    onOffer={canOffer ? () => offerRide(r.id) : undefined}
                    onEdit={isOwner && !passed ? () => openRideDialog(r.id) : undefined}
                    onCancel={
                      (isOwner || isAdmin) && !passed ? () => cancelRide(r.id) : undefined
                    }
                  />
                );
              })}
              </CardBox>
            </View>
          )}
        </>
      )}

      {isAdmin && (
        <>
          <SectionHeader title="Attendance" />
          {yesCount > 0 ? (
            <CardBox>
              {rsvps
                .filter((r) => r.status === "yes")
                .map((r, i) => (
                  <CardRow
                    key={r.uid}
                    first={i === 0}
                    title={nameFor(r.uid)}
                    subtitle={r.attended ? "Attended" : "Not marked"}
                    onPress={() => toggleAttended(r.uid, !r.attended)}
                    chevron={null}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!r.attended }}
                    right={
                      <Icon
                        source={r.attended ? "check-circle" : "circle-outline"}
                        color={r.attended ? palette.primary : palette.muted}
                        size={24}
                      />
                    }
                  />
                ))}
            </CardBox>
          ) : (
            <Text style={cardStyles.muted}>No one has said they’re going yet.</Text>
          )}
          {seriesLoading || passed ? null : editTarget(event, !!series) === "series" ? (
            <>
              <AppButton
                variant="secondary"
                icon="pencil"
                onPress={() =>
                  router.push({
                    pathname: "/admin/series/[id]",
                    params: { id: event.seriesId! },
                  })
                }
              >
                Edit recurring event
              </AppButton>
              <Text style={[cardStyles.muted, { marginTop: -4 }]}>
                Changes apply to every upcoming date of “{series?.title}”.
              </Text>
            </>
          ) : (
            <AppButton
              variant="secondary"
              icon="pencil"
              onPress={() =>
                router.push({
                  pathname: "/event/edit/[id]",
                  params: { id: event.id },
                })
              }
            >
              Edit event
            </AppButton>
          )}
          <AppButton
            variant="secondary"
            tone="danger"
            onPress={() => setDeleteConfirm(true)}
          >
            Delete event
          </AppButton>
        </>
      )}

      <Portal>
        <Dialog
          visible={pendingRsvpNo}
          onDismiss={() => setPendingRsvpNo(false)}
        >
          <Dialog.Title>
            {myDrivingRides.length > 0
              ? "Back out of driving?"
              : "Cancel your ride?"}
          </Dialog.Title>
          <Dialog.Content>
            <Text>
              {myDrivingRides.length > 0
                ? `You offered ${myDrivingRides.length === 1 ? "a ride" : `${myDrivingRides.length} rides`} for this event. If you RSVP no, you'll be unmatched and the rider${myDrivingRides.length === 1 ? "" : "s"} and admins will be notified.`
                : "You requested a ride for this event. If you RSVP no, your ride request will be cancelled."}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setPendingRsvpNo(false)}>No</AppButton>
            <AppButton variant="text" onPress={confirmRsvpNoCancelRide} tone="danger">
              Yes
            </AppButton>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={deleteConfirm}
          onDismiss={() => setDeleteConfirm(false)}
        >
          <Dialog.Title>Delete event?</Dialog.Title>
          <Dialog.Content>
            <Text>
              This will permanently delete "{event.title}" and all its data.
              {event.seriesId
                ? " Only this date is removed; the rest of the recurring event stays."
                : ""}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setDeleteConfirm(false)}>Cancel</AppButton>
            <AppButton variant="text" onPress={deleteEvent} tone="danger">
              Delete
            </AppButton>
          </Dialog.Actions>
        </Dialog>

        <FormDialog visible={rideDialog} onDismiss={() => setRideDialog(false)}>
          <Dialog.Title>
            {editingRideId ? "Edit pickup" : "Request a ride"}
          </Dialog.Title>
          <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 4, paddingHorizontal: 24, paddingVertical: 8 }}
            >
              <RadioButton.Group value={pickupMode} onValueChange={setPickupMode}>
                {appUser?.address ? (
                  <RadioButton.Item
                    label={`Home — ${appUser.address}`}
                    value="home"
                    labelNumberOfLines={2}
                  />
                ) : null}
                {carpoolLocations.map((loc) => (
                  <RadioButton.Item
                    key={loc.id}
                    label={`${loc.label} — ${loc.address}`}
                    value={loc.id}
                    labelNumberOfLines={2}
                  />
                ))}
                <RadioButton.Item label="Custom address" value="custom" />
              </RadioButton.Group>
              {pickupMode === "custom" && (
                <Field
                  label="Pickup address"
                  required
                  value={customPickup}
                  onChangeText={setCustomPickup}
                  multiline
                  style={{ marginTop: 4 }}
                />
              )}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <AppButton variant="text" onPress={() => setRideDialog(false)} disabled={rideBusy}>
              Cancel
            </AppButton>
            <AppButton variant="text" onPress={submitRide} loading={rideBusy} disabled={rideBusy || !resolvedPickup().address}>
              {editingRideId ? "Update" : "Request"}
            </AppButton>
          </Dialog.Actions>
        </FormDialog>

        {/* In the Portal so it shows at the bottom of the screen, not of the page. */}
        <Snackbar
          visible={!!snack}
          onDismiss={() => setSnack(null)}
          duration={3000}
        >
          {snack}
        </Snackbar>
      </Portal>
    </ScrollView>
  );
}
