import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PantryProvider } from "@/contexts/PantryContext";
import { configureApiClient } from "@/lib/apiBase";
import { AuthProvider, useAuth } from "@/lib/auth";
import { getAuthToken } from "@/lib/authTokenStorage";
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/features";

SplashScreen.preventAutoHideAsync();

configureApiClient();

setAuthTokenGetter(getAuthToken);

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, animation: "fade" }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="verify-email" options={{ headerShown: false }} />
      <Stack.Screen
        name="scan-review"
        options={{
          presentation: "modal",
          title: "Review Items",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="barcode-scan"
        options={{
          presentation: "fullScreenModal",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="activity"
        options={{
          title: "Shopping activity",
          headerShown: true,
        }}
      />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen name="feedback" options={{ headerShown: false }} />
    </Stack>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isGuest, isLoading, user } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem("@grocery_onboarded")
      .then((val) => setOnboarded(val === "true"))
      .catch(() => setOnboarded(false));
  }, []);

  useEffect(() => {
    if (isLoading || onboarded === null) return;
    const first = segments[0];

    if (
      REQUIRE_EMAIL_VERIFICATION &&
      isAuthenticated &&
      user?.emailVerified === false
    ) {
      if (first !== "verify-email") {
        router.replace("/verify-email");
      }
      return;
    }

    const onPublicRoute =
      first === "login" ||
      first === "forgot-password" ||
      first === "onboarding" ||
      first === "verify-email";

    const onAuthBumpPublicRoute =
      first === "login" ||
      first === "forgot-password" ||
      first === "onboarding";

    if (!isAuthenticated && !isGuest && !onPublicRoute) {
      router.replace(onboarded ? "/login" : "/onboarding");
    } else if (isAuthenticated && onAuthBumpPublicRoute) {
      router.replace("/");
    }
    // Guests may open login/onboarding to create an account and can
    // return to the app without losing guest mode.
  }, [isAuthenticated, isGuest, isLoading, segments, router, onboarded, user?.emailVerified]);

  if (isLoading || onboarded === null) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F2EFE6",
        }}
      >
        <ActivityIndicator color="#2D4A1E" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  useEffect(() => {
    configureApiClient();
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <AuthGate>
                  <PantryProvider>
                    <RootLayoutNav />
                  </PantryProvider>
                </AuthGate>
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
