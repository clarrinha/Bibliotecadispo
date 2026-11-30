import { useEffect, useRef, useState } from "react";
import {
  Animated, Dimensions, Modal, Platform, Pressable, StatusBar, StyleSheet, Text,
  TouchableOpacity, View,
} from "react-native";
import { useRouter, usePathname } from "expo-router";
import { getNome, getPapel, logout } from "../services/auth";

/* ---------- Paleta (a mesma das telas) ---------- */
const C = {
  bg: "#F3F5F9",
  ink: "#16213E",
  inkSoft: "#5B6785",
  inkFaint: "#97A0B8",
  card: "#FFFFFF",
  line: "#E4E8F0",
  accent: "#F2A93B",
  warn: "#D6453D",
  warnBg: "#FDECEA",
};

const CORES = ["#3D5A98", "#2F7F79", "#8A4F7D", "#B5573B", "#4C6B3C", "#5B4B8A", "#A1762B"];

function corDoAvatar(nome?: string) {
  const t = nome || "?";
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

const LARGURA = Math.min(Dimensions.get("window").width * 0.8, 330);
const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 20 : 64;

type Item = { label: string; route: string };

// Telas de consulta: todos os usuários
const ITENS_COMUNS: Item[] = [
  { label: "Início", route: "/" },
  { label: "Livros", route: "/livros" },
  { label: "Autores", route: "/autores" },
  { label: "Categorias", route: "/categorias" },
];

// Só o bibliotecário vê a lista de membros
const ITEM_MEMBROS: Item = { label: "Membros", route: "/membros" };

const ITEM_EMPRESTIMOS_ALUNO: Item = { label: "Meus empréstimos", route: "/emprestimos" };
const ITEM_EMPRESTIMOS_BIBLIOTECARIO: Item = { label: "Empréstimos", route: "/emprestimos" };

function itensDo(ehBibliotecario: boolean): Item[] {
  return ehBibliotecario
    ? [...ITENS_COMUNS, ITEM_MEMBROS, ITEM_EMPRESTIMOS_BIBLIOTECARIO]
    : [...ITENS_COMUNS, ITEM_EMPRESTIMOS_ALUNO];
}

export default function HeaderMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [papel, setPapel] = useState("aluno");
  const [nome, setNome] = useState("");
  const deslocamento = useRef(new Animated.Value(LARGURA)).current;

  // Anima a entrada do painel sempre que ele abre
  useEffect(() => {
    if (visible) {
      deslocamento.setValue(LARGURA);
      Animated.timing(deslocamento, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    }
  }, [visible, deslocamento]);

  const abrir = async () => {
    setPapel(await getPapel());
    setNome(await getNome());
    setVisible(true);
  };

  const fechar = (depois?: () => void) => {
    Animated.timing(deslocamento, { toValue: LARGURA, duration: 180, useNativeDriver: true }).start(() => {
      setVisible(false);
      depois?.();
    });
  };

  const ir = (route: string) => fechar(() => router.replace(route as never));

  const sair = () =>
    fechar(async () => {
      await logout();
      router.replace("/login" as never);
    });

  const ehBibliotecario = papel === "bibliotecario";
  const itens = itensDo(ehBibliotecario);

  return (
    <>
      <TouchableOpacity
        style={styles.trigger}
        onPress={abrir}
        activeOpacity={0.8}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={styles.dots}>⋮</Text>
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={() => fechar()}>
        <View style={styles.root}>
          <Pressable style={styles.overlay} onPress={() => fechar()} />

          <Animated.View style={[styles.panel, { transform: [{ translateX: deslocamento }] }]}>
            {/* Perfil */}
            <View style={[styles.perfil, { paddingTop: TOPO_SEGURO }]}>
              <View style={styles.perfilMarcador} />
              <View style={[styles.avatar, { backgroundColor: corDoAvatar(nome) }]}>
                <Text style={styles.avatarText}>{iniciais(nome)}</Text>
              </View>
              <Text style={styles.nome} numberOfLines={1}>{nome || "Usuário"}</Text>
              <View style={styles.papelPill}>
                <Text style={styles.papelTexto}>{ehBibliotecario ? "Bibliotecário" : "Aluno"}</Text>
              </View>
            </View>

            {/* Navegação */}
            <View style={styles.lista}>
              {itens.map((item) => {
                const ativo = pathname === item.route;
                return (
                  <TouchableOpacity
                    key={item.route}
                    style={[styles.item, ativo && styles.itemAtivo]}
                    onPress={() => ir(item.route)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.itemBarra, ativo && styles.itemBarraAtiva]} />
                    <Text style={[styles.itemLabel, ativo && styles.itemLabelAtivo]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Sair */}
            <TouchableOpacity style={styles.sair} onPress={sair} activeOpacity={0.8}>
              <Text style={styles.sairText}>Sair da conta</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.card,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#16213E",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  dots: { fontSize: 24, lineHeight: 26, fontWeight: "800", color: C.ink },

  root: { flex: 1 },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(22,33,62,0.5)",
  },
  panel: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: LARGURA,
    backgroundColor: C.card,
    borderTopLeftRadius: 28,
    borderBottomLeftRadius: 28,
    overflow: "hidden",
  },

  // Perfil (faixa azul-tinta)
  perfil: {
    backgroundColor: C.ink,
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  perfilMarcador: {
    position: "absolute",
    top: 0,
    right: 28,
    width: 14,
    height: 34,
    backgroundColor: C.accent,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#243257",
  },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 20 },
  nome: { fontSize: 19, fontWeight: "800", color: "#fff", marginTop: 12, letterSpacing: -0.3 },
  papelPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  papelTexto: { color: "#D5DBEE", fontSize: 12, fontWeight: "700" },

  // Itens
  lista: { flex: 1, paddingHorizontal: 12, paddingTop: 16 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingRight: 12,
    borderRadius: 14,
    marginBottom: 4,
  },
  itemAtivo: { backgroundColor: C.bg },
  itemBarra: {
    width: 4,
    height: 22,
    borderRadius: 2,
    backgroundColor: "transparent",
    marginRight: 14,
    marginLeft: 4,
  },
  itemBarraAtiva: { backgroundColor: C.accent },
  itemLabel: { fontSize: 16, fontWeight: "600", color: C.inkSoft },
  itemLabelAtivo: { color: C.ink, fontWeight: "800" },

  // Sair
  sair: {
    marginHorizontal: 16,
    marginBottom: 28,
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: C.warnBg,
    alignItems: "center",
  },
  sairText: { fontSize: 15, fontWeight: "700", color: C.warn },
});