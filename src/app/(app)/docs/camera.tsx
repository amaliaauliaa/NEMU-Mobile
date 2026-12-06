/*
=====================================================
TABLE OF CONTENTS
1.1 IMPORTS SECTION
1.2 EXPORT DEFAULT FUNCTION
    2.1 STATE SECTION
    2.2 FUNCTION SECTION
    2.3 CONDITIONAL RENDERING (permission loading / belum granted)
    2.4 MAIN RENDERING (CameraView + tombol)
1.3 STYLESHEET SECTION
=====================================================
*/

// 1.1 IMPORTS SECTION
import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

// 1.2 EXPORT DEFAULT FUNCTION
export default function CameraScreen() {
  const router = useRouter();

  // 2.1 STATE SECTION
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [taking, setTaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  // 2.2 FUNCTION SECTION
  // Ganti kamera depan <-> belakang (Codelab 3)
  const toggleFacing = () =>
    setFacing((f) => (f === "back" ? "front" : "back"));

  // Ambil foto, lalu kembali ke halaman Lapor membawa uri foto lewat params
  const takePhoto = async () => {
    if (!cameraRef.current || taking) return;
    setTaking(true);
    setErrorMsg(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.5 });
      router.navigate({ pathname: "/lapor", params: { photoUri: photo.uri } });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Gagal mengambil foto.");
    } finally {
      setTaking(false);
    }
  };

  const cancel = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/lapor");
  };

  // 2.3 CONDITIONAL RENDERING
  if (!permission) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>Memeriksa permission kamera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>
          NEMU membutuhkan akses kamera untuk memotret barang.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.primaryText}>Izinkan Kamera</Text>
        </Pressable>
        <Pressable style={styles.linkBtn} onPress={cancel}>
          <Text style={styles.linkText}>Batal</Text>
        </Pressable>
      </View>
    );
  }

  // 2.4 MAIN RENDERING
  return (
    <View style={styles.container}>
      {/* flex: 1 wajib, kalau tidak CameraView tidak punya ukuran (lihat debugging di modul) */}
      <CameraView ref={cameraRef} style={styles.camera} facing={facing} />

      <View style={styles.controls}>
        {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}
        <View style={styles.row}>
          <Pressable style={styles.sideBtn} onPress={cancel} disabled={taking}>
            <Text style={styles.sideText}>Batal</Text>
          </Pressable>

          <Pressable
            style={[styles.shutter, taking && { opacity: 0.6 }]}
            onPress={takePhoto}
            disabled={taking}
          >
            {taking ? (
              <ActivityIndicator color="#1E3A8A" />
            ) : (
              <View style={styles.shutterInner} />
            )}
          </Pressable>

          <Pressable
            style={styles.sideBtn}
            onPress={toggleFacing}
            disabled={taking}
          >
            <Text style={styles.sideText}>Ganti Kamera</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// 1.3 STYLESHEET SECTION
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  camera: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#F9FAFB",
  },
  message: { color: "#374151", textAlign: "center", marginBottom: 16 },
  primaryBtn: {
    backgroundColor: "#1E3A8A",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  primaryText: { color: "#fff", fontWeight: "700" },
  linkBtn: { padding: 14 },
  linkText: { color: "#6B7280", fontWeight: "600" },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: 36,
    paddingTop: 16,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  sideBtn: { minWidth: 96, padding: 10, alignItems: "center" },
  sideText: { color: "#fff", fontWeight: "700" },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: "#1E3A8A",
  },
  error: { color: "#FCA5A5", textAlign: "center", marginBottom: 8 },
});
