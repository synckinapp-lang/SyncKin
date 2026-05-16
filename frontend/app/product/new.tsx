import React, { useState } from "react";
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api, isCloudinaryConfigured, uploadToCloudinary } from "@/src/api";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

export default function NewProduct() {
  const { store } = useLocalSearchParams<{ store: string }>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pick = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", perm.canAskAgain ? "We need access to your photos to add product images." : "Please enable photo access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.8 });
    if (!r.canceled) {
      const uris = r.assets.map((a) => a.uri);
      setPhotos((cur) => [...cur, ...uris].slice(0, 8));
    }
  };

  const remove = (uri: string) => setPhotos((cur) => cur.filter((p) => p !== uri));

  const submit = async () => {
    setErr(null);
    if (!store) { setErr("Missing store."); return; }
    if (title.trim().length < 1) { setErr("Add a title."); return; }
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum < 0) { setErr("Add a valid price (0 or more)."); return; }

    setSubmitting(true);
    try {
      const uploaded: string[] = [];
      for (const uri of photos) {
        if (uri.startsWith("http")) { uploaded.push(uri); continue; }
        if (!isCloudinaryConfigured()) { throw new Error("Image uploads not configured."); }
        const url = await uploadToCloudinary(uri, "image");
        if (url) uploaded.push(url);
      }
      await api(`/stores/${store}/products`, {
        method: "POST",
        body: {
          title: title.trim(),
          description: description.trim(),
          price: priceNum,
          photos: uploaded,
        },
      });
      router.replace(`/store/${store}`);
    } catch (e: any) {
      setErr(e.message || "Could not create listing");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="new-product-screen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={Colors.text} />
          </Pressable>
          <Text style={styles.title}>New listing</Text>
          <Pressable testID="product-submit" onPress={submit} disabled={submitting} style={[styles.shareBtn, submitting && { opacity: 0.6 }]}>
            {submitting ? <ActivityIndicator color={Colors.inverse} /> : <Text style={styles.shareTxt}>Publish</Text>}
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Photos</Text>
          <View style={styles.photoRow}>
            {photos.map((p, i) => (
              <View key={`${i}-${p}`} style={styles.photoWrap}>
                <Image source={{ uri: p }} style={styles.photoImg} />
                <Pressable onPress={() => remove(p)} style={styles.photoX} hitSlop={6}>
                  <Ionicons name="close-circle" size={20} color={Colors.text} />
                </Pressable>
              </View>
            ))}
            {photos.length < 8 ? (
              <Pressable testID="pick-product-photos" onPress={pick} style={styles.addPhoto}>
                <Ionicons name="add" size={28} color={Colors.primary} />
              </Pressable>
            ) : null}
          </View>

          <Field label="Title" testID="product-title" value={title} onChangeText={setTitle} placeholder="What are you selling?" />
          <Field label="Description" testID="product-description" value={description} onChangeText={setDescription} placeholder="Materials, dimensions, shipping info…" multiline />
          <Field label="Price (USD)" testID="product-price" value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" />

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
      <TextInput
        {...props}
        placeholderTextColor={Colors.textSubtle}
        style={[fStyles.input, props.multiline && { minHeight: 100, textAlignVertical: "top" }]}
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
  shareBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.pill, minHeight: 36, justifyContent: "center" },
  shareTxt: { ...Type.captionMed, color: Colors.inverse },
  label: { ...Type.label, color: Colors.textMuted, marginBottom: 6 },
  photoRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm, marginBottom: Spacing.md },
  photoWrap: { width: 90, height: 90, borderRadius: Radius.md, overflow: "hidden", position: "relative" },
  photoImg: { width: 90, height: 90 },
  photoX: { position: "absolute", top: 4, right: 4, backgroundColor: Colors.bg, borderRadius: 10 },
  addPhoto: { width: 90, height: 90, borderRadius: Radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: Colors.border, backgroundColor: Colors.bgSoft, alignItems: "center", justifyContent: "center" },
  err: { ...Type.caption, color: Colors.error, marginTop: Spacing.sm },
});
