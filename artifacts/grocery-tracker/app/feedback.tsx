import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { boldTheme as D } from "@/constants/colors";
import { getApiBaseUrl } from "@/lib/apiBase";
import { useAuth } from "@/lib/auth";
import { getAuthToken } from "@/lib/authTokenStorage";

const CATEGORIES = [
  { key: "bug", label: "Something broke" },
  { key: "confusing", label: "Confusing" },
  { key: "idea", label: "Idea" },
  { key: "love", label: "Loved it" },
  { key: "other", label: "Other" },
] as const;

type Category = (typeof CATEGORIES)[number]["key"];

/**
 * Tester feedback. Works for guests and signed-in users, sends only
 * what is typed here, and contact email is optional.
 */
export default function FeedbackScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isGuest } = useAuth();
  const [category, setCategory] = useState<Category>("bug");
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (busy) return;
    if (message.trim().length < 3) {
      setError("Please write a short message first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const token = await getAuthToken();
      const res = await fetch(`${getApiBaseUrl()}/api/feedback`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          category,
          ...(rating ? { rating } : {}),
          message: message.trim(),
          ...(contact.trim() ? { contact: contact.trim() } : {}),
          isGuest,
          platform: Platform.OS,
          screen: "feedback",
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          body.error ||
            "Feedback could not be sent right now. Please try again.",
        );
      }
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Feedback could not be sent right now. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: D.cream }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: (Platform.OS === "web" ? 20 : insets.top + 12) },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.back}
      >
        <Feather name="arrow-left" size={20} color={D.inkBlack} />
        <Text style={styles.backTxt}>Back</Text>
      </Pressable>

      <Text style={styles.title}>Tell us how it went</Text>
      <Text style={styles.sub}>
        You are testing an early version. What worked, what broke, and what
        felt confusing all help.
      </Text>

      {sent ? (
        <View style={styles.success}>
          <Feather name="check-circle" size={22} color={D.greenMid} />
          <Text style={styles.successTitle}>Thank you, feedback sent.</Text>
          <Text style={styles.successBody}>
            It goes straight to the Goalcery team. Nothing you typed is shown
            publicly.
          </Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnTxt}>Done</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.label}>What kind of feedback is this?</Text>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c.key}
                onPress={() => setCategory(c.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: category === c.key }}
                style={[
                  styles.chip,
                  category === c.key && styles.chipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.chipTxt,
                    category === c.key && styles.chipTxtSelected,
                  ]}
                >
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Overall, how was it? (optional)</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => setRating(rating === n ? null : n)}
                accessibilityRole="button"
                accessibilityLabel={`Rate ${n} out of 5`}
                style={styles.star}
              >
                <Feather
                  name="star"
                  size={28}
                  color={rating && n <= rating ? D.greenMid : D.creamBorder}
                />
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Your feedback</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Example: scanning my receipt worked, but I could not find how to edit an item."
            placeholderTextColor={D.inkMid}
            multiline
            maxLength={2000}
            style={[styles.input, styles.messageInput]}
            accessibilityLabel="Your feedback"
          />

          <Text style={styles.label}>Email if we may reply (optional)</Text>
          <TextInput
            value={contact}
            onChangeText={setContact}
            placeholder="you@example.com"
            placeholderTextColor={D.inkMid}
            autoCapitalize="none"
            keyboardType="email-address"
            maxLength={254}
            style={styles.input}
            accessibilityLabel="Email if we may reply, optional"
          />
          <Text style={styles.note}>
            Leave it blank to stay anonymous. We only use it to reply about
            this feedback.
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={submit}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Send feedback"
            style={[styles.primaryBtn, busy && { opacity: 0.7 }]}
          >
            {busy ? (
              <ActivityIndicator color={D.cream} />
            ) : (
              <Text style={styles.primaryBtnTxt}>Send feedback</Text>
            )}
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingBottom: 140,
    maxWidth: 560,
    width: "100%",
    alignSelf: "center",
  },
  back: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16 },
  backTxt: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: D.inkBlack },
  title: { fontFamily: "Inter_700Bold", fontSize: 26, color: D.inkBlack },
  sub: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: D.inkMid,
    marginTop: 8,
  },
  label: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    color: D.inkBlack,
    marginTop: 22,
    marginBottom: 10,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: D.creamBorder,
    backgroundColor: D.creamDark,
  },
  chipSelected: { backgroundColor: D.greenMid, borderColor: D.greenMid },
  chipTxt: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: D.inkBlack },
  chipTxtSelected: { color: D.cream },
  stars: { flexDirection: "row", gap: 6 },
  star: { padding: 4 },
  input: {
    borderWidth: 1,
    borderColor: D.creamBorder,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: D.inkBlack,
  },
  messageInput: { minHeight: 120, textAlignVertical: "top" },
  note: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: D.inkMid,
    marginTop: 8,
  },
  error: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
    color: "#9B2C2C",
    marginTop: 16,
  },
  primaryBtn: {
    backgroundColor: D.greenMid,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 24,
  },
  primaryBtnTxt: { fontFamily: "Inter_700Bold", fontSize: 15, color: D.cream },
  success: {
    marginTop: 28,
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: D.creamBorder,
    backgroundColor: D.creamDark,
    gap: 8,
  },
  successTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: D.inkBlack },
  successBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: D.inkMid,
  },
});
