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

function corDoTitulo(titulo?: string) {
  const t = titulo || "?";
  let soma = 0;
  for (let i = 0; i < t.length; i++) soma += t.charCodeAt(i);
  return CORES[soma % CORES.length];
}

const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 56;

/* ---------- Componentes ---------- */
function Capa({ titulo }: { titulo?: string }) {
  return (
    <View style={[styles.capa, { backgroundColor: corDoTitulo(titulo) }]}>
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
export default function Categorias() {
  const [papel, setPapel] = useState("aluno");
  const [categorias, setCategorias] = useState<any[]>([]);
  const [livros, setLivros] = useState<any[]>([]);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Detalhe da categoria (lista de livros)
  const [selecionada, setSelecionada] = useState<any | null>(null);

  // Cadastro
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const descricaoRef = useRef<any>(null);

  const ehBibliotecario = papel === "bibliotecario";

  const load = useCallback(async () => {
    try {
      setErro("");
      const [cats, acervo, p] = await Promise.all([api.categorias(), api.livros(), getPapel()]);
      setCategorias(cats);
      setLivros(acervo);
      setPapel(p);
    } catch (e: any) {
      setErro(e.message || "Não foi possível carregar as categorias");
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

  const livrosDa = (categoriaId: number) => livros.filter((l) => l.categoria_id === categoriaId);

  const resetForm = () => {
    setNome(""); setDescricao(""); setTentouSalvar(false);
  };

  const fecharModal = () => {
    resetForm();
    setModalVisible(false);
  };

  const erroNome = !nome.trim() ? "Digite o nome da categoria." : "";

  const salvar = async () => {
    setTentouSalvar(true);
    if (erroNome) return;
    setSaving(true);
    try {
      await api.criarCategoria({ nome: nome.trim(), descricao: descricao.trim() || undefined });
      fecharModal();
      await load();
    } catch (e: any) {
      Alert.alert("Não foi possível salvar a categoria", e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.ink} />
      </View>
    );
  }

  const livrosSelecionada = selecionada ? livrosDa(selecionada.id) : [];
  const corSelecionada = selecionada
    ? CORES[categorias.findIndex((c) => c.id === selecionada.id) % CORES.length]
    : C.ink;

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <Text style={styles.title}>Categorias</Text>
        <Text style={styles.subtitle}>
          {categorias.length} {categorias.length === 1 ? "categoria" : "categorias"} · toque para ver os livros
        </Text>
      </View>

      {erro ? (
        <View style={styles.erroBox}>
          <Text style={styles.erroText}>{erro}</Text>
          <Text style={styles.erroHint}>Puxe a tela para baixo para tentar de novo.</Text>
        </View>
      ) : null}

      <FlatList
        data={categorias}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.ink]} tintColor={C.ink} />}
        ListEmptyComponent={
          <View style={styles.vazio}>
            <Text style={styles.vazioTexto}>
              {ehBibliotecario
                ? "Nenhuma categoria cadastrada. Toque em Nova categoria para começar."
                : "Nenhuma categoria cadastrada ainda."}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const qtd = livrosDa(item.id).length;
          return (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: CORES[index % CORES.length] }]}
              activeOpacity={0.85}
              onPress={() => setSelecionada(item)}
            >
              <View style={styles.cardLombada} />
              <View style={styles.cardContagem}>
                <Text style={styles.cardContagemTexto}>
                  {qtd} {qtd === 1 ? "livro" : "livros"}
                </Text>
              </View>
              <View>
                <Text style={styles.cardTitle} numberOfLines={2}>{item.nome}</Text>
                {item.descricao ? (
                  <Text style={styles.cardSub} numberOfLines={2}>{item.descricao}</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {ehBibliotecario && (
        <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)} activeOpacity={0.9}>
          <Text style={styles.fabMais}>+</Text>
          <Text style={styles.fabTexto}>Nova categoria</Text>
        </TouchableOpacity>
      )}

      {/* ---------- Livros da categoria ---------- */}
      <Modal
        visible={!!selecionada}
        transparent
        animationType="slide"
        onRequestClose={() => setSelecionada(null)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setSelecionada(null)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />

            <View style={styles.sheetTopo}>
              <View style={[styles.sheetSelo, { backgroundColor: corSelecionada }]}>
                <Text style={styles.sheetSeloLetra}>
                  {(selecionada?.nome || "?").trim().charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={styles.sheetTitle} numberOfLines={2}>{selecionada?.nome}</Text>
                <Text style={styles.sheetSub}>
                  {livrosSelecionada.length} {livrosSelecionada.length === 1 ? "livro nesta categoria" : "livros nesta categoria"}
                </Text>
              </View>
            </View>

            {selecionada?.descricao ? (
              <Text style={styles.sheetDescricao}>{selecionada.descricao}</Text>
            ) : null}

            <FlatList
              data={livrosSelecionada}
              keyExtractor={(l) => String(l.id)}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 }}
              ListEmptyComponent={
                <View style={styles.vazio}>
                  <Text style={styles.vazioTexto}>Ainda não há livros nesta categoria.</Text>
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
                        {l.autor_nome}{l.ano_publicacao ? ` · ${l.ano_publicacao}` : ""}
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

            <TouchableOpacity style={styles.sheetFechar} onPress={() => setSelecionada(null)} activeOpacity={0.85}>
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
                <View
                  style={[
                    styles.previa,
                    { backgroundColor: nome.trim() ? corDoTitulo(nome) : C.line },
                  ]}
                >
                  <Text style={[styles.previaLetra, !nome.trim() && { color: C.inkFaint }]}>
                    {nome.trim() ? nome.trim().charAt(0).toUpperCase() : "?"}
                  </Text>
                </View>
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={styles.modalTitle}>Nova categoria</Text>
                  <Text style={styles.modalSub} numberOfLines={2}>
                    {nome.trim() ? nome.trim() : "Dê um nome e, se quiser, uma descrição."}
                  </Text>
                </View>
              </View>

              <Campo label="Nome" obrigatorio erro={tentouSalvar ? erroNome : ""}>
                <TextInput
                  style={[styles.input, tentouSalvar && !!erroNome && styles.inputErro]}
                  placeholder="Ex.: Romance"
                  placeholderTextColor={C.inkFaint}
                  value={nome}
                  onChangeText={setNome}
                  autoFocus
                  autoCapitalize="sentences"
                  returnKeyType="next"
                  onSubmitEditing={() => descricaoRef.current?.focus()}
                  blurOnSubmit={false}
                />
              </Campo>

              <Campo label="Descrição" dica="Opcional. Aparece no card da categoria.">
                <TextInput
                  ref={descricaoRef}
                  style={[styles.input, { height: 88, textAlignVertical: "top" }]}
                  placeholder="Ex.: Histórias de amor e relações humanas"
                  placeholderTextColor={C.inkFaint}
                  value={descricao}
                  onChangeText={setDescricao}
                  multiline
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
                  <Text style={styles.btnSalvarTexto}>{saving ? "Salvando..." : "Adicionar categoria"}</Text>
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

  cabecalho: { marginBottom: 18 },
  title: { fontSize: 30, fontWeight: "800", color: C.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: C.inkSoft, marginTop: 2 },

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
    marginBottom: 14,
    borderLeftWidth: 4,
    borderLeftColor: C.warn,
  },
  erroText: { color: C.warn, fontWeight: "700" },
  erroHint: { color: "#9A3A34", fontSize: 12, marginTop: 4 },

  // Card de categoria (lombada de livro)
  card: {
    flex: 1,
    minHeight: 136,
    borderRadius: 18,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    padding: 16,
    paddingLeft: 22,
    justifyContent: "space-between",
    overflow: "hidden",
    ...sombra,
  },
  cardLombada: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 8,
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  cardContagem: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.22)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardContagemTexto: { color: "#fff", fontSize: 12, fontWeight: "700" },
  cardTitle: { fontSize: 17, fontWeight: "800", color: "#fff", marginTop: 14, letterSpacing: -0.2 },
  cardSub: { fontSize: 12, color: "rgba(255,255,255,0.85)", marginTop: 4, lineHeight: 16 },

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

  // Sheet com os livros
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
  sheetSelo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetSeloLetra: { color: "#fff", fontSize: 24, fontWeight: "800" },
  sheetTitle: { fontSize: 22, fontWeight: "800", color: C.ink, letterSpacing: -0.4 },
  sheetSub: { fontSize: 13, color: C.inkSoft, marginTop: 3 },
  sheetDescricao: { fontSize: 14, color: C.inkSoft, lineHeight: 20, marginTop: 14 },
  sheetFechar: {
    borderWidth: 1.5,
    borderColor: C.ink,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 24,
  },
  sheetFecharTexto: { color: C.ink, fontWeight: "700", fontSize: 15 },

  // Linha de livro dentro do sheet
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
  previa: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  previaLetra: { color: "#fff", fontSize: 28, fontWeight: "800" },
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