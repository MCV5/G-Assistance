import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { boldTheme as D } from "@/constants/colors";
import { useAuth } from "@/lib/auth";

/**
 * Visible guest state. Renders nothing for signed-in users.
 * Guest list and pantry data stays on this device/browser.
 */
export function GuestBanner() {
  const { isGuest } = useAuth();
  const router = useRouter();
  if (!isGuest) return null;
  return (
    <View style={styles.banner}>
      <Feather name="user" size={16} color={D.greenMid} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Guest mode</Text>
        <Text style={styles.body}>
          Your list and pantry stay on this device. Create an account when
          you want them saved to you.
        </Text>
      </View>
      <Pressable
        onPress={() => router.push("/login")}
        accessibilityRole="button"
        accessibilityLabel="Create an account"
        style={({ pressed }) => [
          styles.btn,
          { opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text style={styles.btnTxt}>Create account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.creamBorder,
    backgroundColor: D.creamDark,
  },
  title: {
    fontFamily: "Inter_700Bold",
    fontSize: 13,
    color: D.inkBlack,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: D.inkMid,
    marginTop: 2,
  },
  btn: {
    backgroundColor: D.greenMid,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  btnTxt: {
    fontFamily: "Inter_700Bold",
    fontSize: 11,
    color: D.cream,
  },
});
