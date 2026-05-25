import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { api } from "@/src/api";
import { useToast } from "@/src/toast";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type Props = { visible: boolean; onClose: () => void };

export function CreateSheet({ visible, onClose }: Props) {
  const toast = useToast();

  const go = async (kind: string) => {
    onClose();
    // small delay so the modal animates out before navigating on web
    await new Promise((r) => setTimeout(r, 80));
    if (kind === "post") return router.push("/create-post");
    if (kind === "video") return router.push({ pathname: "/create-post", params: { kind: "video" } });
    if (kind === "group") return router.push("/group/new");
    if (kind === "event") return router.push("/event/new");
    if (kind === "project") {
      toast("info", "Projects are launching soon — coming next!");
      return;
    }
    if (kind === "listing") {
      try {
        const store = await api<any>("/stores/mine");
        if (store) return router.push({ pathname: "/product/new", params: { store: store.id } });
        toast("info", "Open your storefront first — we'll take you there.");
        return router.push("/store/edit");
      } catch {
        return router.push("/store/edit");
      }
    }
  };

  const ITEMS: { key: string; label: string; sub: string; icon: any; tint?: string }[] = [
    { key: "post", label: "Post", sub: "Share text or a photo on your feed", icon: "create-outline" },
    { key: "video", label: "Video", sub: "Upload a short video clip", icon: "videocam-outline" },
    { key: "group", label: "Group", sub: "Start a private community space", icon: "people-outline" },
    { key: "event", label: "Event", sub: "Host online or in-person", icon: "calendar-outline" },
    { key: "project", label: "Project", sub: "Document something you're building", icon: "rocket-outline" },
    { key: "listing", label: "Listing", sub: "Sell something from your shop", icon: "storefront-outline" },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.backdrop} onPress={onClose} testID="create-sheet-backdrop">
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <SafeAreaView edges={["bottom"]} style={{ width: "100%" }}>
            <View style={styles.handle} />
            <View style={styles.headerRow}>
              <Text style={styles.title}>Create</Text>
              <Pressable onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={22} color={Colors.text} />
              </Pressable>
            </View>
            <View style={styles.grid}>
              {ITEMS.map((it) => (
                <Pressable
                  key={it.key}
                  testID={`create-${it.key}`}
                  onPress={() => go(it.key)}
                  style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
                >
                  <View style={styles.iconWrap}>
                    <Ionicons name={it.icon} size={22} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tileLabel}>{it.label}</Text>
                    <Text style={styles.tileSub}>{it.sub}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Colors.textSubtle} />
                </Pressable>
              ))}
            </View>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 24,
  },
  handle: { alignSelf: "center", width: 44, height: 4, borderRadius: 2, backgroundColor: Colors.border, marginBottom: Spacing.sm },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: Spacing.md },
  title: { ...Type.h2, color: Colors.text },
  grid: { gap: Spacing.sm },
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.bgSoft,
    minHeight: 64,
  },
  iconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight, alignItems: "center", justifyContent: "center" },
  tileLabel: { ...Type.bodySemi, color: Colors.text },
  tileSub: { ...Type.caption, color: Colors.textMuted, marginTop: 2 },
});
