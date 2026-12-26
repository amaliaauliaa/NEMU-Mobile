import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";

export default function AppLayout() {
  const router = useRouter();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#1E3A8A" },
        headerTintColor: "#fff",
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "NEMU",
          headerRight: () => (
            <Pressable
              onPress={() => router.push("/profile")}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Buka profil"
              style={{ marginRight: 16 }}
            >
              <SymbolView
                name={{
                  ios: "person.crop.circle.fill",
                  android: "account_circle",
                  web: "account_circle",
                }}
                size={26}
                tintColor="#fff"
              />
            </Pressable>
          ),
        }}
      />
      <Stack.Screen name="profile" options={{ title: "Profil" }} />
      <Stack.Screen name="lapor" options={{ title: "Lapor Barang" }} />
      <Stack.Screen name="camera" options={{ title: "Ambil Foto" }} />
      <Stack.Screen name="detail/[id]" options={{ title: "Detail Barang" }} />
      <Stack.Screen name="vault" options={{ title: "Brankas Token" }} />
      <Stack.Screen name="health" options={{ title: "Cek Koneksi Cloud" }} />
      <Stack.Screen name="gps" options={{ title: "Lokasi GPS" }} />
      <Stack.Screen name="notifications" options={{ title: "Pusat Notifikasi" }} />
    </Stack>
  );
}
