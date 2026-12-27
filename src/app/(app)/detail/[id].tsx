// CODELAB 5 - UPDATE & DELETE (optimistic UI) - hanya pemilik laporan yang boleh mengubah
// MODUL 5: menampilkan foto, koordinat GPS, dokumen; + salin info (expo-clipboard) & haptics
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useAuth } from "../../../lib/auth";
import { isImageFile } from "../../../lib/storage";
import { fetchLaporanById, Item, Status, useStore, WARNA } from "../../../lib/store";

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const laporanId = Array.isArray(id) ? id[0] : id;
  const { items, updateStatus, deleteItem } = useStore();
  const { user } = useAuth();
  const router = useRouter();
  const listed = items.find((i) => i.id === laporanId);
  const [fetched, setFetched] = useState<Item | null>(null);
  const [loadingItem, setLoadingItem] = useState(!listed && !!laporanId);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!laporanId || listed) return;

    let active = true;
    setLoadingItem(true);
    fetchLaporanById(laporanId)
      .then((row) => {
        if (active) setFetched(row);
      })
      .finally(() => {
        if (active) setLoadingItem(false);
      });

    return () => {
      active = false;
    };
  }, [laporanId, listed]);

  const item = listed ?? fetched;

  const kembali = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  if (!item && loadingItem)
    return (
      <View style={{ padding: 20 }}>
        <ActivityIndicator color="#1E3A8A" />
      </View>
    );

  if (!item)
    return (
      <View style={{ padding: 20 }}>
        <Text>Barang tidak ditemukan.</Text>
        <Pressable onPress={kembali} style={{ marginTop: 12 }}>
          <Text style={{ color: "#1E3A8A", fontWeight: "700" }}>Kembali</Text>
        </Pressable>
      </View>
    );

  // Tombol ubah/hapus hanya untuk pemilik (RLS di server tetap jadi penjaga utama)
  const isOwner = item.userId === user?.id;
  const adaGps = item.latitude !== null && item.longitude !== null;
  const showcaseUrl =
    item.fotoUrl ??
    (isImageFile(item.dokumenNama ?? item.dokumenUrl) ? item.dokumenUrl : null);
  const showDokumenButton = Boolean(item.dokumenUrl) && item.dokumenUrl !== showcaseUrl;

  const hubungi = () => {
    let no = item.kontak.replace(/\D/g, "");
    if (no.startsWith("0")) no = "62" + no.slice(1);
    const teks = encodeURIComponent(
      `Halo ${item.pelapor}, saya melihat laporan "${item.nama}" di NEMU.`,
    );
    Linking.openURL(`https://wa.me/${no}?text=${teks}`).catch(() =>
      setErrorMsg("Gagal membuka WhatsApp."),
    );
  };

  // MODUL 5: buka koordinat di aplikasi peta
  const bukaPeta = () => {
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`,
    ).catch(() => setErrorMsg("Gagal membuka peta."));
  };

  // MODUL 5: buka dokumen yang diunggah
  const bukaDokumen = () => {
    if (!item.dokumenUrl) return;
    Linking.openURL(item.dokumenUrl).catch(() =>
      setErrorMsg("Gagal membuka dokumen."),
    );
  };

  // MODUL 5: expo-clipboard + expo-haptics
  const salin = async () => {
    const baris = [
      `[${item.status}] ${item.nama}`,
      `Kategori: ${item.kategori}`,
      `Lokasi: ${item.lokasi}`,
      adaGps ? `Koordinat: ${item.latitude}, ${item.longitude}` : null,
      `Pelapor: ${item.pelapor}`,
      `Kontak: ${item.kontak}`,
    ].filter(Boolean);
    try {
      await Clipboard.setStringAsync(baris.join("\n"));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg("Gagal menyalin info laporan.");
    }
  };

  const ubahStatus = async (s: Status) => {
    setErrorMsg(null);
    try {
      await updateStatus(item.id, s);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal mengubah status.");
    }
  };

  const hapus = async () => {
    setErrorMsg(null);
    try {
      await deleteItem(item.id);
      kembali();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal menghapus laporan.");
    }
  };

  const row = (k: string, v: string) => (
    <View style={{ flexDirection: "row", marginBottom: 8 }}>
      <Text style={{ width: 100, color: "#6B7280" }}>{k}</Text>
      <Text style={{ flex: 1 }}>{v}</Text>
    </View>
  );
  const opsi: Status[] = ["Hilang", "Ditemukan", "Sudah Kembali"];

  return (
    <ScrollView
      style={{ backgroundColor: "#F9FAFB" }}
      contentContainerStyle={{ padding: 16 }}
    >
      <Stack.Screen options={{ title: item.nama }} />

      {showcaseUrl && (
        <Image
          source={{ uri: showcaseUrl }}
          style={{
            width: "100%",
            height: 220,
            borderRadius: 12,
            marginBottom: 12,
          }}
          contentFit="cover"
        />
      )}

      <Text style={{ fontSize: 22, fontWeight: "700" }}>{item.nama}</Text>
      <Text
        style={{
          color: WARNA[item.status],
          fontWeight: "700",
          marginVertical: 8,
        }}
      >
        {item.status}
      </Text>
      {row("Kategori", item.kategori)}
      {row("Lokasi", item.lokasi)}
      {adaGps &&
        row(
          "Koordinat",
          `${item.latitude!.toFixed(6)}, ${item.longitude!.toFixed(6)}` +
            (item.akurasi != null ? ` (±${Math.round(item.akurasi)} m)` : ""),
        )}
      {row("Tanggal", item.tanggal)}
      {row("Deskripsi", item.deskripsi || "-")}
      {row("Pelapor", item.pelapor)}
      {item.dokumenNama && showDokumenButton && row("Dokumen", item.dokumenNama)}

      {adaGps && (
        <Pressable
          onPress={bukaPeta}
          style={{
            backgroundColor: "#E5E7EB",
            padding: 12,
            borderRadius: 10,
            alignItems: "center",
            marginTop: 8,
          }}
        >
          <Text style={{ fontWeight: "700", color: "#111827" }}>
            Buka di Peta
          </Text>
        </Pressable>
      )}

      {showDokumenButton && (
        <Pressable
          onPress={bukaDokumen}
          style={{
            backgroundColor: "#E5E7EB",
            padding: 12,
            borderRadius: 10,
            alignItems: "center",
            marginTop: 8,
          }}
        >
          <Text style={{ fontWeight: "700", color: "#111827" }}>
            Buka Dokumen
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={hubungi}
        style={{
          backgroundColor: "#16A34A",
          padding: 14,
          borderRadius: 10,
          alignItems: "center",
          marginTop: 16,
        }}
      >
        <Text style={{ color: "#fff", fontWeight: "700" }}>
          Hubungi via WhatsApp
        </Text>
      </Pressable>

      <Pressable
        onPress={salin}
        style={{
          backgroundColor: "#E5E7EB",
          padding: 12,
          borderRadius: 10,
          alignItems: "center",
          marginTop: 8,
        }}
      >
        <Text style={{ fontWeight: "700", color: "#111827" }}>
          {copied ? "Tersalin" : "Salin Info Laporan"}
        </Text>
      </Pressable>

      {isOwner && (
        <>
          <Text style={{ fontWeight: "600", marginTop: 24, marginBottom: 8 }}>
            Ubah Status
          </Text>
          <View style={{ flexDirection: "row" }}>
            {opsi.map((s) => (
              <Pressable
                key={s}
                onPress={() => ubahStatus(s)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 20,
                  marginRight: 8,
                  backgroundColor: item.status === s ? WARNA[s] : "#E5E7EB",
                }}
              >
                <Text
                  style={{
                    color: item.status === s ? "#fff" : "#111",
                    fontSize: 13,
                  }}
                >
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={hapus}
            style={{ marginTop: 20, alignSelf: "flex-start" }}
          >
            <Text style={{ color: "#DC2626", fontWeight: "700" }}>
              Hapus laporan
            </Text>
          </Pressable>
        </>
      )}

      {errorMsg && (
        <Text style={{ color: "#B91C1C", marginTop: 12 }}>{errorMsg}</Text>
      )}

      <Pressable
        onPress={kembali}
        style={{ padding: 14, alignItems: "center", marginTop: 24 }}
      >
        <Text style={{ color: "#1E3A8A", fontWeight: "700" }}>
          Kembali ke Daftar
        </Text>
      </Pressable>
    </ScrollView>
  );
}
