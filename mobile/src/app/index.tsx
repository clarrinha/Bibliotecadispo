import { useEffect, useState, useCallback } from "react";
import {
  View, Text, ScrollView, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity,
} from "react-native";
import { useRouter } from "expo-router";
import { api } from "../services/api";
import { isLoggedIn, getNome, getPapel, logout } from "../services/auth";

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
  const atrasado = (e: any) => new Date(e.data_devolucao_prevista) < new Date();

  if (checandoAuth || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C5CE7" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#6C5CE7"]} />}
    >
      <Text style={styles.greeting}>
        {saudacao()}{nome ? `, ${nome.split(" ")[0]}` : ""} 👋
      </Text>
      <Text style={styles.title}>{ehBibliotecario ? "Visão geral" : "Minhas leituras"}</Text>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryBox, { backgroundColor: "#F0EEFF" }]}>
          <Text style={[styles.summaryValue, { color: "#6C5CE7" }]}>{lendo.length}</Text>
          <Text style={styles.summaryLabel}>{ehBibliotecario ? "Em andamento" : "Lendo agora"}</Text>
        </View>
        <View style={[styles.summaryBox, { backgroundColor: "#E8FAF0" }]}>
          <Text style={[styles.summaryValue, { color: "#00B894" }]}>{lidas.length}</Text>
          <Text style={styles.summaryLabel}>{ehBibliotecario ? "Devolvidos" : "Já lidas"}</Text>
        </View>
      </View>

      {erro ? (
        <View style={styles.erroBox}>
          <Text style={styles.erroText}>{erro}</Text>
          <Text style={styles.erroHint}>Puxe a tela para baixo para tentar de novo.</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>{ehBibliotecario ? "Emprestados agora" : "Lendo agora"}</Text>
      {lendo.length === 0 ? (
        <Text style={styles.empty}>
          {ehBibliotecario ? "Nenhum empréstimo em andamento." : "Você não está lendo nenhum livro no momento."}
        </Text>
      ) : (
        lendo.map((e) => (
          <View key={e.id} style={styles.card}>
            <View style={[styles.cover, { backgroundColor: "#F0EEFF" }]}>
              <Text style={styles.coverIcon}>📖</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{e.livro_titulo}</Text>
              {ehBibliotecario ? <Text style={styles.cardSub}>Membro: {e.membro_nome}</Text> : null}
              <Text style={[styles.cardSub, atrasado(e) && styles.atrasadoText]}>
                Devolver até {formatarData(e.data_devolucao_prevista)}
              </Text>
              {atrasado(e) ? (
                <View style={styles.atrasadoBadge}>
                  <Text style={styles.atrasadoBadgeText}>Atrasado</Text>
                </View>
              ) : null}
            </View>
          </View>
        ))
      )}

      <Text style={styles.sectionTitle}>{ehBibliotecario ? "Devolvidos" : "Já lidas"}</Text>
      {lidas.length === 0 ? (
        <Text style={styles.empty}>
          {ehBibliotecario ? "Nenhuma devolução registrada ainda." : "Os livros que você devolver aparecem aqui."}
        </Text>
      ) : (
        lidas.map((e) => (
          <View key={e.id} style={styles.card}>
            <View style={[styles.cover, { backgroundColor: "#E8FAF0" }]}>
              <Text style={styles.coverIcon}>✅</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{e.livro_titulo}</Text>
              {ehBibliotecario ? <Text style={styles.cardSub}>Membro: {e.membro_nome}</Text> : null}
              <Text style={styles.cardSub}>Devolvido em {formatarData(e.data_devolucao_real)}</Text>
            </View>
          </View>
        ))
      )}

      {!ehBibliotecario && (
        <>
          <Text style={styles.sectionTitle}>Livros cadastrados</Text>
          {livros.length === 0 ? (
            <Text style={styles.empty}>Nenhum livro cadastrado ainda.</Text>
          ) : (
            livros.slice(0, 5).map((l) => (
              <View key={l.id} style={styles.card}>
                <View style={[styles.cover, { backgroundColor: "#F0EEFF" }]}>
                  <Text style={styles.coverIcon}>📚</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{l.titulo}</Text>
                  <Text style={styles.cardSub}>{l.autor_nome}</Text>
                  <Text style={styles.cardSub}>
                    {l.quantidade === 0 ? "Indisponível" : `${l.quantidade} disponível(is)`}
                  </Text>
                </View>
              </View>
            ))
          )}
          <TouchableOpacity style={styles.verTodos} onPress={() => router.push("/livros" as never)}>
            <Text style={styles.verTodosText}>Ver todos os livros e solicitar empréstimo</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7FB", paddingHorizontal: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F7F7FB" },
  greeting: { fontSize: 15, color: "#777", fontWeight: "600", marginTop: 4 },
  title: { fontSize: 28, fontWeight: "800", color: "#1A1A2E", marginTop: 2, marginBottom: 20 },
  summaryRow: { flexDirection: "row", gap: 12 },
  summaryBox: { flex: 1, borderRadius: 16, padding: 16 },
  summaryValue: { fontSize: 28, fontWeight: "800" },
  summaryLabel: { fontSize: 13, color: "#555", fontWeight: "600", marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#1A1A2E", marginTop: 28, marginBottom: 12 },
  empty: { color: "#999", fontSize: 14, marginBottom: 4 },
  erroBox: { backgroundColor: "#FFEDE8", borderRadius: 12, padding: 14, marginTop: 16 },
  erroText: { color: "#E17055", fontWeight: "700" },
  erroHint: { color: "#B5563F", fontSize: 12, marginTop: 4 },
  card: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#fff",
    borderRadius: 14, padding: 14, marginBottom: 12,
    shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  cover: { width: 46, height: 46, borderRadius: 12, justifyContent: "center", alignItems: "center", marginRight: 12 },
  coverIcon: { fontSize: 20 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#1A1A2E" },
  cardSub: { fontSize: 13, color: "#777", marginTop: 2 },
  atrasadoText: { color: "#E17055", fontWeight: "600" },
  atrasadoBadge: { alignSelf: "flex-start", backgroundColor: "#FFEDE8", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginTop: 8 },
  atrasadoBadgeText: { color: "#E17055", fontSize: 11, fontWeight: "700" },
  verTodos: { backgroundColor: "#6C5CE7", borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  verTodosText: { color: "#fff", fontWeight: "700", fontSize: 14 },
});