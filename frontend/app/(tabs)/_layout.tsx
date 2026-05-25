import React from "react";
import { Redirect, Tabs } from "expo-router";
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/auth";
import { useCreateSheet } from "@/src/createSheet";
import { Colors, Type } from "@/src/theme";

export default function TabsLayout() {
  const { user, loading } = useAuth();
  const createSheet = useCreateSheet();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  if (!user) return <Redirect href="/onboarding/landing" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textSubtle,
        tabBarStyle: {
          backgroundColor: Colors.bg,
          borderTopColor: Colors.divider,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { ...Type.label, fontSize: 10, marginTop: 2 },
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      {/* Bottom tabs (in order): For You | Groups | + | Inbox | Profile */}
      <Tabs.Screen
        name="index"
        options={{
          title: "For You",
          tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="groups"
        options={{
          title: "Groups",
          tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={color} size={size} />,
        }}
      />

      {/* + create — opens modal sheet instead of navigating */}
      <Tabs.Screen
        name="create"
        options={{
          title: "",
          tabBarButton: (props) => (
            <Pressable
              {...(props as any)}
              testID="tab-create"
              onPress={(e) => {
                e?.preventDefault?.();
                createSheet.open();
              }}
              style={styles.fabBtn}
              hitSlop={10}
            >
              <View style={styles.fabInner}>
                <Ionicons name="add" size={28} color={Colors.inverse} />
              </View>
            </Pressable>
          ),
          tabBarIcon: () => null,
        }}
      />

      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarIcon: ({ color, size }) => <Ionicons name="notifications-outline" color={color} size={size} />,
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size, focused }) =>
            user.avatar_url ? (
              <View
                style={[
                  styles.avatarRing,
                  { width: 28, height: 28, borderRadius: 14 },
                  focused && { borderColor: Colors.primary, borderWidth: 2 },
                ]}
              >
                <Image
                  source={{ uri: user.avatar_url }}
                  style={{ width: "100%", height: "100%", borderRadius: 999 }}
                />
              </View>
            ) : (
              <Ionicons name="person-circle-outline" color={color} size={size} />
            ),
        }}
      />

      {/* Hidden from tab bar — still routable. Reached via TopPills or deep links. */}
      <Tabs.Screen name="events" options={{ href: null }} />
      <Tabs.Screen name="projects" options={{ href: null }} />
      <Tabs.Screen name="marketplace" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? { cursor: "pointer" as any } : null),
  },
  fabInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -8,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  avatarRing: {
    overflow: "hidden",
    backgroundColor: Colors.bgTint,
    alignItems: "center",
    justifyContent: "center",
  },
});
