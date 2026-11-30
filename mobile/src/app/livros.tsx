import { useEffect, useState, useCallback, type ReactNode } from "react";
import {
  View, Text, FlatList, TouchableOpacity, Modal, TextInput, StyleSheet,
  RefreshControl, ActivityIndicator, Alert, ScrollView, Platform,
  Keyboard, Dimensions, StatusBar,
} from "react-native";
import { api } from "../services/api";
import { getPapel } from "../services/auth";

/* ---------- Paleta (a mesma da tela inicial) ---------- */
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

const CAPAS = ["#3D5A98", "#2F7F79", "#8A4F7D", "#B5573B", "#4C6B3C", "#5B4B8A", "#A1762B"];

function corDaCapa(titulo?: string) {
  const t = titulo || "?";
  let soma = 0;
  for (let i = 0; i < t.length; i++) soma += t.charCodeAt(i);
  return CAPAS[soma % CAPAS.length];
}

const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 8 : 56;

/* ---------- Componentes ---------- */
function Capa({ titulo, tamanho = "m" }: { titulo?: string; tamanho?: "m" | "g" }) {
  const g = tamanho === "g";
  const vazio = !titulo || !titulo.trim();
  return (
    <View
      style={[
        g ? styles.capaG : styles.capa,
        { backgroundColor: vazio ? C.line : corDaCapa(titulo) },
      ]}
    >
      <View style={styles.capaLombada} />
      <Text style={[g ? styles.capaLetraG : styles.capaLetra, vazio && { color: C.inkFaint }]}>
        {vazio ? "?" : titulo!.trim().charAt(0).toUpperCase()}
      </Text>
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
export default function Livros() {
  const [papel, setPapel] = useState("aluno");
  const [livros, setLivros] = useState<any[]>([]);
  const [autores, setAutores] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [busca, setBusca] = useState("");
  const [soDisponiveis, setSoDisponiveis] = useState(false);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  // Formulário
  const [titulo, setTitulo] = useState("");
  const [ano, setAno] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  const [descricao, setDescricao] = useState("");
  const [selecionado, setSelecionado] = useState<any | null>(null);
  const [tecladoAltura, setTecladoAltura] = useState(0);

  // Acompanha o teclado para o formulário nunca ficar escondido atrás dele
  useEffect(() => {
    const mostrar = Keyboard.addListener("keyboardDidShow", (e) => setTecladoAltura(e.endCoordinates.height));
    const esconder = Keyboard.addListener("keyboardDidHide", () => setTecladoAltura(0));
    return () => {
      mostrar.remove();
      esconder.remove();
    };
  }, []);
  const [autorId, setAutorId] = useState<number | null>(null);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [tentouSalvar, setTentouSalvar] = useState(false);

  const ehBibliotecario = papel === "bibliotecario";

  const load = useCallback(async () => {
    try {
      setErro("");
      const p = await getPapel();
      setPapel(p);
      if (p === "bibliotecario") {
        // O formulário de cadastro precisa das listas de autores e categorias
        const [l, a, c] = await Promise.all([api.livros(), api.autores(), api.categorias()]);
        setLivros(l); setAutores(a); setCategorias(c);
      } else {
        setLivros(await api.livros());
      }
    } catch (e: any) {
      setErro(e.message || "Não foi possível carregar os livros");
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

  const [solicitandoId, setSolicitandoId] = useState<number | null>(null);

  const solicitar = async (livro: any) => {
    setSolicitandoId(livro.id);
    try {
      await api.criarReserva(livro.id);
      Alert.alert(
        "Solicitação enviada",
        `Você pediu "${livro.titulo}". O bibliotecário vai analisar. Acompanhe em Meus empréstimos.`
      );
    } catch (e: any) {
      Alert.alert("Não foi possível solicitar", e.message);
    } finally {
      setSolicitandoId(null);
    }
  };

  const resetForm = () => {
    setTitulo(""); setAno(""); setQuantidade(1); setDescricao("");
    setAutorId(null); setCategoriaId(null); setTentouSalvar(false);
  };

  const fecharModal = () => {
    resetForm();
    setModalVisible(false);
  };

  const erros = {
    titulo: !titulo.trim() ? "Digite o título do livro." : "",
    autor: !autorId ? "Escolha um autor." : "",
    categoria: !categoriaId ? "Escolha uma categoria." : "",
  };

  const salvar = async () => {
    setTentouSalvar(true);
    if (erros.titulo || erros.autor || erros.categoria) return;
    if (autorId === null || categoriaId === null) return;
    setSaving(true);
    try {
      const dados: any = {
        titulo: titulo.trim(),
        ano_publicacao: ano ? Number(ano) : undefined,
        autor_id: autorId,
        categoria_id: categoriaId,
        quantidade: quantidade || 1,
        descricao: descricao.trim() || undefined,
      };
      await api.criarLivro(dados);
      fecharModal();
      await load();
    } catch (e: any) {
      Alert.alert("Não foi possível salvar o livro", e.message);
    } finally {
      setSaving(false);
    }
  };

  const termo = busca.trim().toLowerCase();
  const filtrados = livros.filter((l) => {
    if (soDisponiveis && l.quantidade === 0) return false;
    if (!termo) return true;
    return [l.titulo, l.autor_nome, l.categoria_nome].some((campo) =>
      String(campo || "").toLowerCase().includes(termo)
    );
  });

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
        <Text style={styles.title}>Livros</Text>
        <Text style={styles.subtitle}>
          {livros.length} {livros.length === 1 ? "título no acervo" : "títulos no acervo"}
        </Text>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Buscar por título, autor ou categoria"
        placeholderTextColor={C.inkFaint}
        value={busca}
        onChangeText={setBusca}
      />

      <View style={styles.filtroRow}>
        <TouchableOpacity
          style={[styles.filtro, !soDisponiveis && styles.filtroAtivo]}
          onPress={() => setSoDisponiveis(false)}
          activeOpacity={0.8}
        >
          <Text style={[styles.filtroTexto, !soDisponiveis && styles.filtroTextoAtivo]}>Todos</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filtro, soDisponiveis && styles.filtroAtivo]}
          onPress={() => setSoDisponiveis(true)}
          activeOpacity={0.8}
        >
          <Text style={[styles.filtroTexto, soDisponiveis && styles.filtroTextoAtivo]}>Disponíveis</Text>
        </TouchableOpacity>
      </View>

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
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.ink]} tintColor={C.ink} />}
        ListEmptyComponent={
          <View style={styles.vazio}>
            <Text style={styles.vazioTexto}>
              {termo || soDisponiveis
                ? "Nenhum livro encontrado com esses filtros."
                : ehBibliotecario
                  ? "Nenhum livro cadastrado. Toque em Novo livro para começar."
                  : "Nenhum livro cadastrado ainda."}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const indisponivel = item.quantidade === 0;
          return (
            <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => setSelecionado(item)}>
              <Capa titulo={item.titulo} />
              <View style={styles.cardCorpo}>
                <Text style={styles.cardTitle} numberOfLines={2}>{item.titulo}</Text>
                <Text style={styles.cardSub} numberOfLines={1}>{item.autor_nome}</Text>
                <Text style={styles.cardCategoria} numberOfLines={1}>{item.categoria_nome}</Text>
                {item.descricao ? (
                  <Text style={styles.cardDescricao} numberOfLines={2}>{item.descricao}</Text>
                ) : null}

                <View style={styles.badgeRow}>
                  <View style={[styles.badge, { backgroundColor: indisponivel ? C.warnBg : C.okBg }]}>
                    <View style={[styles.badgePonto, { backgroundColor: indisponivel ? C.warn : C.ok }]} />
                    <Text style={[styles.badgeTexto, { color: indisponivel ? C.warn : C.ok }]}>
                      {indisponivel ? "Indisponível" : `${item.quantidade} disponível(is)`}
                    </Text>
                  </View>
                  {item.ano_publicacao ? (
                    <View style={styles.badgeNeutro}>
                      <Text style={styles.badgeNeutroTexto}>{item.ano_publicacao}</Text>
                    </View>
                  ) : null}
                  <View style={styles.badgeNeutro}>
                    <Text style={styles.badgeNeutroTexto}>Cód. {item.id}</Text>
                  </View>
                </View>

                {!ehBibliotecario && (
                  <TouchableOpacity
                    style={[styles.solicitarButton, indisponivel && styles.solicitarButtonAlt]}
                    onPress={() => solicitar(item)}
                    disabled={solicitandoId === item.id}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.solicitarText, indisponivel && styles.solicitarTextAlt]}>
                      {solicitandoId === item.id
                        ? "Enviando..."
                        : indisponivel
                          ? "Reservar"
                          : "Solicitar empréstimo"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {ehBibliotecario && (
        <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)} activeOpacity={0.9}>
          <Text style={styles.fabMais}>+</Text>
          <Text style={styles.fabTexto}>Novo livro</Text>
        </TouchableOpacity>
      )}

      {/* ---------- Detalhe do livro ---------- */}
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
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.sheetTopo}>
                <Capa titulo={selecionado?.titulo} tamanho="g" />
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={styles.sheetTitle} numberOfLines={4}>{selecionado?.titulo}</Text>
                  <Text style={styles.sheetAutor} numberOfLines={2}>{selecionado?.autor_nome}</Text>
                  <Text style={styles.sheetMeta} numberOfLines={1}>
                    {[selecionado?.categoria_nome, selecionado?.ano_publicacao].filter(Boolean).join(" · ")}
                  </Text>
                  {selecionado ? (
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: selecionado.quantidade === 0 ? C.warnBg : C.okBg, marginTop: 10 },
                      ]}
                    >
                      <View
                        style={[
                          styles.badgePonto,
                          { backgroundColor: selecionado.quantidade === 0 ? C.warn : C.ok },
                        ]}
                      />
                      <Text
                        style={[
                          styles.badgeTexto,
                          { color: selecionado.quantidade === 0 ? C.warn : C.ok },
                        ]}
                      >
                        {selecionado.quantidade === 0 ? "Indisponível" : `${selecionado.quantidade} disponível(is)`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <Text style={styles.sheetSecao}>Sobre o livro</Text>
              {selecionado?.descricao ? (
                <Text style={styles.sheetDescricao}>{selecionado.descricao}</Text>
              ) : (
                <Text style={styles.sheetSemDescricao}>Este livro ainda não tem uma descrição.</Text>
              )}

              {!ehBibliotecario && selecionado ? (
                <TouchableOpacity
                  style={[
                    styles.solicitarButton,
                    styles.sheetBotao,
                    selecionado.quantidade === 0 && styles.solicitarButtonAlt,
                  ]}
                  onPress={() => solicitar(selecionado)}
                  disabled={solicitandoId === selecionado.id}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.solicitarText, selecionado.quantidade === 0 && styles.solicitarTextAlt]}>
                    {solicitandoId === selecionado.id
                      ? "Enviando..."
                      : selecionado.quantidade === 0
                        ? "Reservar"
                        : "Solicitar empréstimo"}
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity style={styles.sheetFechar} onPress={() => setSelecionado(null)} activeOpacity={0.85}>
                <Text style={styles.sheetFecharTexto}>Fechar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ---------- Cadastro de livro ---------- */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={fecharModal}
        statusBarTranslucent
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                paddingTop: TOPO_SEGURO,
                maxHeight: Dimensions.get("window").height - tecladoAltura - 16,
              },
            ]}
          >

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Cabeçalho com prévia da capa */}
              <View style={styles.modalTopo}>
                <Capa titulo={titulo} tamanho="g" />
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={styles.modalTitle}>Novo livro</Text>
                  <Text style={styles.modalSub}>
                    {titulo.trim() ? titulo.trim() : "Preencha os dados para adicionar ao acervo."}
                  </Text>
                </View>
              </View>

              <Campo label="Título" obrigatorio erro={tentouSalvar ? erros.titulo : ""}>
                <TextInput
                  style={[styles.input, tentouSalvar && !!erros.titulo && styles.inputErro]}
                  placeholder="Ex.: Dom Casmurro"
                  placeholderTextColor={C.inkFaint}
                  value={titulo}
                  onChangeText={setTitulo}
                />
              </Campo>

              <View style={styles.linhaDupla}>
                <View style={{ flex: 1 }}>
                  <Campo label="Ano de publicação">
                    <TextInput
                      style={styles.input}
                      placeholder="Ex.: 1899"
                      placeholderTextColor={C.inkFaint}
                      value={ano}
                      onChangeText={(t) => setAno(t.replace(/[^0-9]/g, ""))}
                      keyboardType="numeric"
                      maxLength={4}
                    />
                  </Campo>
                </View>
                <View style={{ width: 16 }} />
                <View style={{ flex: 1 }}>
                  <Campo label="Exemplares">
                    <View style={styles.stepper}>
                      <TouchableOpacity
                        style={styles.stepperBtn}
                        onPress={() => setQuantidade((q) => Math.max(1, q - 1))}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.stepperBtnTexto}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.stepperValor}>{quantidade}</Text>
                      <TouchableOpacity
                        style={styles.stepperBtn}
                        onPress={() => setQuantidade((q) => Math.min(99, q + 1))}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.stepperBtnTexto}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </Campo>
                </View>
              </View>

              <Campo label="Autor" obrigatorio erro={tentouSalvar ? erros.autor : ""}>
                {autores.length === 0 ? (
                  <Text style={styles.semOpcoes}>Nenhum autor cadastrado ainda.</Text>
                ) : (
                  <View style={styles.chipRow}>
                    {autores.map((a) => {
                      const sel = autorId === a.id;
                      return (
                        <TouchableOpacity
                          key={a.id}
                          style={[styles.chip, sel && styles.chipSelected]}
                          onPress={() => setAutorId(a.id)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.chipText, sel && styles.chipTextSelected]}>
                            {sel ? "✓  " : ""}{a.nome}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </Campo>

              <Campo label="Categoria" obrigatorio erro={tentouSalvar ? erros.categoria : ""}>
                {categorias.length === 0 ? (
                  <Text style={styles.semOpcoes}>Nenhuma categoria cadastrada ainda.</Text>
                ) : (
                  <View style={styles.chipRow}>
                    {categorias.map((c) => {
                      const sel = categoriaId === c.id;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={[styles.chip, sel && styles.chipSelected]}
                          onPress={() => setCategoriaId(c.id)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.chipText, sel && styles.chipTextSelected]}>
                            {sel ? "✓  " : ""}{c.nome}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </Campo>

              <Campo
                label="Descrição"
                dica={`Opcional. Aparece quando alguém toca no livro. ${descricao.length}/300`}
              >
                <TextInput
                  style={[styles.input, styles.inputMultilinha]}
                  placeholder="Uma breve sinopse do livro"
                  placeholderTextColor={C.inkFaint}
                  value={descricao}
                  onChangeText={setDescricao}
                  multiline
                  maxLength={300}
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
                  <Text style={styles.btnSalvarTexto}>{saving ? "Salvando..." : "Adicionar livro"}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>

          {/* Toque na área escura abaixo para fechar */}
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={fecharModal} />
        </View>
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

  filtroRow: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 16 },
  filtro: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  filtroAtivo: { backgroundColor: C.ink, borderColor: C.ink },
  filtroTexto: { fontSize: 13, fontWeight: "700", color: C.inkSoft },
  filtroTextoAtivo: { color: "#fff" },

  vazio: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderStyle: "dashed",
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginTop: 8,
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

  // Card de livro
  card: {
    flexDirection: "row",
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    ...sombra,
  },
  cardCorpo: { flex: 1, marginLeft: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.ink, lineHeight: 21 },
  cardSub: { fontSize: 13, color: C.inkSoft, marginTop: 3 },
  cardCategoria: { fontSize: 12, color: C.inkFaint, marginTop: 1 },

  capa: {
    width: 56,
    height: 78,
    borderRadius: 6,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  capaG: {
    width: 84,
    height: 116,
    borderRadius: 8,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  capaLombada: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  capaLetra: { fontSize: 26, fontWeight: "800", color: "rgba(255,255,255,0.92)", marginLeft: 4 },
  capaLetraG: { fontSize: 38, fontWeight: "800", color: "rgba(255,255,255,0.92)", marginLeft: 5 },

  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgePonto: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  badgeTexto: { fontSize: 12, fontWeight: "700" },
  badgeNeutro: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: C.bg,
  },
  badgeNeutroTexto: { fontSize: 12, fontWeight: "600", color: C.inkSoft },

  solicitarButton: {
    alignSelf: "flex-start",
    backgroundColor: C.ink,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  solicitarButtonAlt: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: C.ink },
  solicitarText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  solicitarTextAlt: { color: C.ink },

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

  cardDescricao: { fontSize: 13, color: C.inkSoft, marginTop: 8, lineHeight: 18 },
  campoDica: { fontSize: 12, color: C.inkFaint, marginTop: 6 },
  inputMultilinha: { height: 104, textAlignVertical: "top" },

  // Detalhe do livro
  sheetOverlay: { flex: 1, backgroundColor: "rgba(22,33,62,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    maxHeight: "88%",
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.line,
    marginBottom: 18,
  },
  sheetTopo: { flexDirection: "row", alignItems: "flex-start" },
  sheetTitle: { fontSize: 22, fontWeight: "800", color: C.ink, letterSpacing: -0.4, lineHeight: 27 },
  sheetAutor: { fontSize: 15, color: C.inkSoft, marginTop: 6, fontWeight: "600" },
  sheetMeta: { fontSize: 13, color: C.inkFaint, marginTop: 3 },
  sheetSecao: { fontSize: 14, fontWeight: "800", color: C.ink, marginTop: 24, marginBottom: 8 },
  sheetDescricao: { fontSize: 15, color: C.inkSoft, lineHeight: 23 },
  sheetSemDescricao: { fontSize: 14, color: C.inkFaint, fontStyle: "italic" },
  sheetBotao: { alignSelf: "stretch", alignItems: "center", paddingVertical: 14, marginTop: 24 },
  sheetFechar: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 12,
    marginBottom: 28,
  },
  sheetFecharTexto: { color: C.inkSoft, fontWeight: "700", fontSize: 15 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(22,33,62,0.5)", justifyContent: "flex-start" },
  modalCard: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 24,
  },
  modalTopo: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  modalTitle: { fontSize: 24, fontWeight: "800", color: C.ink, letterSpacing: -0.4 },
  modalSub: { fontSize: 14, color: C.inkSoft, marginTop: 4, lineHeight: 19 },

  campo: { marginBottom: 18 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink, marginBottom: 8 },
  campoErro: { fontSize: 12, color: C.warn, fontWeight: "600", marginTop: 6 },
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
  linhaDupla: { flexDirection: "row" },

  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    backgroundColor: C.field,
    paddingHorizontal: 6,
    height: 50,
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
    ...sombra,
  },
  stepperBtnTexto: { fontSize: 20, fontWeight: "700", color: C.ink, lineHeight: 22 },
  stepperValor: { fontSize: 17, fontWeight: "800", color: C.ink },

  semOpcoes: { fontSize: 13, color: C.inkFaint },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 15,
    backgroundColor: C.field,
  },
  chipSelected: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontSize: 13, color: C.inkSoft, fontWeight: "600" },
  chipTextSelected: { color: "#fff" },

  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 6,
    paddingBottom: 28,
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