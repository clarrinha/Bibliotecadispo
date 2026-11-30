import { useEffect, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { api } from "../services/api";
import { isLoggedIn, getNome, getPapel, logout } from "../services/auth";

/* ---------- Paleta ---------- */
const C = {
  bg: "#F3F5F9",
  ink: "#16213E",       // azul-tinta (texto e hero)
  inkSoft: "#5B6785",
  inkFaint: "#97A0B8",
  card: "#FFFFFF",
  line: "#E4E8F0",
  accent: "#F2A93B",    // âmbar, cor de marcador de página
  ok: "#1F9D7A",
  okBg: "#E3F5EE",
  warn: "#D6453D",
  warnBg: "#FDECEA",
  soon: "#B7791F",
  soonBg: "#FDF3DC",
};

// Cores das lombadas dos livros (escolhidas pelo título, sempre a mesma por livro)
const CAPAS = ["#3D5A98", "#2F7F79", "#8A4F7D", "#B5573B", "#4C6B3C", "#5B4B8A", "#A1762B"];

function corDaCapa(titulo?: string) {
  const t = titulo || "?";
  let soma = 0;
  for (let i = 0; i < t.length; i++) soma += t.charCodeAt(i);
  return CAPAS[soma % CAPAS.length];
}

/* ---------- Helpers ---------- */
function saudacao() {
  const hora = new Date().getHours();
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

function formatarData(valor?: string | null) {
  if (!valor) return "";
  return new Date(valor).toLocaleDateString("pt-BR");
}

function diasPara(valor?: string | null) {
  if (!valor) return 0;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const alvo = new Date(valor);
  alvo.setHours(0, 0, 0, 0);
  return Math.round((alvo.getTime() - hoje.getTime()) / 86400000);
}

function prazo(valor?: string | null) {
  const d = diasPara(valor);
  if (d < 0) {
    const n = Math.abs(d);
    return { texto: `Atrasado há ${n} ${n === 1 ? "dia" : "dias"}`, cor: C.warn, fundo: C.warnBg };
  }
  if (d === 0) return { texto: "Vence hoje", cor: C.soon, fundo: C.soonBg };
  if (d <= 3) return { texto: `Vence em ${d} ${d === 1 ? "dia" : "dias"}`, cor: C.soon, fundo: C.soonBg };
  return { texto: `${d} dias restantes`, cor: C.ok, fundo: C.okBg };
}

/* ---------- Componentes ---------- */
function Capa({ titulo, cor, opaca }: { titulo?: string; cor?: string; opaca?: boolean }) {
  const fundo = cor || corDaCapa(titulo);
  return (
    <View style={[styles.capa, { backgroundColor: fundo, opacity: opaca ? 0.55 : 1 }]}>
      <View style={styles.capaLombada} />
      <Text style={styles.capaLetra}>{(titulo || "?").trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

function Selo({ texto, cor, fundo }: { texto: string; cor: string; fundo: string }) {
  return (
    <View style={[styles.selo, { backgroundColor: fundo }]}>
      <View style={[styles.seloPonto, { backgroundColor: cor }]} />
      <Text style={[styles.seloTexto, { color: cor }]}>{texto}</Text>
    </View>
  );
}

function Secao({ titulo, contagem }: { titulo: string; contagem?: number }) {
  return (
    <View style={styles.secaoRow}>
      <Text style={styles.secaoTitulo}>{titulo}</Text>
      {typeof contagem === "number" ? (
        <View style={styles.secaoContagem}>
          <Text style={styles.secaoContagemTexto}>{contagem}</Text>
        </View>
      ) : null}
    </View>
  );
}

/* ---------- Tela ---------- */
export default function Index() {
  const router = useRouter();
  const [checandoAuth, setChecandoAuth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [emprestimos, setEmprestimos] = useState<any[]>([]);
  const [nome, setNome] = useState("");
  const [papel, setPapel] = useState("aluno");
  const [erro, setErro] = useState("");
  const [livros, setLivros] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      setErro("");
      const [lista, n, p, acervo] = await Promise.all([
        api.emprestimos(), getNome(), getPapel(), api.livros(),
      ]);
      setEmprestimos(lista);
      setLivros(acervo);
      setNome(n);
      setPapel(p);
    } catch (e: any) {
      // Sessão expirada: volta para o login
      if (/token/i.test(e.message || "")) {
        await logout();
        router.replace("/login" as never);
        return;
      }
      setErro(e.message || "Não foi possível carregar");
    }
  }, [router]);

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

  const ehBibliotecario = papel === "bibliotecario";
  const lendo = emprestimos.filter((e) => e.status !== "devolvido");
  const lidas = emprestimos.filter((e) => e.status === "devolvido");
  const atrasados = lendo.filter((e) => diasPara(e.data_devolucao_prevista) < 0).length;

  if (checandoAuth || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.ink} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.ink]} tintColor={C.ink} />}
    >
      {/* Cabeçalho */}
      <Text style={styles.greeting}>
        {saudacao()}{nome ? `, ${nome.split(" ")[0]}` : ""}
      </Text>
      <Text style={styles.title}>{ehBibliotecario ? "Visão geral da biblioteca" : "Suas leituras"}</Text>

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.heroMarcador} />
        <View style={styles.heroCol}>
          <Text style={styles.heroNumero}>{lendo.length}</Text>
          <Text style={styles.heroLabel}>{ehBibliotecario ? "em andamento" : "lendo agora"}</Text>
        </View>
        <View style={styles.heroDivisor} />
        <View style={styles.heroCol}>
          <Text style={styles.heroNumero}>{lidas.length}</Text>
          <Text style={styles.heroLabel}>{ehBibliotecario ? "devolvidos" : "já lidos"}</Text>
        </View>
        {atrasados > 0 ? (
          <>
            <View style={styles.heroDivisor} />
            <View style={styles.heroCol}>
              <Text style={[styles.heroNumero, { color: C.accent }]}>{atrasados}</Text>
              <Text style={styles.heroLabel}>{atrasados === 1 ? "atrasado" : "atrasados"}</Text>
            </View>
          </>
        ) : null}
      </View>

      {erro ? (
        <View style={styles.erroBox}>
          <Text style={styles.erroText}>{erro}</Text>
          <Text style={styles.erroHint}>Puxe a tela para baixo para tentar de novo.</Text>
        </View>
      ) : null}

      {/* Lendo agora */}
      <Secao titulo={ehBibliotecario ? "Emprestados agora" : "Lendo agora"} contagem={lendo.length} />
      {lendo.length === 0 ? (
        <View style={styles.vazio}>
          <Text style={styles.vazioTexto}>
            {ehBibliotecario ? "Nenhum empréstimo em andamento." : "Você não está lendo nenhum livro no momento."}
          </Text>
        </View>
      ) : (
        lendo.map((e) => {
          const p = prazo(e.data_devolucao_prevista);
          return (
            <View key={e.id} style={styles.card}>
              <Capa titulo={e.livro_titulo} />
              <View style={styles.cardCorpo}>
                <Text style={styles.cardTitle} numberOfLines={2}>{e.livro_titulo}</Text>
                {ehBibliotecario ? <Text style={styles.cardSub}>{e.membro_nome}</Text> : null}
                <Text style={styles.cardSub}>Devolver até {formatarData(e.data_devolucao_prevista)}</Text>
                <Selo texto={p.texto} cor={p.cor} fundo={p.fundo} />
              </View>
            </View>
          );
        })
      )}

      {/* Já lidas */}
      <Secao titulo={ehBibliotecario ? "Devolvidos" : "Já lidos"} contagem={lidas.length} />
      {lidas.length === 0 ? (
        <View style={styles.vazio}>
          <Text style={styles.vazioTexto}>
            {ehBibliotecario ? "Nenhuma devolução registrada ainda." : "Os livros que você devolver aparecem aqui."}
          </Text>
        </View>
      ) : (
        lidas.map((e) => (
          <View key={e.id} style={styles.card}>
            <Capa titulo={e.livro_titulo} opaca />
            <View style={styles.cardCorpo}>
              <Text style={styles.cardTitle} numberOfLines={2}>{e.livro_titulo}</Text>
              {ehBibliotecario ? <Text style={styles.cardSub}>{e.membro_nome}</Text> : null}
              <Text style={styles.cardSub}>Devolvido em {formatarData(e.data_devolucao_real)}</Text>
            </View>
          </View>
        ))
      )}

      {/* Acervo (aluno) */}
      {!ehBibliotecario && (
        <>
          <Secao titulo="Do acervo" />
          {livros.length === 0 ? (
            <View style={styles.vazio}>
              <Text style={styles.vazioTexto}>Nenhum livro cadastrado ainda.</Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.acervoLista}
            >
              {livros.slice(0, 8).map((l) => {
                const disponivel = l.quantidade > 0;
                return (
                  <View key={l.id} style={styles.livroCard}>
                    <View style={[styles.livroCapa, { backgroundColor: corDaCapa(l.titulo) }]}>
                      <View style={styles.capaLombada} />
                      <Text style={styles.livroCapaLetra}>{(l.titulo || "?").trim().charAt(0).toUpperCase()}</Text>
                    </View>
                    <Text style={styles.livroTitulo} numberOfLines={2}>{l.titulo}</Text>
                    <Text style={styles.livroAutor} numberOfLines={1}>{l.autor_nome}</Text>
                    <Text style={[styles.livroDisp, { color: disponivel ? C.ok : C.warn }]}>
                      {disponivel ? `${l.quantidade} disponível(is)` : "Indisponível"}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          )}
          <TouchableOpacity
            style={styles.botao}
            activeOpacity={0.85}
            onPress={() => router.push("/livros" as never)}
          >
            <Text style={styles.botaoTexto}>Ver todos os livros e pedir empréstimo</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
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
  container: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 48 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: C.bg },

  greeting: { fontSize: 15, color: C.inkSoft, fontWeight: "500" },
  title: { fontSize: 30, fontWeight: "800", color: C.ink, marginTop: 2, marginBottom: 20, letterSpacing: -0.5 },

  // Hero
  hero: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.ink,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 24,
    overflow: "hidden",
  },
  heroMarcador: {
    position: "absolute",
    top: 0,
    right: 28,
    width: 14,
    height: 34,
    backgroundColor: C.accent,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  heroCol: { flex: 1 },
  heroNumero: { fontSize: 38, fontWeight: "800", color: "#fff", letterSpacing: -1 },
  heroLabel: { fontSize: 13, color: "#B8C0DA", fontWeight: "500", marginTop: 2 },
  heroDivisor: { width: 1, alignSelf: "stretch", backgroundColor: "#2E3A62", marginHorizontal: 16 },

  // Seções
  secaoRow: { flexDirection: "row", alignItems: "center", marginTop: 32, marginBottom: 14 },
  secaoTitulo: { fontSize: 19, fontWeight: "800", color: C.ink, letterSpacing: -0.3 },
  secaoContagem: {
    marginLeft: 10,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 7,
    backgroundColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  secaoContagemTexto: { fontSize: 12, fontWeight: "700", color: C.inkSoft },

  // Vazio
  vazio: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderStyle: "dashed",
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  vazioTexto: { color: C.inkFaint, fontSize: 14, textAlign: "center" },

  // Erro
  erroBox: {
    backgroundColor: C.warnBg,
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
    borderLeftWidth: 4,
    borderLeftColor: C.warn,
  },
  erroText: { color: C.warn, fontWeight: "700" },
  erroHint: { color: "#9A3A34", fontSize: 12, marginTop: 4 },

  // Cards de empréstimo
  card: {
    flexDirection: "row",
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    ...sombra,
  },
  cardCorpo: { flex: 1, marginLeft: 14, justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.ink, lineHeight: 21 },
  cardSub: { fontSize: 13, color: C.inkSoft, marginTop: 3 },

  // Capa (lombada de livro)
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
  capaLombada: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  capaLetra: { fontSize: 26, fontWeight: "800", color: "rgba(255,255,255,0.92)", marginLeft: 4 },

  // Selo de prazo
  selo: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 10,
  },
  seloPonto: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  seloTexto: { fontSize: 12, fontWeight: "700" },

  // Acervo (carrossel)
  acervoLista: { paddingRight: 20 },
  livroCard: { width: 128, marginRight: 14 },
  livroCapa: {
    width: 128,
    height: 176,
    borderRadius: 10,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginBottom: 10,
    ...sombra,
  },
  livroCapaLetra: { fontSize: 52, fontWeight: "800", color: "rgba(255,255,255,0.92)", marginLeft: 6 },
  livroTitulo: { fontSize: 14, fontWeight: "700", color: C.ink, lineHeight: 18 },
  livroAutor: { fontSize: 12, color: C.inkSoft, marginTop: 2 },
  livroDisp: { fontSize: 12, fontWeight: "700", marginTop: 6 },

  // Botão
  botao: {
    backgroundColor: C.ink,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 20,
  },
  botaoTexto: { color: "#fff", fontWeight: "700", fontSize: 15 },
});