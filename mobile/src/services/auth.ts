import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

const TOKEN_KEY = "bibliotecadispo_token";
const PAPEL_KEY = "bibliotecadispo_papel";
const NOME_KEY = "bibliotecadispo_nome";

export async function registrar(nome: string, email: string, senha: string) {
  const res = await fetch(`${API_URL}/api/auth/registrar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome, email, senha }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao criar conta");
  return data;
}

export async function login(email: string, senha: string) {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, senha }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao entrar");

  await SecureStore.setItemAsync(TOKEN_KEY, data.token);
  await SecureStore.setItemAsync(PAPEL_KEY, data.usuario.papel || "aluno");
  await SecureStore.setItemAsync(NOME_KEY, data.usuario.nome || "");
  return data.usuario;
}

export async function logout() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(PAPEL_KEY);
  await SecureStore.deleteItemAsync(NOME_KEY);
}

export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

// "bibliotecario" ou "aluno"
export async function getPapel() {
  return (await SecureStore.getItemAsync(PAPEL_KEY)) || "aluno";
}

export async function getNome() {
  return (await SecureStore.getItemAsync(NOME_KEY)) || "";
}

export async function isLoggedIn() {
  const token = await getToken();
  return !!token;
}