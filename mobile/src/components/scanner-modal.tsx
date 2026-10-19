import { useEffect, useState } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

type Props = {
  visible: boolean;
  onClose: () => void;
  onScanned: (data: string) => void;
};

export default function ScannerModal({ visible, onClose, onScanned }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  // Sempre que abrir de novo, libera para ler outro código
  useEffect(() => {
    if (visible) setScanned(false);
  }, [visible]);

  const handleScan = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    onScanned(data);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {!permission ? (
          <View style={styles.center}>
            <Text style={styles.message}>Verificando permissão da câmera...</Text>
          </View>
        ) : !permission.granted ? (
          <View style={styles.center}>
            <Text style={styles.message}>
              Precisamos da câmera para ler o QR Code do livro.
            </Text>
            <TouchableOpacity style={styles.button} onPress={requestPermission}>
              <Text style={styles.buttonText}>Permitir câmera</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={scanned ? undefined : handleScan}
            />
            <View style={styles.overlay} pointerEvents="none">
              <View style={styles.frame} />
              <Text style={styles.hint}>Aponte para o QR Code do livro</Text>
            </View>
          </>
        )}

        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Text style={styles.closeText}>Cancelar</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
  message: { color: "#fff", fontSize: 16, textAlign: "center", marginBottom: 20 },
  button: { backgroundColor: "#6C5CE7", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 24 },
  buttonText: { color: "#fff", fontWeight: "700" },
  overlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: "center", alignItems: "center",
  },
  frame: { width: 240, height: 240, borderWidth: 3, borderColor: "#6C5CE7", borderRadius: 20 },
  hint: { color: "#fff", marginTop: 20, fontSize: 15, fontWeight: "600" },
  closeButton: {
    position: "absolute", bottom: 48, alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 24,
    paddingVertical: 12, paddingHorizontal: 32,
  },
  closeText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});