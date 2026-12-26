import { SymbolView } from "expo-symbols";
import { Stack } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useAuth } from "../../lib/auth";

export default function Profile() {
  const { user, signOut } = useAuth();
  const nama =
    (user?.user_metadata?.nama as string | undefined) ??
    user?.email ??
    "Pengguna NEMU";
  const role =
    typeof user?.user_metadata?.role === "string"
      ? user.user_metadata.role
      : "Pengguna";

  const row = (label: string, value: string) => (
    <View
      key={label}
      style={{
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: "#E5E7EB",
      }}
    >
      <Text style={{ color: "#6B7280", fontSize: 13 }}>{label}</Text>
      <Text style={{ color: "#111827", fontSize: 16, marginTop: 4 }}>
        {value}
      </Text>
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      contentContainerStyle={{ padding: 16 }}
    >
      <Stack.Screen options={{ title: "Profil" }} />

      <View
        style={{
          backgroundColor: "#fff",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#E5E7EB",
          padding: 20,
          alignItems: "center",
        }}
      >
        <SymbolView
          name={{
            ios: "person.crop.circle.fill",
            android: "account_circle",
            web: "account_circle",
          }}
          size={64}
          tintColor="#1E3A8A"
        />
        <Text
          style={{
            color: "#111827",
            fontWeight: "700",
            fontSize: 20,
            marginTop: 12,
          }}
        >
          {nama}
        </Text>
      </View>

      <View
        style={{
          backgroundColor: "#fff",
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "#E5E7EB",
          paddingHorizontal: 16,
          marginTop: 16,
        }}
      >
        {row("Nama", nama)}
        {row("Email", user?.email ?? "-")}
        {row("Peran", role)}
        {row(
          "Bergabung sejak",
          user?.created_at
            ? new Date(user.created_at).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })
            : "-",
        )}
      </View>

      <Pressable
        onPress={signOut}
        accessibilityRole="button"
        style={{
          backgroundColor: "#DC2626",
          borderRadius: 12,
          padding: 15,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          marginTop: 24,
        }}
      >
        <SymbolView
          name={{
            ios: "rectangle.portrait.and.arrow.right",
            android: "logout",
            web: "logout",
          }}
          size={20}
          tintColor="#fff"
        />
        <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
          Keluar
        </Text>
      </Pressable>
    </ScrollView>
  );
}
