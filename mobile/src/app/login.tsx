import { useState, useRef, type ReactNode } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView,
  KeyboardAvoidingView, Platform, StatusBar,
} from "react-native";
import { useRouter } from "expo-router";
import { login } from "../services/auth";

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
  warn: "#D6453D",
  warnBg: "#FDECEA",
};

const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 24 : 72;

function emailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/* ---------- Componentes ---------- */
function Logo() {
  return (
    <View style={styles.logo}>
      {/* livro estilizado com marcador de página */}
      <View style={styles.logoLivro}>
        <View style={styles.logoLombada} />
        <View style={styles.logoLinha} />
        <View style={[styles.logoLinha, { width: 14 }]} />
      </View>
      <View style={styles.logoMarcador} />
    </View>
  );
}

function Campo({ label, erro, children }: { label: string; erro?: string; children: ReactNode }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {erro ? <Text style={styles.campoErro}>{erro}</Text> : null}
    </View>
  );
}

/* ---------- Tela ---------- */
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tentou, setTentou] = useState(false);

  const senhaRef = useRef<any>(null);

  const erros = {
    email: !email.trim()
      ? "Digite seu e-mail."
      : !emailValido(email)
        ? "Esse e-mail parece incompleto. Exemplo: nome@email.com"
        : "",
    senha: !senha.trim() ? "Digite sua senha." : "",
  };

  const entrar = async () => {
    setTentou(true);
    if (erros.email || erros.senha) return;
    setLoading(true);
    try {
      await login(email.trim(), senha);
      router.replace("/" as never);
    } catch (e: any) {
      Alert.alert("Não foi possível entrar", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Topo da marca */}
        <View style={[styles.topo, { paddingTop: TOPO_SEGURO }]}>
          <Logo />
          <Text style={styles.marca}>Biblioteca</Text>
          <Text style={styles.marcaSub}>Seus empréstimos e leituras em um só lugar</Text>
        </View>

        {/* Formulário */}
        <View style={styles.card}>
          <Text style={styles.title}>Bem-vindo de volta</Text>
          <Text style={styles.subtitle}>Entre com a sua conta para continuar.</Text>

          <Campo label="E-mail" erro={tentou ? erros.email : ""}>
            <TextInput
              style={[styles.input, tentou && !!erros.email && styles.inputErro]}
              placeholder="nome@email.com"
              placeholderTextColor={C.inkFaint}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => senhaRef.current?.focus()}
              blurOnSubmit={false}
            />
          </Campo>

          <Campo label="Senha" erro={tentou ? erros.senha : ""}>
            <View style={[styles.senhaBox, tentou && !!erros.senha && styles.inputErro]}>
              <TextInput
                ref={senhaRef}
                style={styles.senhaInput}
                placeholder="Sua senha"
                placeholderTextColor={C.inkFaint}
                value={senha}
                onChangeText={setSenha}
                secureTextEntry={!verSenha}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={entrar}
              />
              <TouchableOpacity onPress={() => setVerSenha((v) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.verSenha}>{verSenha ? "Ocultar" : "Mostrar"}</Text>
              </TouchableOpacity>
            </View>
          </Campo>

          <TouchableOpacity
            style={[styles.button, loading && { opacity: 0.6 }]}
            onPress={entrar}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>{loading ? "Entrando..." : "Entrar"}</Text>
          </TouchableOpacity>

          <View style={styles.divisor}>
            <View style={styles.divisorLinha} />
            <Text style={styles.divisorTexto}>ou</Text>
            <View style={styles.divisorLinha} />
          </View>

          <TouchableOpacity
            style={styles.buttonSecundario}
            onPress={() => router.push("/registro" as never)}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonSecundarioTexto}>Criar uma conta</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------- Estilos ---------- */
const sombra = {
  shadowColor: "#16213E",
  shadowOpacity: 0.1,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
} as const;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scroll: { flexGrow: 1, paddingBottom: 32 },

  // Topo da marca
  topo: {
    backgroundColor: C.ink,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    paddingHorizontal: 24,
    paddingBottom: 72,
    alignItems: "center",
  },
  marca: { fontSize: 30, fontWeight: "800", color: "#fff", marginTop: 18, letterSpacing: -0.5 },
  marcaSub: { fontSize: 14, color: "#B8C0DA", marginTop: 6, textAlign: "center" },

  // Logo feito com Views
  logo: { width: 72, height: 72 },
  logoLivro: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: "#243257",
    justifyContent: "center",
    paddingLeft: 24,
    overflow: "hidden",
  },
  logoLombada: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 10,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  logoLinha: { width: 26, height: 5, borderRadius: 3, backgroundColor: "#B8C0DA", marginVertical: 5 },
  logoMarcador: {
    position: "absolute",
    top: 0,
    right: 16,
    width: 14,
    height: 30,
    backgroundColor: C.accent,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },

  // Cartão do formulário (sobrepõe o topo)
  card: {
    backgroundColor: C.card,
    borderRadius: 24,
    padding: 24,
    marginHorizontal: 20,
    marginTop: -44,
    ...sombra,
  },
  title: { fontSize: 24, fontWeight: "800", color: C.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, color: C.inkSoft, marginTop: 4, marginBottom: 22 },

  campo: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink, marginBottom: 8 },
  campoErro: { fontSize: 12, color: C.warn, fontWeight: "600", marginTop: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    color: C.ink,
    backgroundColor: C.field,
  },
  inputErro: { borderColor: C.warn, backgroundColor: C.warnBg },

  senhaBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: C.field,
  },
  senhaInput: { flex: 1, paddingVertical: 14, fontSize: 15, color: C.ink },
  verSenha: { fontSize: 13, fontWeight: "700", color: C.inkSoft, marginLeft: 10 },

  button: {
    backgroundColor: C.ink,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 6,
  },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  divisor: { flexDirection: "row", alignItems: "center", marginVertical: 18 },
  divisorLinha: { flex: 1, height: 1, backgroundColor: C.line },
  divisorTexto: { marginHorizontal: 12, color: C.inkFaint, fontSize: 13, fontWeight: "600" },

  buttonSecundario: {
    borderWidth: 1.5,
    borderColor: C.ink,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonSecundarioTexto: { color: C.ink, fontWeight: "700", fontSize: 15 },
});