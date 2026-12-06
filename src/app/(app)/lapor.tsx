/*
=====================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 EXPORT DEFAULT FUNCTION (Lapor)
    2.1 STATE SECTION
        - form dasar (modul sebelumnya)
        - MODUL 5: gps (expo-location), fotoUri (expo-camera), dokumen (expo-document-picker)
    2.2 FUNCTION SECTION
        - ambilLokasi()   -> expo-location        (Codelab 1)
        - pilihDokumen()  -> expo-document-picker (Codelab 2)
        - bukaKamera()    -> pindah ke /camera    (Codelab 3)
        - simpan()        -> upload media + INSERT ke Supabase + haptics
    2.3 MAIN RENDER SECTION
1.3 STYLE CONSTANTS
=====================================================
*/

// 1.1 IMPORTS SECTION
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Chip from "../../components/Chip";
import { useAuth } from "../../lib/auth";
import { MAX_FILE_BYTES, uploadMedia } from "../../lib/storage";
import { KATEGORI, LOKASI, Status, useStore } from "../../lib/store";

// 1.3 STYLE CONSTANTS
const input = {
  backgroundColor: "#fff",
  borderRadius: 10,
  padding: 12,
  borderWidth: 1,
  borderColor: "#D1D5DB",
  marginBottom: 12,
} as const;
const label = { fontWeight: "600", marginBottom: 6 } as const;
const secondaryBtn = {
  backgroundColor: "#E5E7EB",
  paddingVertical: 12,
  paddingHorizontal: 14,
  borderRadius: 10,
  alignItems: "center",
  marginBottom: 8,
} as const;
const secondaryText = { fontWeight: "700", color: "#111827" } as const;
const infoBox = {
  backgroundColor: "#EFF6FF",
  borderColor: "#BFDBFE",
  borderWidth: 1,
  borderRadius: 10,
  padding: 12,
  marginBottom: 12,
} as const;

// 1.2 EXPORT DEFAULT FUNCTION
export default function Lapor() {
  const { addItem } = useStore();
  const { user } = useAuth();
  const router = useRouter();
  // uri foto dikirim balik dari halaman /camera lewat route params
  const { photoUri } = useLocalSearchParams<{ photoUri?: string }>();

  // 2.1 STATE SECTION
  const [status, setStatus] = useState<Status>("Hilang");
  const [nama, setNama] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [kategori, setKategori] = useState(KATEGORI[0]);
  const [lokasi, setLokasi] = useState(LOKASI[0]);
  // Nama pelapor diisi otomatis dari metadata akun (masih bisa diubah)
  const [pelapor, setPelapor] = useState(
    (user?.user_metadata?.nama as string | undefined) ?? "",
  );
  const [kontak, setKontak] = useState("");

  const [subItems, setSubItems] = useState<string[]>([]);
  const [inputSub, setInputSub] = useState("");

  // --- MODUL 5 ---
  const [gps, setGps] = useState<Location.LocationObject | null>(null);
  const [loadingGps, setLoadingGps] = useState(false);
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [dokumen, setDokumen] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const namaRef = useRef<TextInput>(null);
  const deskripsiRef = useRef<TextInput>(null);
  const pelaporRef = useRef<TextInput>(null);
  const kontakRef = useRef<TextInput>(null);

  useEffect(() => {
    namaRef.current?.focus();
  }, []);

  // Saat kembali dari kamera, simpan uri foto ke state
  useEffect(() => {
    if (photoUri) setFotoUri(photoUri);
  }, [photoUri]);

  // 2.2 FUNCTION SECTION
  const tambahSubItem = () => {
    if (inputSub.trim()) {
      setSubItems([...subItems, inputSub.trim()]);
      setInputSub("");
    }
  };

  const batal = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  // CODELAB 1 - expo-location
  // Alur: minta permission -> cek status -> ambil posisi -> simpan ke state
  const ambilLokasi = async () => {
    setErrorMsg(null);
    setLoadingGps(true);
    try {
      const { status: izin } =
        await Location.requestForegroundPermissionsAsync();
      if (izin !== "granted") {
        setErrorMsg(
          "Izin lokasi ditolak. Aktifkan lewat Pengaturan perangkat.",
        );
        return;
      }
      const posisi = await Location.getCurrentPositionAsync({});
      setGps(posisi);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal mengambil lokasi.");
    } finally {
      setLoadingGps(false);
    }
  };

  // CODELAB 2 - expo-document-picker (tanpa permission)
  // Alur: buka picker -> kalau tidak dibatalkan, ambil assets[0] -> simpan ke state
  const pilihDokumen = async () => {
    setErrorMsg(null);
    const result = await DocumentPicker.getDocumentAsync({ multiple: false });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_FILE_BYTES) {
      setErrorMsg("Ukuran dokumen maksimal 5 MB.");
      return;
    }
    setDokumen(asset);
  };

  // CODELAB 3 - expo-camera (layar kamera ada di /camera)
  const bukaKamera = () => router.push("/camera");

  const simpan = async () => {
    if (saving) return; // cegah double submit

    if (
      !nama.trim() ||
      !pelapor.trim() ||
      kontak.replace(/\D/g, "").length < 9
    ) {
      setErrorMsg("Isi nama barang, nama kamu, dan nomor WhatsApp yang valid.");
      return;
    }

    const deskripsiLengkap =
      subItems.length > 0
        ? `${deskripsi.trim()}\n\nDetail Bawaan:\n- ${subItems.join("\n- ")}`
        : deskripsi.trim();

    setSaving(true);
    setErrorMsg(null);
    try {
      if (!user) throw new Error("Kamu belum masuk.");

      // 1. Upload foto (kalau ada)
      let fotoUrl: string | null = null;
      if (fotoUri) {
        fotoUrl = await uploadMedia(fotoUri, user.id, "foto.jpg", "image/jpeg");
      }

      // 2. Upload dokumen (kalau ada)
      let dokumenUrl: string | null = null;
      let dokumenNama: string | null = null;
      if (dokumen) {
        dokumenUrl = await uploadMedia(
          dokumen.uri,
          user.id,
          dokumen.name,
          dokumen.mimeType ?? "application/octet-stream",
        );
        dokumenNama = dokumen.name;
      }

      // 3. INSERT laporan
      const id = await addItem({
        nama: nama.trim(),
        deskripsi: deskripsiLengkap,
        kategori,
        lokasi,
        status,
        kontak: kontak.trim(),
        pelapor: pelapor.trim(),
        latitude: gps?.coords.latitude ?? null,
        longitude: gps?.coords.longitude ?? null,
        akurasi: gps?.coords.accuracy ?? null,
        fotoUrl,
        dokumenUrl,
        dokumenNama,
      });

      // expo-haptics: getaran sukses
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      router.replace(`/detail/${id}`);
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      setErrorMsg(e instanceof Error ? e.message : "Gagal mengirim laporan.");
    } finally {
      setSaving(false);
    }
  };

  // 2.3 MAIN RENDER SECTION
  return (
    <ScrollView
      style={{ backgroundColor: "#F9FAFB" }}
      contentContainerStyle={{ padding: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={label}>Jenis Laporan</Text>
      <View style={{ flexDirection: "row" }}>
        <Chip
          label="Kehilangan"
          active={status === "Hilang"}
          onPress={() => setStatus("Hilang")}
        />
        <Chip
          label="Menemukan"
          active={status === "Ditemukan"}
          onPress={() => setStatus("Ditemukan")}
        />
      </View>

      <Text style={label}>Nama Barang</Text>
      <TextInput
        ref={namaRef}
        style={input}
        value={nama}
        onChangeText={setNama}
        placeholder="cth: Dompet hitam"
        returnKeyType="next"
        onSubmitEditing={() => deskripsiRef.current?.focus()}
      />

      <Text style={label}>Deskripsi</Text>
      <TextInput
        ref={deskripsiRef}
        style={[input, { height: 90, textAlignVertical: "top" }]}
        multiline
        value={deskripsi}
        onChangeText={setDeskripsi}
        placeholder="Ciri-ciri barang"
      />

      <Text style={label}>Isi Detail Barang Bawaan (Sub-Form)</Text>
      <View style={{ flexDirection: "row", marginBottom: 12 }}>
        <TextInput
          style={[input, { flex: 1, marginRight: 8, marginBottom: 0 }]}
          placeholder="Contoh: Kartu ATM, SIM"
          value={inputSub}
          onChangeText={setInputSub}
        />
        <Pressable
          onPress={tambahSubItem}
          style={{
            backgroundColor: "#1E3A8A",
            paddingHorizontal: 16,
            justifyContent: "center",
            borderRadius: 10,
            height: 48,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>+ Tambah</Text>
        </Pressable>
      </View>

      {subItems.map((item, index) => (
        <Text
          key={index}
          style={{ color: "#374151", marginLeft: 8, marginBottom: 4 }}
        >
          • {item}
        </Text>
      ))}

      <Text style={[label, { marginTop: 12 }]}>Kategori</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {KATEGORI.map((k) => (
          <Chip
            key={k}
            label={k}
            active={kategori === k}
            onPress={() => setKategori(k)}
          />
        ))}
      </View>

      <Text style={label}>Lokasi</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {LOKASI.map((l) => (
          <Chip
            key={l}
            label={l}
            active={lokasi === l}
            onPress={() => setLokasi(l)}
          />
        ))}
      </View>

      {/* ---------- MODUL 5: LOKASI GPS (expo-location) ---------- */}
      <Text style={[label, { marginTop: 12 }]}>Koordinat GPS (opsional)</Text>
      <Pressable
        style={secondaryBtn}
        onPress={ambilLokasi}
        disabled={loadingGps}
      >
        {loadingGps ? (
          <ActivityIndicator color="#1E3A8A" />
        ) : (
          <Text style={secondaryText}>
            {gps ? "Perbarui Lokasi Saya" : "Ambil Lokasi Saya"}
          </Text>
        )}
      </Pressable>
      {gps && (
        <View style={infoBox}>
          <Text style={{ color: "#6B7280", fontSize: 12 }}>Latitude</Text>
          <Text style={{ fontWeight: "700" }}>{gps.coords.latitude}</Text>
          <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 6 }}>
            Longitude
          </Text>
          <Text style={{ fontWeight: "700" }}>{gps.coords.longitude}</Text>
          <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 6 }}>
            Akurasi
          </Text>
          <Text style={{ fontWeight: "700" }}>
            {gps.coords.accuracy != null
              ? `${Math.round(gps.coords.accuracy)} meter`
              : "Tidak diketahui"}
          </Text>
        </View>
      )}

      {/* ---------- MODUL 5: FOTO (expo-camera) ---------- */}
      <Text style={[label, { marginTop: 4 }]}>Foto Barang (opsional)</Text>
      <Pressable style={secondaryBtn} onPress={bukaKamera}>
        <Text style={secondaryText}>
          {fotoUri ? "Ambil Ulang Foto" : "Buka Kamera"}
        </Text>
      </Pressable>
      {fotoUri && (
        <View style={{ marginBottom: 12 }}>
          <Image
            source={{ uri: fotoUri }}
            style={{ width: "100%", height: 200, borderRadius: 10 }}
            contentFit="cover"
          />
          <Pressable onPress={() => setFotoUri(null)} style={{ marginTop: 6 }}>
            <Text style={{ color: "#DC2626", fontWeight: "600" }}>
              Hapus foto
            </Text>
          </Pressable>
        </View>
      )}

      {/* ---------- MODUL 5: DOKUMEN (expo-document-picker) ---------- */}
      <Text style={[label, { marginTop: 4 }]}>
        Dokumen Pendukung (opsional)
      </Text>
      <Pressable style={secondaryBtn} onPress={pilihDokumen}>
        <Text style={secondaryText}>
          {dokumen ? "Ganti Dokumen" : "Pilih Dokumen"}
        </Text>
      </Pressable>
      {dokumen && (
        <View style={infoBox}>
          <Text style={{ color: "#6B7280", fontSize: 12 }}>Nama File</Text>
          <Text style={{ fontWeight: "700" }}>{dokumen.name}</Text>
          <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 6 }}>
            Ukuran
          </Text>
          <Text style={{ fontWeight: "700" }}>
            {dokumen.size ? `${dokumen.size} bytes` : "Tidak diketahui"}
          </Text>
          <Text style={{ color: "#6B7280", fontSize: 12, marginTop: 6 }}>
            MIME Type
          </Text>
          <Text style={{ fontWeight: "700" }}>
            {dokumen.mimeType ?? "Tidak diketahui"}
          </Text>
          <Pressable onPress={() => setDokumen(null)} style={{ marginTop: 8 }}>
            <Text style={{ color: "#DC2626", fontWeight: "600" }}>
              Hapus dokumen
            </Text>
          </Pressable>
        </View>
      )}

      <Text style={[label, { marginTop: 4 }]}>Nama Kamu</Text>
      <TextInput
        ref={pelaporRef}
        style={input}
        value={pelapor}
        onChangeText={setPelapor}
        returnKeyType="next"
        onSubmitEditing={() => kontakRef.current?.focus()}
      />

      <Text style={label}>No. WhatsApp</Text>
      <TextInput
        ref={kontakRef}
        style={input}
        value={kontak}
        onChangeText={setKontak}
        keyboardType="phone-pad"
        placeholder="08xxxxxxxxxx"
      />

      {errorMsg && (
        <Text style={{ color: "#B91C1C", marginBottom: 12 }}>{errorMsg}</Text>
      )}

      <Pressable
        onPress={simpan}
        disabled={saving}
        style={{
          backgroundColor: "#1E3A8A",
          padding: 14,
          borderRadius: 10,
          alignItems: "center",
          opacity: saving ? 0.7 : 1,
        }}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: "#fff", fontWeight: "700" }}>
            Kirim Laporan
          </Text>
        )}
      </Pressable>

      <Pressable
        onPress={batal}
        disabled={saving}
        style={{ padding: 14, alignItems: "center", marginTop: 6 }}
      >
        <Text style={{ color: "#6B7280", fontWeight: "600" }}>Batal</Text>
      </Pressable>
    </ScrollView>
  );
}
