import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, Type } from "@/src/theme";

type ToastKind = "success" | "error" | "info";
type Toast = { id: number; kind: ToastKind; message: string };

const ToastCtx = createContext<((kind: ToastKind, message: string) => void) | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const counter = useRef(0);

  const show = useCallback((kind: ToastKind, message: string) => {
    counter.current += 1;
    setToast({ id: counter.current, kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== "web" }).start();
    const id = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: Platform.OS !== "web" }).start(() => setToast(null));
    }, 2800);
    return () => clearTimeout(id);
  }, [toast, opacity]);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast ? (
        <Animated.View style={[styles.wrap, { opacity }]} pointerEvents="none">
          <View style={[styles.toast, kindStyle[toast.kind]]}>
            <Ionicons name={kindIcon[toast.kind]} size={18} color={Colors.inverse} />
            <Text style={styles.msg}>{toast.message}</Text>
          </View>
        </Animated.View>
      ) : null}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  // Safe no-op when used outside provider (e.g. SSR) — prevents crashes.
  return ctx || ((_: ToastKind, __: string) => {});
}

const kindIcon: Record<ToastKind, any> = {
  success: "checkmark-circle",
  error: "alert-circle",
  info: "information-circle",
};
const kindStyle: Record<ToastKind, any> = {
  success: { backgroundColor: Colors.primary },
  error: { backgroundColor: Colors.accent },
  info: { backgroundColor: Colors.text },
};

const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 60, left: 0, right: 0, alignItems: "center", zIndex: 9999 },
  toast: {
    flexDirection: "row", alignItems: "center", gap: Spacing.sm,
    paddingHorizontal: Spacing.md, paddingVertical: 12,
    borderRadius: Radius.pill, maxWidth: "92%",
    shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  msg: { ...Type.bodyMedium, color: Colors.inverse, flexShrink: 1 },
});
