import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api, isCloudinaryConfigured, uploadToCloudinary } from "@/src/api";
import { useAuth } from "@/src/auth";
import { useToast } from "@/src/toast";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Store = {
  id: string;
  name: string;
  bio: string;
  banner_url: string | null;
  paypal_url: string | null;
};

export default function StoreEdit() {
  const { user } = useAuth();
  const toast = useToast();
  const [store, setStore] = useState<Store | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [paypal, setPaypal] = useState("");
  const [bannerUri, setBannerUri] = useState<string | null>(null);
  const [bannerLocal, setBannerLocal] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const mine = await api<Store | null>("/stores/mine");
        if (mine) {
          setStore(mine);
          setName(mine.name);
          setBio(mine.bio);
          setPaypal(mine.paypal_url || "");
          setBannerUri(mine.banner_url);
        } else if (user?.paypal_url) {
          // Prefill new store's PayPal from the user's profile PayPal handle
          setPaypal(user.paypal_url);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const pickBanner = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", perm.canAskAgain ? "We need access to your photos to set the banner." : "Please enable photo access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, aspect: [16, 9] });
    if (!r.canceled && r.assets[0]?.uri) {
      setBannerLocal(r.assets[0].uri);
    }
  };

  const save = async () => {
    setErr(null);
    if (name.trim().length < 2) {
      setErr("Store name must be at least 2 characters.");
      return;
    }
    setSubmitting(true);
    try {
      let banner_url = bannerUri;
      if (bannerLocal) {
        if (!isCloudinaryConfigured()) {
          setErr("Image uploads aren't configured yet.");
          setSubmitting(false);
          return;
        }
        banner_url = await uploadToCloudinary(bannerLocal, "image");
      }
      const payload = {
        name: name.trim(),
        bio: bio.trim(),
        paypal_url: paypal.trim() || null,
        banner_url,
      };
      if (store) {
        await api(`/stores/${store.id}`, { method: "PUT", body: payload });
        router.replace(`/store/${store.id}`);
      } else {
        const created = await api<Store>("/stores", { method: "POST", body: payload });
        router.replace(`/store/${created.id}`);
      }
    } catch (e: any) {
      setErr(e.message || "Could not save store");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 64 }} />
      </SafeAreaView>
    );
  }

  const previewBanner = bannerLocal || bannerUri;

  return (
    <SafeAreaView style={styles.safe} testID="store-edit-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>{store ? "Edit store" : "Open store"}</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Banner</Text>
          <Pressable testID="pick-banner" onPress={pickBanner} style={styles.bannerWrap}>
            {previewBanner ? (
              <Image source={{ uri: previewBanner }} style={styles.bannerImg} />
            ) : (
              <View style={styles.bannerPh}>
                <Ionicons name="image-outline" size={32} color={Colors.primary} />
                <Text style={styles.bannerPhTxt}>Tap to choose a banner image</Text>
              </View>
            )}
          </Pressable>

          <Field label="Store name" testID="store-name" value={name} onChangeText={setName} placeholder="e.g. Aria's Words" />
          <Field label="Bio" testID="store-bio" value={bio} onChangeText={setBio} placeholder="What do you make and sell?" multiline />
          <Field
            label="PayPal link"
            testID="store-paypal"
            value={paypal}
            onChangeText={setPaypal}
            placeholder="https://paypal.me/yourname"
            autoCapitalize="none"
          />
          <Text style={styles.hint}>
            {user?.paypal_url && !store
              ? "Pre-filled from your profile. You can override it for this store."
              : "All payments happen externally on PayPal. SyncKin never holds funds."}
          </Text>

          {err ? <Text style={styles.err}>{err}</Text> : null}

          <Pressable testID="save-store-btn" onPress={save} disabled={submitting} style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.primaryBtnTxt}>{store ? "Save changes" : "Open my store"}</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: any) {
  return (
    <View style={{ marginBottom: Spacing.md }}>
      <Text style={fStyles.label}>{props.label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={Colors.textSubtle}
        style={[fStyles.input, props.multiline && { minHeight: 80, textAlignVertical: "top" }]}
      />
    </View>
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
  label: { ...Type.label, color: Colors.textMuted, marginBottom: 6 },
  bannerWrap: { marginBottom: Spacing.md, borderRadius: Radius.md, overflow: "hidden", backgroundColor: Colors.bgSoft, borderWidth: 1, borderColor: Colors.border },
  bannerImg: { width: "100%", height: 160 },
  bannerPh: { height: 140, alignItems: "center", justifyContent: "center", gap: Spacing.xs },
  bannerPhTxt: { ...Type.caption, color: Colors.textMuted },
  hint: { ...Type.caption, color: Colors.textMuted, marginTop: -4 },
  err: { ...Type.caption, color: Colors.error, marginVertical: Spacing.sm },
  primaryBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: Radius.pill, alignItems: "center", marginTop: Spacing.lg, minHeight: 48, justifyContent: "center" },
  primaryBtnTxt: { ...Type.bodySemi, color: Colors.inverse },
});
