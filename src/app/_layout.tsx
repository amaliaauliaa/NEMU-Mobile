// CODELAB 4 & MODULE 6 - Root layout: AuthProvider + route guard + Notification Listeners
import { Image } from "expo-image";
import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { AuthProvider, useAuth } from "../lib/auth";
import { registerDevicePushToken } from "../lib/notificationService";
import { StoreProvider } from "../lib/store";

function RootGuard() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const pendingScreenRef = useRef<string | null>(null);

  const inAuthGroup = segments[0] === "(auth)";

  // Helper In-App Routing dari payload notifikasi (Module 6 - Codelab 3)
  const routeToMissionScreen = (response: Notifications.NotificationResponse) => {
    const data = response.notification.request.content.data as
      | { screen?: string; itemId?: string }
      | undefined;
    console.log("Notification tapped with payload:", data);

    const target =
      typeof data?.screen === "string" && data.screen.startsWith("/")
        ? data.screen
        : data?.itemId
          ? `/detail/${data.itemId}`
          : "/";

    if (isLoading || !user) {
      // Simpan rute jika auth belum siap (misal saat cold start)
      pendingScreenRef.current = target;
      return;
    }

    router.push(target as never);
  };

  useEffect(() => {
    // RULE 1: masih loading -> jangan redirect
    if (isLoading) return;

    if (!user && !inAuthGroup) {
      // RULE 2: belum login tapi masuk area app -> ke login
      router.replace("/login");
    } else if (user && inAuthGroup) {
      // RULE 3: sudah login tapi masih di halaman login -> ke app
      router.replace("/");
    } else if (user && !inAuthGroup && pendingScreenRef.current) {
      // Eksekusi pending route dari cold-start notification setelah user terautentikasi
      const target = pendingScreenRef.current;
      pendingScreenRef.current = null;
      if (target !== "/") {
        router.push(target as never);
      }
    }
    // RULE 4: logout -> user jadi null -> RULE 2 jalan otomatis
  }, [user, isLoading, inAuthGroup, router]);

  useEffect(() => {
    if (!user || Platform.OS === "web") return;
    registerDevicePushToken().catch((e) =>
      console.warn("Pendaftaran push gagal:", e),
    );
  }, [user?.id]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    // 1. COLD-START HANDLER: App dibuka dari keadaan mati total lewat ketukan notifikasi
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        routeToMissionScreen(response);
      }
    });

    // 2. FOREGROUND ARRIVAL LISTENER: Notifikasi masuk saat app sedang terbuka
    const notificationListener = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log(
          "Foreground notification received:",
          notification.request.content,
        );
      },
    );

    // 3. TRAY TAP RESPONSE LISTENER: User mengetuk banner notifikasi (foreground/background)
    const responseListener =
      Notifications.addNotificationResponseReceivedListener((response) => {
        routeToMissionScreen(response);
      });

    // 4. CLEANUP: Lepas listener saat unmount agar tidak terjadi memory leak
    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, [user, isLoading]);

  // Spinner tampil sampai status user PASTI dan posisi layar sudah benar
  // (mencegah "layout flickering"). Stack tetap dirender agar router siap.
  const ready = !isLoading && (user ? !inAuthGroup : inAuthGroup);

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }} />
      {!ready && (
        <View style={styles.overlay}>
          <View style={styles.logoFrame}>
            <Image
              source={require("../../assets/images/icon.png")}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="Logo NEMU"
            />
          </View>
          <ActivityIndicator
            size="large"
            color="#1E3A8A"
            style={styles.spinner}
          />
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StoreProvider>
        <RootGuard />
      </StoreProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#FDFDFD",
    alignItems: "center",
    justifyContent: "center",
  },
  logoFrame: {
    width: 100,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: 160, height: 160 },
  spinner: { marginTop: 20 },
});
