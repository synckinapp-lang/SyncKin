import React, { useState } from "react";
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import { api, isCloudinaryConfigured, uploadToCloudinary } from "@/src/api";
import { useAuth } from "@/src/auth";
import { useToast } from "@/src/toast";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function NewEvent() {
  const { user } = useAuth();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [starts, setStarts] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    d.setHours(18, 0, 0, 0);
    return d;
  });
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [format, setFormat] = useState<"in_person" | "online">("in_person");
  const [address, setAddress] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [costType, setCostType] = useState<"free" | "paid">("free");
  const [amount, setAmount] = useState("");
  const [paypal, setPaypal] = useState(user?.paypal_url || "");
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pickCover = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", perm.canAskAgain ? "We need photos access to set a cover image." : "Enable photo access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, aspect: [16, 9] });
    if (!r.canceled && r.assets[0]?.uri) setCoverUri(r.assets[0].uri);
  };

  const submit = async () => {
    if (submitting) return;
    setErr(null);
    if (title.trim().length < 2) { setErr("Add a title."); toast("error", "Add a title."); return; }
    if (format === "in_person" && !address.trim()) { setErr("Add a location address."); toast("error", "Add a location address."); return; }
    if (format === "online" && !meetingUrl.trim()) { setErr("Add a meeting link."); toast("error", "Add a meeting link."); return; }
    if (costType === "paid") {
      const a = parseFloat(amount);
      if (isNaN(a) || a <= 0) { setErr("Set a price greater than 0 for paid events."); toast("error", "Set a price greater than 0."); return; }
      if (!paypal.trim()) { setErr("Paid events need a PayPal link."); toast("error", "Paid events need a PayPal link."); return; }
    }
    setSubmitting(true);
    try {
      let cover_url: string | null = null;
      if (coverUri) {
        if (!isCloudinaryConfigured()) throw new Error("Image uploads not configured.");
        cover_url = await uploadToCloudinary(coverUri, "image");
        toast("success", "Cover image uploaded");
      }
      const created = await api<{ id: string }>("/events", {
        method: "POST",
        body: {
          title: title.trim(),
          description: description.trim(),
          starts_at: starts.toISOString(),
          format,
          location_address: format === "in_person" ? address.trim() : null,
          location_url: format === "online" ? meetingUrl.trim() : null,
          cost_type: costType,
          cost_amount: costType === "paid" ? parseFloat(amount) : 0,
          paypal_url: costType === "paid" ? paypal.trim() : null,
          cover_url,
        },
      });
      toast("success", "Event published");
      router.replace(`/event/${created.id}`);
    } catch (e: any) {
      const msg = e.message || "Could not create event";
      setErr(msg);
      toast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const dateLabel = starts.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const timeLabel = starts.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  return (
    <SafeAreaView style={styles.safe} testID="new-event-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>New event</Text>
          <Pressable testID="event-submit" onPress={submit} disabled={submitting} style={[styles.publishBtn, submitting && { opacity: 0.6 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.publishTxt}>Publish</Text>}
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Pressable testID="event-cover-pick" onPress={pickCover} style={styles.coverPick}>
            {coverUri ? (
              <Image source={{ uri: coverUri }} style={styles.coverImg} />
            ) : (
              <View style={styles.coverPh}>
                <Ionicons name="image-outline" size={32} color={Colors.primary} />
                <Text style={styles.coverPhTxt}>Tap to add a cover image</Text>
              </View>
            )}
          </Pressable>

          <Field label="Title" testID="event-title" value={title} onChangeText={setTitle} placeholder="Pattern Walks in the Park" />
          <Field label="Description" testID="event-description" value={description} onChangeText={setDescription} placeholder="Who's it for? What should people bring?" multiline />

          <Text style={styles.label}>When</Text>
          <View style={styles.row2}>
            <Pressable testID="event-date-btn" onPress={() => setShowDate(true)} style={[styles.dtBtn, { flex: 1 }]}>
              <Ionicons name="calendar-outline" size={16} color={Colors.text} />
              <Text style={styles.dtTxt}>{dateLabel}</Text>
            </Pressable>
            <Pressable testID="event-time-btn" onPress={() => setShowTime(true)} style={styles.dtBtn}>
              <Ionicons name="time-outline" size={16} color={Colors.text} />
              <Text style={styles.dtTxt}>{timeLabel}</Text>
            </Pressable>
          </View>
          {showDate ? (
            <DateTimePicker
              value={starts}
              mode="date"
              minimumDate={new Date()}
              onChange={(_, d) => { setShowDate(Platform.OS === "ios"); if (d) { const nd = new Date(starts); nd.setFullYear(d.getFullYear(), d.getMonth(), d.getDate()); setStarts(nd); } }}
            />
          ) : null}
          {showTime ? (
            <DateTimePicker
              value={starts}
              mode="time"
              onChange={(_, d) => { setShowTime(Platform.OS === "ios"); if (d) { const nd = new Date(starts); nd.setHours(d.getHours(), d.getMinutes(), 0, 0); setStarts(nd); } }}
            />
          ) : null}

          <Text style={styles.label}>Format</Text>
          <View style={styles.segment}>
            <SegBtn label="In-person" icon="location-outline" active={format === "in_person"} onPress={() => setFormat("in_person")} testID="format-inperson" />
            <SegBtn label="Online" icon="globe-outline" active={format === "online"} onPress={() => setFormat("online")} testID="format-online" />
          </View>
          {format === "in_person" ? (
            <Field label="Address" testID="event-address" value={address} onChangeText={setAddress} placeholder="Cafe, park, room number…" />
          ) : (
            <Field label="Meeting link" testID="event-url" value={meetingUrl} onChangeText={setMeetingUrl} placeholder="https://meet.example.com/…" autoCapitalize="none" />
          )}

          <Text style={styles.label}>Cost</Text>
          <View style={styles.segment}>
            <SegBtn label="Free" icon="gift-outline" active={costType === "free"} onPress={() => setCostType("free")} testID="cost-free" />
            <SegBtn label="Paid (PayPal)" icon="cash-outline" active={costType === "paid"} onPress={() => setCostType("paid")} testID="cost-paid" />
          </View>
          {costType === "paid" ? (
            <>
              <Field label="Price (USD)" testID="event-price" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" />
              <Field label="PayPal link" testID="event-paypal" value={paypal} onChangeText={setPaypal} placeholder="https://paypal.me/yourname" autoCapitalize="none" />
              <Text style={styles.hint}>Payments happen externally on PayPal. SyncKin never holds funds.</Text>
            </>
          ) : null}

          {err ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: any) {
  return (
    <View style={{ marginBottom: Spacing.md }}>
      <Text style={fStyles.label}>{props.label}</Text>
      <TextInput {...props} placeholderTextColor={Colors.textSubtle} style={[fStyles.input, props.multiline && { minHeight: 90, textAlignVertical: "top" }]} />
    </View>
  );
}

function SegBtn({ label, icon, active, onPress, testID }: any) {
  return (
    <Pressable onPress={onPress} testID={testID} style={[styles.segBtn, active && styles.segBtnActive]}>
      <Ionicons name={icon} size={16} color={active ? Colors.inverse : Colors.text} />
      <Text style={[styles.segBtnTxt, active && { color: Colors.inverse }]}>{label}</Text>
    </Pressable>
  );
}

const fStyles = StyleSheet.create({
  label: { ...Type.label, color: Colors.textMuted, marginBottom: 6 },
  input: { ...Type.body, color: Colors.text, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  title: { ...Type.h3, color: Colors.text },
  publishBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.pill, minHeight: 36, justifyContent: "center" },
  publishTxt: { ...Type.captionMed, color: Colors.inverse },
  coverPick: { marginBottom: Spacing.md, borderRadius: Radius.md, overflow: "hidden", backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border },
  coverImg: { width: "100%", height: 160 },
  coverPh: { height: 140, alignItems: "center", justifyContent: "center", gap: Spacing.xs },
  coverPhTxt: { ...Type.caption, color: Colors.textMuted },
  label: { ...Type.label, color: Colors.textMuted, marginBottom: 6, marginTop: Spacing.xs },
  row2: { flexDirection: "row", gap: Spacing.sm, marginBottom: Spacing.md },
  dtBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: Spacing.md, paddingVertical: 12, borderRadius: Radius.md, backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border, minHeight: 44 },
  dtTxt: { ...Type.body, color: Colors.text },
  segment: { flexDirection: "row", gap: Spacing.sm, marginBottom: Spacing.md },
  segBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgSoft, minHeight: 44 },
  segBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  segBtnTxt: { ...Type.captionMed, color: Colors.text },
  hint: { ...Type.caption, color: Colors.textMuted, marginTop: -Spacing.sm, marginBottom: Spacing.md },
  err: { ...Type.caption, color: Colors.error, marginTop: Spacing.sm },
});
