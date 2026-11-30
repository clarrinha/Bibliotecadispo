import { useEffect, useState, useCallback, useRef, type ReactNode } from "react";
import {
  View, Text, FlatList, TouchableOpacity, Modal, TextInput, StyleSheet,
  RefreshControl, ActivityIndicator, Alert, ScrollView, KeyboardAvoidingView,
  Platform, StatusBar,
} from "react-native";
import { api } from "../services/api";
import { getPapel } from "../services/auth";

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

const CORES = ["#3D5A98", "#2F7F79", "#8A4F7D", "#B5573B", "#4C6B3C", "#5B4B8A", "#A1762B"];

function cor(texto?: string) {
  const t = texto || "?";
  let soma = 0;
  for (let i = 0; i < t.length; i++) soma += t.charCodeAt(i);
  return CORES[soma % CORES.length];
}

function iniciais(nome?: string) {
  const partes = (nome || "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].charAt(0).toUpperCase();
  return (partes[0].charAt(0) + partes[partes.length - 1].charAt(0)).toUpperCase();
}

/* ---------- Datas ---------- */
// Digitação: 21051899 -> 21/05/1899
function mascaraData(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

// "21/05/1899" -> "1899-05-21" (ou null se for inválida)
function paraISO(br: string): string | null {
  const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, aaaa] = m;
  const dia = Number(dd), mes = Number(mm), ano = Number(aaaa);
  const data = new Date(ano, mes - 1, dia);
  const existe = data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
  if (!existe || data > new Date()) return null;
  return `${aaaa}-${mm}-${dd}`;
}

// "1899-05-21T00:00:00.000Z" -> "21/05/1899" (sem erro de fuso horário)
function formatarNascimento(valor?: string | null) {
  if (!valor) return "";
  const [aaaa, mm, dd] = String(valor).slice(0, 10).split("-");
  if (!aaaa || !mm || !dd) return "";
  return `${dd}/${mm}/${aaaa}`;
}

const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 56;

/* ---------- Componentes ---------- */
function Avatar({ nome, tamanho = 48 }: { nome?: string; tamanho?: number }) {
  const vazio = !nome || !nome.trim();
  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: vazio ? C.line : cor(nome),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: vazio ? C.inkFaint : "#fff", fontWeight: "800", fontSize: tamanho * 0.36 }}>
        {iniciais(nome)}
      </Text>
    </View>
  );
}

function Capa({ titulo }: { titulo?: string }) {
  return (
    <View style={[styles.capa, { backgroundColor: cor(titulo) }]}>
      <View style={styles.capaLombada} />
      <Text style={styles.capaLetra}>{(titulo || "?").trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

function Campo({
  label, obrigatorio, erro, dica, children,
}: { label: string; obrigatorio?: boolean; erro?: string; dica?: string; children: ReactNode }) {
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
export default function Autores() {
  const [papel, setPapel] = useState("aluno");
  const [autores, setAutores] = useState<any[]>([]);
  const [livros, setLivros] = useState<any[]>([]);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Detalhe do autor
  const [selecionado, setSelecionado] = useState<any | null>(null);

  // Cadastro
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nome, setNome] = useState("");
  const [nacionalidade, setNacionalidade] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [tentouSalvar, setTentouSalvar] = useState(false);

  const nacionalidadeRef = useRef<any>(null);
  const dataRef = useRef<any>(null);

  const ehBibliotecario = papel === "bibliotecario";

  const load = useCallback(async () => {
    try {
      setErro("");
      const [lista, acervo, p] = await Promise.all([api.autores(), api.livros(), getPapel()]);
      setAutores(lista);
      setLivros(acervo);
      setPapel(p);
    } catch (e: any) {
      setErro(e.message || "Não foi possível carregar os autores");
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

  const livrosDo = (autorId: number) => livros.filter((l) => l.autor_id === autorId);

  const resetForm = () => {
    setNome(""); setNacionalidade(""); setDataNascimento(""); setTentouSalvar(false);
  };

  const fecharModal = () => {
    resetForm();
    setModalVisible(false);
  };

  const erros = {
    nome: !nome.trim() ? "Digite o nome do autor." : "",
    data:
      dataNascimento && !paraISO(dataNascimento)
        ? "Data inválida. Use o formato dia/mês/ano, por exemplo 21/05/1899."
        : "",
  };

  const salvar = async () => {
    setTentouSalvar(true);
    if (erros.nome || erros.data) return;
    setSaving(true);
    try {
      await api.criarAutor({
        nome: nome.trim(),
        nacionalidade: nacionalidade.trim() || undefined,
        data_nascimento: dataNascimento ? paraISO(dataNascimento) || undefined : undefined,
      });
      fecharModal();
      await load();
    } catch (e: any) {
      Alert.alert("Não foi possível salvar o autor", e.message);
    } finally {
      setSaving(false);
    }
  };

  const termo = busca.trim().toLowerCase();
  const filtrados = termo
    ? autores.filter((a) =>
        [a.nome, a.nacionalidade].some((campo) => String(campo || "").toLowerCase().includes(termo))
      )
    : autores;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.ink} />
      </View>
    );
  }

  const livrosSelecionado = selecionado ? livrosDo(selecionado.id) : [];

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <Text style={styles.title}>Autores</Text>
        <Text style={styles.subtitle}>
          {autores.length} {autores.length === 1 ? "autor" : "autores"} · toque para ver os livros
        </Text>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Buscar por nome ou nacionalidade"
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
                ? "Nenhum autor encontrado para essa busca."
                : ehBibliotecario
                  ? "Nenhum autor cadastrado. Toque em Novo autor para começar."
                  : "Nenhum autor cadastrado ainda."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const qtd = livrosDo(item.id).length;
          const nasc = formatarNascimento(item.data_nascimento);
          return (
            <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={() => setSelecionado(item)}>
              <Avatar nome={item.nome} />
              <View style={styles.cardCorpo}>
                <Text style={styles.cardTitle} numberOfLines={1}>{item.nome}</Text>
                {item.nacionalidade || nasc ? (
                  <Text style={styles.cardSub} numberOfLines={1}>
                    {[item.nacionalidade, nasc ? `nasc. ${nasc}` : ""].filter(Boolean).join(" · ")}
                  </Text>
                ) : null}
              </View>
              <View style={styles.contagem}>
                <Text style={styles.contagemTexto}>
                  {qtd} {qtd === 1 ? "livro" : "livros"}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {ehBibliotecario && (
        <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)} activeOpacity={0.9}>
          <Text style={styles.fabMais}>+</Text>
          <Text style={styles.fabTexto}>Novo autor</Text>
        </TouchableOpacity>
      )}

      {/* ---------- Livros do autor ---------- */}
      <Modal
        visible={!!selecionado}
        transparent
        animationType="slide"
        onRequestClose={() => setSelecionado(null)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setSelecionado(null)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />

            <View style={styles.sheetTopo}>
              <Avatar nome={selecionado?.nome} tamanho={60} />
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={styles.sheetTitle} numberOfLines={2}>{selecionado?.nome}</Text>
                <Text style={styles.sheetSub}>
                  {[
                    selecionado?.nacionalidade,
                    selecionado?.data_nascimento ? `nasc. ${formatarNascimento(selecionado.data_nascimento)}` : "",
                  ].filter(Boolean).join(" · ") || "Sem mais informações"}
                </Text>
              </View>
            </View>

            <Text style={styles.sheetSecao}>
              {livrosSelecionado.length} {livrosSelecionado.length === 1 ? "livro no acervo" : "livros no acervo"}
            </Text>

            <FlatList
              data={livrosSelecionado}
              keyExtractor={(l) => String(l.id)}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 20 }}
              ListEmptyComponent={
                <View style={styles.vazio}>
                  <Text style={styles.vazioTexto}>Ainda não há livros deste autor.</Text>
                </View>
              }
              renderItem={({ item: l }) => {
                const indisponivel = l.quantidade === 0;
                return (
                  <View style={styles.livroRow}>
                    <Capa titulo={l.titulo} />
                    <View style={styles.livroCorpo}>
                      <Text style={styles.livroTitulo} numberOfLines={2}>{l.titulo}</Text>
                      <Text style={styles.livroAutor} numberOfLines={1}>
                        {l.categoria_nome}{l.ano_publicacao ? ` · ${l.ano_publicacao}` : ""}
                      </Text>
                      <View style={[styles.badge, { backgroundColor: indisponivel ? C.warnBg : C.okBg }]}>
                        <View style={[styles.badgePonto, { backgroundColor: indisponivel ? C.warn : C.ok }]} />
                        <Text style={[styles.badgeTexto, { color: indisponivel ? C.warn : C.ok }]}>
                          {indisponivel ? "Indisponível" : `${l.quantidade} disponível(is)`}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              }}
            />

            <TouchableOpacity style={styles.sheetFechar} onPress={() => setSelecionado(null)} activeOpacity={0.85}>
              <Text style={styles.sheetFecharTexto}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ---------- Cadastro: abre no topo, longe do teclado ---------- */}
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
                <Avatar nome={nome} tamanho={64} />
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={styles.modalTitle}>Novo autor</Text>
                  <Text style={styles.modalSub} numberOfLines={2}>
                    {nome.trim() ? nome.trim() : "Preencha os dados para cadastrar."}
                  </Text>
                </View>
              </View>

              <Campo label="Nome" obrigatorio erro={tentouSalvar ? erros.nome : ""}>
                <TextInput
                  style={[styles.input, tentouSalvar && !!erros.nome && styles.inputErro]}
                  placeholder="Ex.: Machado de Assis"
                  placeholderTextColor={C.inkFaint}
                  value={nome}
                  onChangeText={setNome}
                  autoFocus
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => nacionalidadeRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </Campo>

              <Campo label="Nacionalidade" dica="Opcional.">
                <TextInput
                  ref={nacionalidadeRef}
                  style={styles.input}
                  placeholder="Ex.: Brasileira"
                  placeholderTextColor={C.inkFaint}
                  value={nacionalidade}
                  onChangeText={setNacionalidade}
                  autoCapitalize="sentences"
                  returnKeyType="next"
                  onSubmitEditing={() => dataRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </Campo>

              <Campo
                label="Data de nascimento"
                erro={tentouSalvar || dataNascimento.length === 10 ? erros.data : ""}
                dica="Opcional. Digite só os números: dia, mês e ano."
              >
                <TextInput
                  ref={dataRef}
                  style={[
                    styles.input,
                    (tentouSalvar || dataNascimento.length === 10) && !!erros.data && styles.inputErro,
                  ]}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor={C.inkFaint}
                  value={dataNascimento}
                  onChangeText={(t) => setDataNascimento(mascaraData(t))}
                  keyboardType="numeric"
                  maxLength={10}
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
                  <Text style={styles.btnSalvarTexto}>{saving ? "Salvando..." : "Cadastrar autor"}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>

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

  // Card de autor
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
  cardSub: { fontSize: 13, color: C.inkSoft, marginTop: 3 },
  contagem: {
    backgroundColor: C.bg,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  contagemTexto: { fontSize: 12, fontWeight: "700", color: C.inkSoft },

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

  // Sheet com os livros do autor
  sheetOverlay: { flex: 1, backgroundColor: "rgba(22,33,62,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    maxHeight: "82%",
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.line,
    marginBottom: 18,
  },
  sheetTopo: { flexDirection: "row", alignItems: "center" },
  sheetTitle: { fontSize: 22, fontWeight: "800", color: C.ink, letterSpacing: -0.4 },
  sheetSub: { fontSize: 13, color: C.inkSoft, marginTop: 3 },
  sheetSecao: { fontSize: 14, fontWeight: "700", color: C.ink, marginTop: 20, marginBottom: 4 },
  sheetFechar: {
    borderWidth: 1.5,
    borderColor: C.ink,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 24,
  },
  sheetFecharTexto: { color: C.ink, fontWeight: "700", fontSize: 15 },

  livroRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  livroCorpo: { flex: 1, marginLeft: 14 },
  livroTitulo: { fontSize: 15, fontWeight: "700", color: C.ink, lineHeight: 20 },
  livroAutor: { fontSize: 13, color: C.inkSoft, marginTop: 2 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  badgePonto: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  badgeTexto: { fontSize: 12, fontWeight: "700" },

  capa: {
    width: 44,
    height: 62,
    borderRadius: 5,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  capaLombada: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  capaLetra: { fontSize: 20, fontWeight: "800", color: "rgba(255,255,255,0.92)", marginLeft: 3 },

  // Modal de cadastro (ancorado no topo)
  modalOverlay: { flex: 1, backgroundColor: "rgba(22,33,62,0.5)", justifyContent: "flex-start" },
  modalCard: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 24,
    paddingBottom: 20,
    maxHeight: "92%",
  },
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

  modalActions: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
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