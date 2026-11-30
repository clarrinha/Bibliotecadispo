import { useState, useRef, type ReactNode } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView,
  KeyboardAvoidingView, Platform, StatusBar,
} from "react-native";
import { useRouter } from "expo-router";
import { registrar } from "../services/auth";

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
  warn: "#D6453D",
  warnBg: "#FDECEA",
  soon: "#B7791F",
};

const TOPO_SEGURO = Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 16 : 64;

function emailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// Força simples: 0 (vazia) a 3 (forte)
function forcaDaSenha(senha: string) {
  if (!senha) return 0;
  let pontos = 0;
  if (senha.length >= 6) pontos++;
  if (senha.length >= 10 || (/[a-zA-Z]/.test(senha) && /\d/.test(senha))) pontos++;
  if (/[^a-zA-Z0-9]/.test(senha) && senha.length >= 8) pontos++;
  return Math.max(1, pontos);
}

const FORCA_INFO = [
  { texto: "", cor: C.line },
  { texto: "Senha fraca", cor: C.warn },
  { texto: "Senha razoável", cor: C.soon },
  { texto: "Senha forte", cor: C.ok },
];

/* ---------- Componentes ---------- */
function Logo() {
  return (
    <View style={styles.logo}>
      <View style={styles.logoLivro}>
        <View style={styles.logoLombada} />
        <View style={styles.logoLinha} />
        <View style={[styles.logoLinha, { width: 12 }]} />
      </View>
      <View style={styles.logoMarcador} />
    </View>
  );
}

function Campo({
  label, erro, dica, children,
}: { label: string; erro?: string; dica?: string; children: ReactNode }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {erro ? <Text style={styles.campoErro}>{erro}</Text> : dica ? <Text style={styles.campoDica}>{dica}</Text> : null}
    </View>
  );
}

/* ---------- Tela ---------- */
export default function Registro() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tentou, setTentou] = useState(false);

  const emailRef = useRef<any>(null);
  const senhaRef = useRef<any>(null);
  const confirmarRef = useRef<any>(null);

  const forca = forcaDaSenha(senha);
  const info = FORCA_INFO[forca];

  const erros = {
    nome: !nome.trim() ? "Digite o seu nome." : "",
    email: !email.trim()
      ? "Digite o seu e-mail."
      : !emailValido(email)
        ? "Esse e-mail parece incompleto. Exemplo: nome@email.com"
        : "",
    senha: !senha.trim()
      ? "Crie uma senha."
      : senha.length < 6
        ? "A senha deve ter pelo menos 6 caracteres."
        : "",
    confirmar: !confirmarSenha.trim()
      ? "Repita a senha."
      : senha !== confirmarSenha
        ? "As senhas não coincidem."
        : "",
  };

  const criar = async () => {
    setTentou(true);
    if (erros.nome || erros.email || erros.senha || erros.confirmar) return;
    setLoading(true);
    try {
      await registrar(nome.trim(), email.trim(), senha);
      Alert.alert("Conta criada!", "Agora você já pode entrar.", [
        { text: "OK", onPress: () => router.replace("/login" as never) },
      ]);
    } catch (e: any) {
      Alert.alert("Não foi possível criar a conta", e.message);
    } finally {
      setLoading(false);
    }
  };

  // Mostra o erro de "senhas diferentes" assim que a pessoa começa a digitar a confirmação
  const mostrarErroConfirmar = tentou || (confirmarSenha.length > 0 && senha !== confirmarSenha);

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
          <Text style={styles.marca}>Criar conta</Text>
          <Text style={styles.marcaSub}>Peça livros e acompanhe suas leituras</Text>
        </View>

        {/* Formulário */}
        <View style={styles.card}>
          <Campo label="Nome" erro={tentou ? erros.nome : ""}>
            <TextInput
              style={[styles.input, tentou && !!erros.nome && styles.inputErro]}
              placeholder="Ex.: Maria da Silva"
              placeholderTextColor={C.inkFaint}
              value={nome}
              onChangeText={setNome}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              blurOnSubmit={false}
            />
          </Campo>

          <Campo label="E-mail" erro={tentou ? erros.email : ""}>
            <TextInput
              ref={emailRef}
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

          <Campo label="Senha" erro={tentou ? erros.senha : ""} dica="Use pelo menos 6 caracteres.">
            <View style={[styles.senhaBox, tentou && !!erros.senha && styles.inputErro]}>
              <TextInput
                ref={senhaRef}
                style={styles.senhaInput}
                placeholder="Crie uma senha"
                placeholderTextColor={C.inkFaint}
                value={senha}
                onChangeText={setSenha}
                secureTextEntry={!verSenha}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => confirmarRef.current?.focus()}
                blurOnSubmit={false}
              />
              <TouchableOpacity onPress={() => setVerSenha((v) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.verSenha}>{verSenha ? "Ocultar" : "Mostrar"}</Text>
              </TouchableOpacity>
            </View>

            {senha.length > 0 ? (
              <View style={styles.forcaRow}>
                <View style={styles.forcaBarras}>
                  {[1, 2, 3].map((n) => (
                    <View
                      key={n}
                      style={[styles.forcaBarra, { backgroundColor: forca >= n ? info.cor : C.line }]}
                    />
                  ))}
                </View>
                <Text style={[styles.forcaTexto, { color: info.cor }]}>{info.texto}</Text>
              </View>
            ) : null}
          </Campo>

          <Campo label="Confirmar senha" erro={mostrarErroConfirmar ? erros.confirmar : ""}>
            <TextInput
              ref={confirmarRef}
              style={[styles.input, mostrarErroConfirmar && !!erros.confirmar && styles.inputErro]}
              placeholder="Repita a senha"
              placeholderTextColor={C.inkFaint}
              value={confirmarSenha}
              onChangeText={setConfirmarSenha}
              secureTextEntry={!verSenha}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={criar}
            />
          </Campo>

          <TouchableOpacity
            style={[styles.button, loading && { opacity: 0.6 }]}
            onPress={criar}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>{loading ? "Criando..." : "Criar conta"}</Text>
          </TouchableOpacity>

          <View style={styles.divisor}>
            <View style={styles.divisorLinha} />
            <Text style={styles.divisorTexto}>ou</Text>
            <View style={styles.divisorLinha} />
          </View>

          <TouchableOpacity
            style={styles.buttonSecundario}
            onPress={() => router.replace("/login" as never)}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonSecundarioTexto}>Já tenho conta</Text>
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

  // Topo da marca (menor que o do login, para sobrar espaço aos campos)
  topo: {
    backgroundColor: C.ink,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    paddingHorizontal: 24,
    paddingBottom: 64,
    alignItems: "center",
  },
  marca: { fontSize: 28, fontWeight: "800", color: "#fff", marginTop: 14, letterSpacing: -0.5 },
  marcaSub: { fontSize: 14, color: "#B8C0DA", marginTop: 6, textAlign: "center" },

  logo: { width: 60, height: 60 },
  logoLivro: {
    width: 60,
    height: 60,
    borderRadius: 17,
    backgroundColor: "#243257",
    justifyContent: "center",
    paddingLeft: 20,
    overflow: "hidden",
  },
  logoLombada: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 8,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  logoLinha: { width: 22, height: 4, borderRadius: 2, backgroundColor: "#B8C0DA", marginVertical: 4 },
  logoMarcador: {
    position: "absolute",
    top: 0,
    right: 13,
    width: 12,
    height: 25,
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
    marginTop: -40,
    ...sombra,
  },

  campo: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink, marginBottom: 8 },
  campoErro: { fontSize: 12, color: C.warn, fontWeight: "600", marginTop: 6 },
  campoDica: { fontSize: 12, color: C.inkFaint, marginTop: 6 },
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

  forcaRow: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  forcaBarras: { flexDirection: "row", flex: 1, gap: 6 },
  forcaBarra: { flex: 1, height: 5, borderRadius: 3 },
  forcaTexto: { fontSize: 12, fontWeight: "700", marginLeft: 12 },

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