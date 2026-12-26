import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";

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

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync("default", {
    name: "NEMU Notifications",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#1E3A8A",
    sound: "default",
  });
}

export async function scheduleInstantNotification(
  title: string,
  body: string,
  data: Record<string, unknown> = { screen: "/notifications" },
): Promise<string> {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  await ensureAndroidChannel();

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

export async function cancelSpecificReminder(
  notificationId: string,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function clearAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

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

  await ensureAndroidChannel();

  return { ok: true };
}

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

export type ReportNotice = {
  laporanId: string;
  nama: string;
  status: string;
  lokasi: string;
  pelapor: string;
  reporterId: string;
};

export function reportNotificationData(laporanId: string): Record<string, unknown> {
  return {
    screen: `/detail/${laporanId}`,
    itemId: laporanId,
  };
}

export function reportSuccessCopy(input: Pick<ReportNotice, "nama" | "status">): {
  judul: string;
  isi: string;
} {
  return {
    judul:
      input.status === "Ditemukan"
        ? "Laporan barang ditemukan terkirim"
        : "Laporan barang hilang terkirim",
    isi: `"${input.nama}" berhasil ditambahkan. Ketuk untuk melihat detail.`,
  };
}

export function reportBroadcastCopy(
  input: Pick<ReportNotice, "nama" | "status" | "lokasi" | "pelapor">,
): { judul: string; isi: string } {
  return {
    judul: input.status === "Ditemukan" ? "Ada barang ditemukan" : "Ada barang hilang",
    isi: `${input.pelapor} melaporkan "${input.nama}" di ${input.lokasi}.`,
  };
}

export async function registerDevicePushToken(): Promise<void> {
  const { token, error } = await registerForPushNotificationsAsync();
  if (!token) {
    if (error) console.warn("Push token tidak tersimpan:", error);
    return;
  }

  const { error: rpcError } = await supabase.rpc("register_push_token", {
    p_token: token,
  });
  if (rpcError) {
    console.warn("Gagal menyimpan push token:", rpcError.message);
  }
}

export async function notifyReportCreated(input: ReportNotice): Promise<void> {
  const success = reportSuccessCopy(input);
  try {
    await scheduleInstantNotification(
      success.judul,
      success.isi,
      reportNotificationData(input.laporanId),
    );
  } catch (e) {
    console.warn("Notifikasi untuk pelapor gagal:", e);
  }

  try {
    const { data, error } = await supabase
      .from("push_tokens")
      .select("token")
      .neq("user_id", input.reporterId);
    if (error) {
      console.warn("Token penerima tidak bisa dibaca:", error.message);
      return;
    }

    const tokens = (data ?? [])
      .map((row) => row.token as string | null)
      .filter(
        (token): token is string =>
          typeof token === "string" && token.startsWith("ExponentPushToken"),
      );
    if (tokens.length === 0) return;

    const broadcast = reportBroadcastCopy(input);
    const messages = tokens.map((to) => ({
      to,
      title: broadcast.judul,
      body: broadcast.isi,
      sound: "default" as const,
      channelId: "default",
      data: reportNotificationData(input.laporanId),
    }));

    for (let index = 0; index < messages.length; index += 100) {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messages.slice(index, index + 100)),
      });
      if (!response.ok) {
        console.warn("Expo push gagal:", response.status, await response.text());
      }
    }
  } catch (e) {
    console.warn("Notifikasi ke pengguna lain gagal:", e);
  }
}
