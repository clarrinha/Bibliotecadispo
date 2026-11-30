
import { useEffect, useState, useCallback } from "react";
import {
  View, Text, FlatList, TouchableOpacity, Modal, TextInput,
  StyleSheet, RefreshControl, ActivityIndicator, Alert, ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { api } from "../services/api";
import { isLoggedIn, logout, getPapel } from "../services/auth";
import ScannerModal from "../components/scanner-modal";
 
const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  aberto: { bg: "#EAF3FF", color: "#0984E3", label: "Aberto" },
  devolvido: { bg: "#E8FAF0", color: "#00B894", label: "Devolvido" },
  atrasado: { bg: "#FFEDE8", color: "#E17055", label: "Atrasado" },
};
 
export default function Emprestimos() {
  const router = useRouter();
 
  const [checandoAuth, setChecandoAuth] = useState(true);
  const [papel, setPapel] = useState("aluno");
  const [emprestimos, setEmprestimos] = useState<any[]>([]);
  const [membros, setMembros] = useState<any[]>([]);
  const [livros, setLivros] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [devolvendoId, setDevolvendoId] = useState<number | null>(null);
 
  const [membroId, setMembroId] = useState<number | null>(null);
  const [livroId, setLivroId] = useState<number | null>(null);
  const [dias, setDias] = useState("14");
 
  const load = useCallback(async () => {
    const p = await getPapel();
    setPapel(p);
    if (p === "bibliotecario") {
      const [e, m, l, r] = await Promise.all([
        api.emprestimos(), api.membros(), api.livros(), api.reservas(),
      ]);
      setEmprestimos(e); setMembros(m); setLivros(l); setReservas(r);
    } else {
  
      const [e, r] = await Promise.all([api.emprestimos(), api.reservas()]);
      setEmprestimos(e); setReservas(r);
    }
  }, []);
 
  useEffect(() => {
    isLoggedIn().then((logado) => {
      if (!logado) {
        router.replace("/login" as never);
      } else {
        setChecandoAuth(false);
        load().finally(() => setLoading(false));
      }
    });
  }, []);
 
  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };
 
  const [reservas, setReservas] = useState<any[]>([]);
  const [reservaAcaoId, setReservaAcaoId] = useState<number | null>(null);
  const pendentes = reservas.filter((r) => r.status === "pendente");
 
  const aprovar = async (id: number) => {
    setReservaAcaoId(id);
    try {
      await api.atenderReserva(id);
      await load();
      Alert.alert("Pronto", "Solicitação aprovada e empréstimo registrado.");
    } catch (e: any) {
      Alert.alert("Não foi possível aprovar", e.message);
    } finally {
      setReservaAcaoId(null);
    }
  };
 
  const cancelarSolicitacao = async (id: number) => {
    setReservaAcaoId(id);
    try {
      await api.cancelarReserva(id);
      await load();
    } catch (e: any) {
      Alert.alert("Erro", e.message);
    } finally {
      setReservaAcaoId(null);
    }
  };
 
  const resetForm = () => { setMembroId(null); setLivroId(null); setDias("14"); };
 
  // Fecha o formulário, abre a câmera (evita modal dentro de modal)
  const abrirScanner = () => {
    setModalVisible(false);
    setTimeout(() => setScannerVisible(true), 300);
  };
 
  const fecharScanner = () => {
    setScannerVisible(false);
    setTimeout(() => setModalVisible(true), 300);
  };
 
  
  const onQrLido = (data: string) => {
    const achado = data.match(/\d+/);
    const id = achado ? Number(achado[0]) : NaN;
    const livro = livros.find((l) => l.id === id);
 
    if (!livro) {
      Alert.alert("Livro não encontrado", `Conteúdo lido: ${data}`);
    } else {
      setLivroId(livro.id);
      Alert.alert("Livro selecionado", livro.titulo);
    }
    fecharScanner();
  };
 
  const salvar = async () => {
    if (!membroId) return Alert.alert("Atenção", "Escolha um membro");
    if (!livroId) return Alert.alert("Atenção", "Escolha um livro");
    setSaving(true);
    try {
      await api.criarEmprestimo({ membro_id: membroId, livro_id: livroId, dias: Number(dias) || 14 });
      resetForm();
      setModalVisible(false);
      await load();
    } catch (e: any) {
      Alert.alert("Erro", e.message);
    } finally {
      setSaving(false);
    }
  };
 
  const devolver = async (id: number) => {
    setDevolvendoId(id);
    try {
      await api.devolverEmprestimo(id);
      await load();
    } catch (e: any) {
      Alert.alert("Erro", e.message);
    } finally {
      setDevolvendoId(null);
    }
  };
 
  const sair = async () => {
    await logout();
    router.replace("/login" as never);
  };
 
  const livroSelecionado = livros.find((l) => l.id === livroId);
  const ehBibliotecario = papel === "bibliotecario";
 
  if (checandoAuth || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C5CE7" />
      </View>
    );
  }
 
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{ehBibliotecario ? "Empréstimos" : "Meus empréstimos"}</Text>
        <TouchableOpacity onPress={sair}>
          <Text style={styles.sairText}>Sair</Text>
        </TouchableOpacity>
      </View>
 
      <FlatList
        data={emprestimos}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#6C5CE7"]} />}
        ListHeaderComponent={
          pendentes.length > 0 ? (
            <View style={{ marginBottom: 8 }}>
              <Text style={styles.sectionTitle}>Solicitações pendentes</Text>
              {pendentes.map((r) => (
                <View key={r.id} style={styles.card}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{r.livro_titulo}</Text>
                    {ehBibliotecario ? <Text style={styles.cardSub}>Aluno: {r.membro_nome}</Text> : null}
                    <Text style={styles.cardSub}>
                      Solicitado em {new Date(r.data_reserva).toLocaleDateString("pt-BR")}
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: "#FFF6DD" }]}>
                      <Text style={[styles.statusText, { color: "#B7791F" }]}>Aguardando</Text>
                    </View>
                  </View>
 
                  <View style={styles.reservaAcoes}>
                    {ehBibliotecario && (
                      <TouchableOpacity
                        style={styles.returnButton}
                        onPress={() => aprovar(r.id)}
                        disabled={reservaAcaoId === r.id}
                      >
                        <Text style={styles.returnButtonText}>
                          {reservaAcaoId === r.id ? "..." : "Aprovar"}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.recusarButton}
                      onPress={() => cancelarSolicitacao(r.id)}
                      disabled={reservaAcaoId === r.id}
                    >
                      <Text style={styles.recusarText}>{ehBibliotecario ? "Recusar" : "Cancelar"}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              <Text style={styles.sectionTitle}>Empréstimos</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={<Text style={styles.empty}>Nenhum empréstimo registrado ainda.</Text>}
        renderItem={({ item }) => {
          const status = STATUS_STYLE[item.status] ?? STATUS_STYLE.aberto;
          return (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{item.livro_titulo}</Text>
                <Text style={styles.cardSub}>Membro: {item.membro_nome}</Text>
                <Text style={styles.cardSub}>
                  Prevista: {new Date(item.data_devolucao_prevista).toLocaleDateString("pt-BR")}
                </Text>
                <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                  <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                </View>
              </View>
 
              {ehBibliotecario && item.status === "aberto" && (
                <TouchableOpacity
                  style={styles.returnButton}
                  onPress={() => devolver(item.id)}
                  disabled={devolvendoId === item.id}
                >
                  <Text style={styles.returnButtonText}>
                    {devolvendoId === item.id ? "..." : "Devolver"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
 
      {ehBibliotecario && (
        <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
 
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Novo Empréstimo</Text>
 
              <Text style={styles.label}>Membro *</Text>
              <View style={styles.chipRow}>
                {membros.map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.chip, membroId === m.id && styles.chipSelected]}
                    onPress={() => setMembroId(m.id)}
                  >
                    <Text style={[styles.chipText, membroId === m.id && styles.chipTextSelected]}>{m.nome}</Text>
                  </TouchableOpacity>
                ))}
              </View>
 
              <View style={styles.labelRow}>
                <Text style={[styles.label, { marginBottom: 0, marginTop: 0 }]}>Livro *</Text>
                <TouchableOpacity style={styles.scanButton} onPress={abrirScanner}>
                  <Text style={styles.scanButtonText}>📷 Escanear QR</Text>
                </TouchableOpacity>
              </View>
              {livroSelecionado ? (
                <Text style={styles.selecionado}>Selecionado: {livroSelecionado.titulo}</Text>
              ) : null}
              <View style={styles.chipRow}>
                {livros.map((l) => (
                  <TouchableOpacity
                    key={l.id}
                    style={[styles.chip, livroId === l.id && styles.chipSelected]}
                    onPress={() => setLivroId(l.id)}
                  >
                    <Text style={[styles.chipText, livroId === l.id && styles.chipTextSelected]}>{l.titulo}</Text>
                  </TouchableOpacity>
                ))}
              </View>
 
              <Text style={styles.label}>Dias para devolução</Text>
              <TextInput style={styles.input} value={dias} onChangeText={setDias} keyboardType="numeric" />
 
              <View style={styles.modalActions}>
                <TouchableOpacity style={[styles.button, styles.buttonGhost]} onPress={() => { resetForm(); setModalVisible(false); }}>
                  <Text style={styles.buttonGhostText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.button} onPress={salvar} disabled={saving}>
                  <Text style={styles.buttonText}>{saving ? "Salvando..." : "Salvar"}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
 
      <ScannerModal visible={scannerVisible} onClose={fecharScanner} onScanned={onQrLido} />
    </View>
  );
}
 
const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#F7F7FB" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F7F7FB" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  title: { fontSize: 26, fontWeight: "800", color: "#1A1A2E" },
  sairText: { color: "#E17055", fontWeight: "700" },
  empty: { textAlign: "center", color: "#999", marginTop: 40 },
  card: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#fff",
    borderRadius: 14, padding: 14, marginBottom: 12,
    shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A2E" },
  cardSub: { fontSize: 13, color: "#777", marginTop: 2 },
  statusBadge: { alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginTop: 8 },
  statusText: { fontSize: 11, fontWeight: "700" },
  returnButton: { backgroundColor: "#00B894", borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, marginLeft: 10 },
  returnButtonText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#1A1A2E", marginTop: 8, marginBottom: 12 },
  reservaAcoes: { marginLeft: 10, gap: 8 },
  recusarButton: { borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: "#FFEDE8", alignItems: "center" },
  recusarText: { color: "#E17055", fontWeight: "700", fontSize: 13 },
  fab: {
    position: "absolute", right: 20, bottom: 24, width: 58, height: 58, borderRadius: 29,
    backgroundColor: "#6C5CE7", justifyContent: "center", alignItems: "center",
    shadowColor: "#6C5CE7", shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  fabText: { color: "#fff", fontSize: 30, lineHeight: 32, fontWeight: "300" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: "85%" },
  modalTitle: { fontSize: 20, fontWeight: "800", marginBottom: 16, color: "#1A1A2E" },
  input: {
    borderWidth: 1, borderColor: "#E0E0E8", borderRadius: 10, padding: 12,
    marginBottom: 12, fontSize: 15, backgroundColor: "#FAFAFC",
  },
  label: { fontSize: 13, fontWeight: "700", color: "#555", marginBottom: 8, marginTop: 4 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4, marginBottom: 8 },
  scanButton: { backgroundColor: "#F0EEFF", borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
  scanButtonText: { color: "#6C5CE7", fontWeight: "700", fontSize: 12 },
  selecionado: { fontSize: 13, color: "#00B894", fontWeight: "700", marginBottom: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: "#E0E0E8", borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: "#FAFAFC" },
  chipSelected: { backgroundColor: "#6C5CE7", borderColor: "#6C5CE7" },
  chipText: { fontSize: 13, color: "#555", fontWeight: "600" },
  chipTextSelected: { color: "#fff" },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 8, paddingBottom: 8 },
  button: { backgroundColor: "#6C5CE7", paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  buttonText: { color: "#fff", fontWeight: "700" },
  buttonGhost: { backgroundColor: "transparent" },
  buttonGhostText: { color: "#777", fontWeight: "600" },
});
 
