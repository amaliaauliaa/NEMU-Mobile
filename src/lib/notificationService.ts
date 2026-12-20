// MODULE 6 - Push Notification Service
// Mengelola Foreground Handler, Local/Scheduled Notifications, Android Channel,
// Permission Gatekeeper, dan Registrasi ExponentPushToken.
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Konfigurasi Foreground Handler di top-level agar notifikasi tetap muncul saat app terbuka
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Memastikan izin notifikasi sudah diberikan oleh user.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === "granted";
}

/**
 * Trigger notifikasi lokal instan (langsung muncul).
 */
export async function scheduleInstantNotification(
  title: string,
  body: string,
  data: Record<string, unknown> = { screen: "/notifications" },
): Promise<string> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: null,
  });
}

/**
 * Trigger notifikasi lokal terjadwal setelah N detik.
 * Mengembalikan notificationId unik untuk keperluan pembatalan.
 */
export async function scheduleDelayedNotification(
  seconds: number,
  title: string,
  body: string,
  data: Record<string, unknown> = { screen: "/notifications" },
): Promise<string> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
    },
  });
}

/**
 * Trigger notifikasi pengingat harian berulang pada jam & menit tertentu.
 */
export async function scheduleDailyReminder(
  hour: number,
  minute: number,
  title: string,
  body: string,
  data: Record<string, unknown> = { screen: "/" },
): Promise<string> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

/**
 * Membatalkan satu notifikasi terjadwal berdasarkan ID uniknya.
 */
export async function cancelSpecificReminder(
  notificationId: string,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * Membatalkan semua jadwal notifikasi & membersihkan tray notifikasi.
 */
export async function clearAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

/**
 * Step 1 & 2 Remote Push: Validasi perangkat fisik & setup Android Notification Channel.
 */
export async function setupDeviceAndChannel(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (Platform.OS === "web") {
    return {
      ok: false,
      reason: "Push notification hanya didukung di Android/iOS.",
    };
  }

  if (!Device.isDevice) {
    return {
      ok: false,
      reason:
        "Harus dijalankan di perangkat fisik (HP asli). Emulator tidak menghasilkan Push Token.",
    };
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "NEMU Notifications",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#1E3A8A",
      sound: "default",
    });
  }

  return { ok: true };
}

/**
 * Step 3 & 4 Remote Push: Minta izin lalu ambil ExponentPushToken.
 */
export async function registerForPushNotificationsAsync(): Promise<{
  token: string | null;
  error?: string;
}> {
  try {
    const setup = await setupDeviceAndChannel();
    if (!setup.ok) {
      return { token: null, error: setup.reason };
    }

    const granted = await ensureNotificationPermission();
    if (!granted) {
      return {
        token: null,
        error: "Izin notifikasi ditolak oleh pengguna.",
      };
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    console.log("Your Device Push Token:", pushTokenData.data);
    return { token: pushTokenData.data };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Gagal mengambil ExponentPushToken.";
    console.error("Failed to obtain push token:", err);
    return { token: null, error: message };
  }
}
