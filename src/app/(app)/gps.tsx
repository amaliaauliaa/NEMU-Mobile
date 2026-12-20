import * as Location from "expo-location";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function GpsScreen() {
  const [location, setLocation] =
    useState<Location.LocationObject | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getLocation = async () => {
    setLoading(true);
    setError(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Izin lokasi ditolak. Aktifkan izin lokasi untuk melanjutkan.");
        return;
      }

      setLocation(await Location.getCurrentPositionAsync({}));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mendapatkan lokasi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#F9FAFB",
        padding: 20,
      }}
    >
      <Text style={{ color: "#111827", fontSize: 22, fontWeight: "700" }}>
        Lokasi GPS
      </Text>
      <Text style={{ color: "#6B7280", marginTop: 8, marginBottom: 20 }}>
        Ambil koordinat perangkat menggunakan Expo Location.
      </Text>

      <Pressable
        onPress={getLocation}
        disabled={loading}
        style={{
          alignItems: "center",
          backgroundColor: "#1E3A8A",
          borderRadius: 10,
          opacity: loading ? 0.6 : 1,
          padding: 14,
        }}
      >
        <Text style={{ color: "#fff", fontWeight: "700" }}>
          {loading ? "Mencari lokasi..." : "Ambil Lokasi"}
        </Text>
      </Pressable>

      {loading && (
        <ActivityIndicator
          color="#1E3A8A"
          style={{ marginTop: 20 }}
        />
      )}
      {error && (
        <Text style={{ color: "#B91C1C", marginTop: 16 }}>{error}</Text>
      )}
      {location && (
        <View
          style={{
            backgroundColor: "#fff",
            borderRadius: 10,
            marginTop: 20,
            padding: 16,
          }}
        >
          <Text style={{ color: "#111827", fontWeight: "700" }}>
            Koordinat saat ini
          </Text>
          <Text style={{ color: "#374151", marginTop: 8 }}>
            Latitude: {location.coords.latitude}
          </Text>
          <Text style={{ color: "#374151", marginTop: 4 }}>
            Longitude: {location.coords.longitude}
          </Text>
          <Text style={{ color: "#6B7280", marginTop: 4 }}>
            Akurasi: {location.coords.accuracy?.toFixed(0) ?? "Tidak diketahui"} m
          </Text>
        </View>
      )}
    </View>
  );
}
