import { useEffect, useRef, useState } from "react";
import {
  Animated, Dimensions, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { useRouter, usePathname } from "expo-router";
import { getNome, getPapel, logout } from "../services/auth";

const LARGURA = Math.min(Dimensions.get("window").width * 0.78, 320);

type Item = { label: string;  route: string };

const ITENS_ALUNO: Item[] = [
  { label: "Minhas leituras",  route: "/" },
  { label: "Meus empréstimos",  route: "/emprestimos" },
];

const ITENS_BIBLIOTECARIO: Item[] = [
  { label: "Início",  route: "/" },
  { label: "Livros",  route: "/livros" },
  { label: "Autores",  route: "/autores" },
  { label: "Categorias",  route: "/categorias" },
  { label: "Membros",  route: "/membros" },
  { label: "Empréstimos",  route: "/emprestimos" },
];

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
  const itens = ehBibliotecario ? ITENS_BIBLIOTECARIO : ITENS_ALUNO;

  return (
    <>
      <TouchableOpacity
        style={styles.trigger}
        onPress={abrir}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={styles.dots}>⋮</Text>
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={() => fechar()}>
        <View style={styles.root}>
          <Pressable style={styles.overlay} onPress={() => fechar()} />

          <Animated.View style={[styles.panel, { transform: [{ translateX: deslocamento }] }]}>
            <View style={styles.perfil}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(nome || "?").charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nome} numberOfLines={1}>{nome || "Usuário"}</Text>
                <Text style={styles.papel}>{ehBibliotecario ? "Bibliotecário" : "Aluno"}</Text>
              </View>
            </View>

            <View style={styles.lista}>
              {itens.map((item) => {
                const ativo = pathname === item.route;
                return (
                  <TouchableOpacity
                    key={item.route}
                    style={[styles.item, ativo && styles.itemAtivo]}
                    onPress={() => ir(item.route)}
                  >
                    <Text style={[styles.itemLabel, ativo && styles.itemLabelAtivo]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.sair} onPress={sair}>
              <Text style={styles.sairText}>Sair</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: "#fff",
    justifyContent: "center", alignItems: "center",
    shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  dots: { fontSize: 24, lineHeight: 26, fontWeight: "800", color: "#1A1A2E" },
  root: { flex: 1 },
  overlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  panel: {
    position: "absolute", top: 0, bottom: 0, right: 0, width: LARGURA,
    backgroundColor: "#fff", paddingTop: 64, paddingBottom: 32, paddingHorizontal: 16,
    borderTopLeftRadius: 24, borderBottomLeftRadius: 24,
  },
  perfil: {
    flexDirection: "row", alignItems: "center", paddingBottom: 20, marginBottom: 12,
    borderBottomWidth: 1, borderBottomColor: "#EEEEF4",
  },
  avatar: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: "#6C5CE7",
    justifyContent: "center", alignItems: "center", marginRight: 12,
  },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  nome: { fontSize: 16, fontWeight: "800", color: "#1A1A2E" },
  papel: { fontSize: 12, color: "#777", marginTop: 2 },
  lista: { flex: 1 },
  item: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4 },
  itemAtivo: { backgroundColor: "#F0EEFF" },
  itemIcon: { fontSize: 18, marginRight: 14 },
  itemLabel: { fontSize: 15, fontWeight: "600", color: "#333" },
  itemLabelAtivo: { color: "#6C5CE7", fontWeight: "800" },
  sair: {
    flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 12,
    borderTopWidth: 1, borderTopColor: "#EEEEF4",
  },
  sairText: { fontSize: 15, fontWeight: "700", color: "#E17055" },
});