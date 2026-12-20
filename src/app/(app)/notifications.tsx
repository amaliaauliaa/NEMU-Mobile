// MODULE 6 - Pusat Notifikasi NEMU:
// Local & Scheduled Notifications + Push Token Registration + Remote Push Testing
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  cancelSpecificReminder,
  clearAllReminders,
  registerForPushNotificationsAsync,
  scheduleDailyReminder,
  scheduleDelayedNotification,
  scheduleInstantNotification,
} from "../../lib/notificationService";

export default function NotificationsScreen() {
  const [lastNotificationId, setLastNotificationId] = useState<string | null>(
    null,
  );
  const [localStatus, setLocalStatus] = useState("Belum ada jadwal aktif.");

  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [tokenStatus, setTokenStatus] = useState(
    "Tekan tombol di bawah untuk mendaftarkan perangkat.",
  );
  const [loadingToken, setLoadingToken] = useState(false);

  const onInstant = async () => {
    try {
      const id = await scheduleInstantNotification(
        "Laporan Baru di NEMU",
        "Ada barang ditemukan di sekitar GKB 2. Ketuk untuk lihat!",
        { screen: "/" },
      );
      setLastNotificationId(id);
      setLocalStatus(`Notifikasi instan terkirim (ID: ${id})`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setLocalStatus(`Gagal: ${msg}`);
      Alert.alert("Gagal", msg);
    }
  };

  const onDelayed = async () => {
    try {
      const id = await scheduleDelayedNotification(
        5,
        "Pengingat NEMU (5 Detik)",
        "Jangan lupa cek atau laporkan barang hilang hari ini.",
        { screen: "/lapor" },
      );
      setLastNotificationId(id);
      setLocalStatus(`Terjadwal 5 detik lagi (ID: ${id})`);
      Alert.alert(
        "Terjadwal",
        "Notifikasi akan muncul dalam 5 detik. Ketuk notifikasi untuk langsung ke halaman Lapor.",
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setLocalStatus(`Gagal: ${msg}`);
      Alert.alert("Gagal", msg);
    }
  };

  const onDaily = async () => {
    try {
      const id = await scheduleDailyReminder(
        8,
        0,
        "Pengingat Harian NEMU",
        "Cek update barang hilang & ditemukan di kampus UMM hari ini!",
        { screen: "/" },
      );
      setLastNotificationId(id);
      setLocalStatus(`Alarm harian jam 08:00 aktif (ID: ${id})`);
      Alert.alert(
        "Pengingat Harian Aktif",
        "Notifikasi dijadwalkan berulang setiap hari pukul 08:00.",
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setLocalStatus(`Gagal: ${msg}`);
      Alert.alert("Gagal", msg);
    }
  };

  const onCancelSpecific = async () => {
    if (!lastNotificationId) {
      Alert.alert("Info", "Belum ada ID notifikasi terjadwal untuk dibatalkan.");
      return;
    }
    try {
      await cancelSpecificReminder(lastNotificationId);
      setLocalStatus(`Jadwal ${lastNotificationId} dibatalkan.`);
      setLastNotificationId(null);
      Alert.alert("Dibatalkan", "Notifikasi terjadwal terakhir berhasil dibatalkan.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert("Gagal", msg);
    }
  };

  const onClearAll = async () => {
    try {
      await clearAllReminders();
      setLastNotificationId(null);
      setLocalStatus("Semua jadwal & tray notifikasi dibersihkan.");
      Alert.alert("Dibresihkan", "Semua pengingat notifikasi telah dihapus.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert("Gagal", msg);
    }
  };

  const onRegisterPush = async () => {
    if (loadingToken) return;
    setLoadingToken(true);
    setTokenStatus("Meminta izin & mengambil ExponentPushToken...");
    try {
      const res = await registerForPushNotificationsAsync();
      if (res.token) {
        setExpoPushToken(res.token);
        setTokenStatus("Perangkat terdaftar! Token siap diuji.");
      } else {
        setExpoPushToken(null);
        setTokenStatus(res.error ?? "Gagal mendapatkan push token.");
      }
    } finally {
      setLoadingToken(false);
    }
  };

  const onCopyToken = async () => {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    Alert.alert("Disalin", "ExponentPushToken berhasil disalin ke clipboard.");
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      contentContainerStyle={styles.scroll}
    >
      {/* BAGIAN 1: LOCAL & SCHEDULED NOTIFICATIONS */}
      <View style={styles.card}>
        <Text style={styles.badge}>LOCAL & SCHEDULED NOTIFICATIONS</Text>
        <Text style={styles.title}>Notifikasi Lokal & Terjadwal</Text>
        <Text style={styles.subtitle}>
          Uji notifikasi offline instan, jeda 5 detik, pengingat harian, dan
          pembatalan jadwal.
        </Text>

        <Pressable style={[styles.btn, styles.primaryBtn]} onPress={onInstant}>
          <Text style={styles.primaryText}>Kirim Notifikasi Instan</Text>
        </Pressable>

        <Pressable style={[styles.btn, styles.accentBtn]} onPress={onDelayed}>
          <Text style={styles.primaryText}>
            Jadwalkan 5 Detik (Route ke /lapor)
          </Text>
        </Pressable>

        <Pressable style={[styles.btn, styles.secondaryBtn]} onPress={onDaily}>
          <Text style={styles.secondaryText}>
            Jadwalkan Pengingat Harian (08:00)
          </Text>
        </Pressable>

        <View style={styles.rowBtns}>
          <Pressable
            style={[
              styles.btn,
              styles.dangerBtn,
              styles.halfBtn,
              !lastNotificationId && styles.disabledBtn,
            ]}
            onPress={onCancelSpecific}
            disabled={!lastNotificationId}
          >
            <Text style={styles.dangerText}>Batalkan Terakhir</Text>
          </Pressable>

          <Pressable
            style={[styles.btn, styles.dangerBtn, styles.halfBtn]}
            onPress={onClearAll}
          >
            <Text style={styles.dangerText}>Hapus Semua</Text>
          </Pressable>
        </View>

        <View style={styles.statusBox}>
          <Text style={styles.statusText}>{localStatus}</Text>
          {lastNotificationId && (
            <Text style={styles.monoSmall}>ID: {lastNotificationId}</Text>
          )}
        </View>
      </View>

      {/* BAGIAN 2: PUSH TOKEN REGISTRATION & REMOTE TESTING */}
      <View style={styles.card}>
        <Text style={styles.badge}>REMOTE PUSH & EXPO PUSH SERVICE</Text>
        <Text style={styles.title}>Registrasi Push Token</Text>
        <Text style={styles.subtitle}>
          Dapatkan ExponentPushToken untuk menguji pengiriman notifikasi jarak
          jauh via expo.dev/notifications.
        </Text>

        <Pressable
          style={[
            styles.btn,
            styles.primaryBtn,
            loadingToken && styles.disabledBtn,
          ]}
          onPress={onRegisterPush}
          disabled={loadingToken}
        >
          {loadingToken ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.primaryText}>Daftarkan & Ambil Push Token</Text>
          )}
        </Pressable>

        <View style={styles.statusBox}>
          <Text style={styles.statusText}>{tokenStatus}</Text>
        </View>

        {expoPushToken && (
          <View style={styles.tokenBox}>
            <Text style={styles.tokenLabel}>ExponentPushToken Anda:</Text>
            <Text style={styles.tokenValue} selectable>
              {expoPushToken}
            </Text>
            <Pressable style={styles.copyBtn} onPress={onCopyToken}>
              <Text style={styles.copyText}>Salin Token (Copy)</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.guideBox}>
          <Text style={styles.guideTitle}>Cara Uji Remote Push & Routing:</Text>
          <Text style={styles.guideText}>
            1. Buka https://expo.dev/notifications di browser.{"\n"}
            2. Paste ExponentPushToken Anda.{"\n"}
            3. Isi Data (JSON) misalnya:{"\n"}
            {"   "}
            {`{ "screen": "/lapor" }`} atau {`{ "screen": "/vault" }`}
            {"\n"}
            4. Klik Send Notification, lalu ketuk notifikasi di HP untuk menguji
            in-app routing.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40, gap: 16 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 18,
  },
  badge: {
    color: "#E07B39",
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  title: { fontSize: 19, fontWeight: "700", color: "#111827" },
  subtitle: { color: "#6B7280", fontSize: 13, marginTop: 4, marginBottom: 14 },
  btn: {
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  primaryBtn: { backgroundColor: "#1E3A8A" },
  accentBtn: { backgroundColor: "#E07B39" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  secondaryBtn: { backgroundColor: "#E5E7EB" },
  secondaryText: { color: "#111827", fontWeight: "600", fontSize: 14 },
  dangerBtn: {
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  dangerText: { color: "#B91C1C", fontWeight: "600", fontSize: 13 },
  disabledBtn: { opacity: 0.5 },
  rowBtns: { flexDirection: "row", gap: 8 },
  halfBtn: { flex: 1 },
  statusBox: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    padding: 10,
    marginTop: 4,
  },
  statusText: { color: "#374151", fontSize: 12 },
  monoSmall: {
    color: "#6B7280",
    fontSize: 11,
    marginTop: 4,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  tokenBox: {
    marginTop: 12,
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    padding: 12,
  },
  tokenLabel: { color: "#1E3A8A", fontWeight: "700", fontSize: 12 },
  tokenValue: {
    color: "#111827",
    fontSize: 12,
    marginTop: 4,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  copyBtn: {
    marginTop: 10,
    backgroundColor: "#1E3A8A",
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  copyText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  guideBox: {
    marginTop: 14,
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  guideTitle: {
    fontWeight: "700",
    fontSize: 12,
    color: "#1E293B",
    marginBottom: 4,
  },
  guideText: { color: "#475569", fontSize: 12, lineHeight: 18 },
});
