import { useEffect, useState, useCallback, useRef, type ReactNode } from "react";
import {
  View, Text, FlatList, TouchableOpacity, Modal, TextInput, StyleSheet,
  RefreshControl, ActivityIndicator, Alert, Linking, ScrollView,
  KeyboardAvoidingView, Platform, StatusBar, Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { api } from "../services/api";


/* ---------- Paleta (a mesma das outras telas) ---------- */
const C = {
  bg: "#F3F5F9",
  ink: "#16213E",
  inkSoft: "#5B6785",
  inkFaint: "#97A0B8",
  card: "#FFFFFF",
  line: "#E4E8F0",
  field: "#F7F8FB",
  accent: "#F2A93B",
  ok: "#1F9D7A",
  okBg: "#E3F5EE",
  warn: "#D6453D",
  warnBg: "#FDECEA",
};

const AVATARES = ["#3D5A98", "#2F7F79", "#8A4F7D", "#B5573B", "#4C6B3C", "#5B4B8A", "#A1762B"];

function corDoAvatar(nome?: string) {
  const t = nome || "?";
  let soma = 0;
  for (let i = 0; i < t.length; i++) soma += t.charCodeAt(i);
  return AVATARES[soma % AVATARES.length];
}

function iniciais(nome?: string) {
  const partes = (nome || "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].charAt(0).toUpperCase();
  return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
}

// (81) 99999-9999
function formatarTelefone(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function emailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 56;

/* ---------- Componentes ---------- */
function Avatar({ nome, tamanho = 48, foto }: { nome?: string; tamanho?: number; foto?: string | null }) {
  const vazio = !nome || !nome.trim();
  if (foto) {
    return (
      <Image
        source={{ uri: foto }}
        style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: C.line }}
      />
    );
  }
  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: vazio ? C.line : corDoAvatar(nome),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          color: vazio ? C.inkFaint : "#fff",
          fontWeight: "800",
          fontSize: tamanho * 0.36,
        }}
      >
        {iniciais(nome)}
      </Text>
    </View>
  );
}

function Campo({
  label, obrigatorio, dica, erro, children,
}: { label: string; obrigatorio?: boolean; dica?: string; erro?: string; children: ReactNode }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>
        {label}
        {obrigatorio ? <Text style={{ color: C.warn }}> *</Text> : null}
      </Text>
      {children}
      {erro ? <Text style={styles.campoErro}>{erro}</Text> : dica ? <Text style={styles.campoDica}>{dica}</Text> : null}
    </View>
  );
}

/* ---------- Tela ---------- */
export default function Membros() {
  const [membros, setMembros] = useState<any[]>([]);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [tentouSalvar, setTentouSalvar] = useState(false);

  const emailRef = useRef<any>(null);
  const telefoneRef = useRef<any>(null);

  const load = useCallback(async () => {
    try {
      setErro("");
      const data = await api.membros();
      setMembros(data);
    } catch (e: any) {
      setErro(e.message || "Não foi possível carregar os membros");
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const resetForm = () => {
    setNome(""); setEmail(""); setTelefone(""); setFoto(null); setTentouSalvar(false);
  };

  const fecharModal = () => {
    resetForm();
    setModalVisible(false);
  };

  const opcoesImagem: ImagePicker.ImagePickerOptions = {
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  };

  // Reduz a foto para 300x300 antes de enviar (fica com ~20-40 KB)
  const usarResultado = async (r: ImagePicker.ImagePickerResult) => {
    if (r.canceled || !r.assets?.[0]?.uri) return;
    try {
      const pequena = await ImageManipulator.manipulateAsync(
        r.assets[0].uri,
        [{ resize: { width: 300, height: 300 } }],
        { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      if (pequena.base64) setFoto(`data:image/jpeg;base64,${pequena.base64}`);
    } catch {
      Alert.alert("Não foi possível usar essa foto", "Tente escolher outra imagem.");
    }
  };

  const tirarFoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      return Alert.alert("Permissão necessária", "Permita o acesso à câmera nas configurações do aparelho.");
    }
    await usarResultado(await ImagePicker.launchCameraAsync(opcoesImagem));
  };

  const escolherDaGaleria = async () => {
    await usarResultado(await ImagePicker.launchImageLibraryAsync({ ...opcoesImagem, mediaTypes: ["images"] }));
  };

  const mudarFoto = () => {
    const botoes: any[] = [
      { text: "Tirar foto", onPress: tirarFoto },
      { text: "Escolher da galeria", onPress: escolherDaGaleria },
    ];
    if (foto) botoes.push({ text: "Remover foto", style: "destructive", onPress: () => setFoto(null) });
    botoes.push({ text: "Cancelar", style: "cancel" });
    Alert.alert("Foto do membro", undefined, botoes);
  };

  const erros = {
    nome: !nome.trim() ? "Digite o nome do membro." : "",
    email: !email.trim()
      ? "Digite o e-mail do membro."
      : !emailValido(email)
        ? "Esse e-mail parece incompleto. Exemplo: nome@email.com"
        : "",
  };

  const salvar = async () => {
    setTentouSalvar(true);
    if (erros.nome || erros.email) return;
    setSaving(true);
    try {
      const dados: any = {
        nome: nome.trim(),
        email: email.trim(),
        telefone: telefone.trim() || undefined,
        foto: foto || undefined,
      };
      await api.criarMembro(dados);
      fecharModal();
      await load();
    } catch (e: any) {
      Alert.alert("Não foi possível salvar o membro", e.message);
    } finally {
      setSaving(false);
    }
  };

  const termo = busca.trim().toLowerCase();
  const filtrados = termo
    ? membros.filter((m) =>
        [m.nome, m.email, m.telefone].some((campo) =>
          String(campo || "").toLowerCase().includes(termo)
        )
      )
    : membros;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.ink} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <Text style={styles.title}>Membros</Text>
        <Text style={styles.subtitle}>
          {membros.length} {membros.length === 1 ? "pessoa cadastrada" : "pessoas cadastradas"}
        </Text>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Buscar por nome, e-mail ou telefone"
        placeholderTextColor={C.inkFaint}
        value={busca}
        onChangeText={setBusca}
      />

      {erro ? (
        <View style={styles.erroBox}>
          <Text style={styles.erroText}>{erro}</Text>
          <Text style={styles.erroHint}>Puxe a tela para baixo para tentar de novo.</Text>
        </View>
      ) : null}

      <FlatList
        data={filtrados}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.ink]} tintColor={C.ink} />}
        ListEmptyComponent={
          <View style={styles.vazio}>
            <Text style={styles.vazioTexto}>
              {termo
                ? "Nenhum membro encontrado para essa busca."
                : "Nenhum membro cadastrado. Toque em Novo membro para começar."}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Avatar nome={item.nome} foto={item.foto} />
            <View style={styles.cardCorpo}>
              <Text style={styles.cardTitle} numberOfLines={1}>{item.nome}</Text>
              <Text style={styles.cardSub} numberOfLines={1}>{item.email}</Text>
              {item.telefone ? (
                <Text style={styles.cardTel} numberOfLines={1}>{item.telefone}</Text>
              ) : null}
            </View>
            {item.telefone ? (
              <TouchableOpacity
                style={styles.ligarBtn}
                activeOpacity={0.8}
                onPress={() => Linking.openURL(`tel:${String(item.telefone).replace(/[^\d+]/g, "")}`)}
              >
                <Text style={styles.ligarTexto}>Ligar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      />

      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)} activeOpacity={0.9}>
        <Text style={styles.fabMais}>+</Text>
        <Text style={styles.fabTexto}>Novo membro</Text>
      </TouchableOpacity>

      {/* ---------- Cadastro: abre no topo da tela, longe do teclado ---------- */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={fecharModal}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={[styles.modalCard, { paddingTop: TOPO_SEGURO }]}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              <View style={styles.modalTopo}>
                <TouchableOpacity onPress={mudarFoto} activeOpacity={0.85} style={styles.avatarBtn}>
                  <Avatar nome={nome} tamanho={72} foto={foto} />
                  <View style={styles.avatarBadge}>
                    <Text style={styles.avatarBadgeTexto}>{foto ? "✎" : "+"}</Text>
                  </View>
                </TouchableOpacity>
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={styles.modalTitle}>Novo membro</Text>
                  <Text style={styles.modalSub} numberOfLines={2}>
                    {nome.trim() ? nome.trim() : "Toque no círculo para adicionar uma foto."}
                  </Text>
                </View>
              </View>

              <Campo label="Nome" obrigatorio erro={tentouSalvar ? erros.nome : ""}>
                <TextInput
                  style={[styles.input, tentouSalvar && !!erros.nome && styles.inputErro]}
                  placeholder="Ex.: Maria da Silva"
                  placeholderTextColor={C.inkFaint}
                  value={nome}
                  onChangeText={setNome}
                  autoFocus
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </Campo>

              <Campo label="E-mail" obrigatorio erro={tentouSalvar ? erros.email : ""}>
                <TextInput
                  ref={emailRef}
                  style={[styles.input, tentouSalvar && !!erros.email && styles.inputErro]}
                  placeholder="nome@email.com"
                  placeholderTextColor={C.inkFaint}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => telefoneRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </Campo>

              <Campo label="Telefone" dica="Opcional. Com ele você poderá ligar direto pela lista.">
                <TextInput
                  ref={telefoneRef}
                  style={styles.input}
                  placeholder="(81) 99999-9999"
                  placeholderTextColor={C.inkFaint}
                  value={telefone}
                  onChangeText={(t) => setTelefone(formatarTelefone(t))}
                  keyboardType="phone-pad"
                  returnKeyType="done"
                  onSubmitEditing={salvar}
                />
              </Campo>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.btnCancelar} onPress={fecharModal} activeOpacity={0.7}>
                  <Text style={styles.btnCancelarTexto}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btnSalvar, saving && { opacity: 0.6 }]}
                  onPress={salvar}
                  disabled={saving}
                  activeOpacity={0.85}
                >
                  <Text style={styles.btnSalvarTexto}>{saving ? "Salvando..." : "Cadastrar membro"}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>

          {/* Toque na área escura abaixo para fechar */}
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={fecharModal} />
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/* ---------- Estilos ---------- */
const sombra = {
  shadowColor: "#16213E",
  shadowOpacity: 0.07,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: C.bg },

  cabecalho: { marginBottom: 16 },
  title: { fontSize: 30, fontWeight: "800", color: C.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: C.inkSoft, marginTop: 2 },

  search: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    fontSize: 15,
    color: C.ink,
    backgroundColor: C.card,
  },

  vazio: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderStyle: "dashed",
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  vazioTexto: { color: C.inkFaint, fontSize: 14, textAlign: "center", lineHeight: 20 },

  erroBox: {
    backgroundColor: C.warnBg,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
    borderLeftWidth: 4,
    borderLeftColor: C.warn,
  },
  erroText: { color: C.warn, fontWeight: "700" },
  erroHint: { color: "#9A3A34", fontSize: 12, marginTop: 4 },

  // Card de membro
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    ...sombra,
  },
  cardCorpo: { flex: 1, marginLeft: 14, marginRight: 8 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.ink },
  cardSub: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  cardTel: { fontSize: 12, color: C.inkFaint, marginTop: 2 },
  ligarBtn: {
    backgroundColor: C.okBg,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  ligarTexto: { color: C.ok, fontWeight: "700", fontSize: 13 },

  // Botão flutuante
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.ink,
    borderRadius: 999,
    paddingVertical: 14,
    paddingLeft: 18,
    paddingRight: 22,
    shadowColor: C.ink,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  fabMais: { color: C.accent, fontSize: 24, lineHeight: 26, fontWeight: "600", marginRight: 8 },
  fabTexto: { color: "#fff", fontSize: 15, fontWeight: "700" },

  // Modal (ancorado no topo)
  modalOverlay: { flex: 1, backgroundColor: "rgba(22,33,62,0.5)", justifyContent: "flex-start" },
  modalCard: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 24,
    paddingBottom: 20,
    maxHeight: "92%",
  },
  avatarBtn: { width: 72, height: 72 },
  avatarBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.accent,
    borderWidth: 2,
    borderColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBadgeTexto: { color: C.ink, fontWeight: "800", fontSize: 15, lineHeight: 18 },
  modalTopo: { flexDirection: "row", alignItems: "center", marginBottom: 22 },
  modalTitle: { fontSize: 24, fontWeight: "800", color: C.ink, letterSpacing: -0.4 },
  modalSub: { fontSize: 14, color: C.inkSoft, marginTop: 4, lineHeight: 19 },

  campo: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink, marginBottom: 8 },
  campoErro: { fontSize: 12, color: C.warn, fontWeight: "600", marginTop: 6 },
  campoDica: { fontSize: 12, color: C.inkFaint, marginTop: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    fontSize: 15,
    color: C.ink,
    backgroundColor: C.field,
  },
  inputErro: { borderColor: C.warn, backgroundColor: C.warnBg },

  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
  },
  btnCancelar: { paddingVertical: 15, paddingHorizontal: 18 },
  btnCancelarTexto: { color: C.inkSoft, fontWeight: "700", fontSize: 15 },
  btnSalvar: {
    flex: 1,
    backgroundColor: C.ink,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  btnSalvarTexto: { color: "#fff", fontWeight: "700", fontSize: 15 },
});