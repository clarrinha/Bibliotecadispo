import { getToken } from "./auth";
import { API_URL } from "./config";

async function authHeaders() {
  const token = await getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function get(path: string, auth = false) {
  const headers: any = auth ? await authHeaders() : {};
  const res = await fetch(`${API_URL}${path}`, { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao carregar");
  return data;
}

async function post(path: string, body: any, auth = false) {
  const headers: any = { "Content-Type": "application/json", ...(auth ? await authHeaders() : {}) };
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao salvar");
  return data;
}

async function patch(path: string, auth = false) {
  const headers: any = auth ? await authHeaders() : {};
  const res = await fetch(`${API_URL}${path}`, { method: "PATCH", headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erro ao atualizar");
  return data;
}

export const api = {
  // Leitura aberta
  livros: () => get("/api/livros"),
  autores: () => get("/api/autores"),
  categorias: () => get("/api/categorias"),
  dashboard: () => get("/api/dashboard"),

  // Exigem login (membros: só bibliotecário; empréstimos: aluno vê só os dele)
  membros: () => get("/api/membros", true),
  emprestimos: () => get("/api/emprestimos", true),
  emprestimosAtivos: () => get("/api/emprestimos/ativos", true),

  // Cadastros: só bibliotecário
  criarAutor: (data: { nome: string; nacionalidade?: string; data_nascimento?: string }) =>
    post("/api/autores", data, true),
  criarCategoria: (data: { nome: string; descricao?: string }) =>
    post("/api/categorias", data, true),
  criarLivro: (data: { titulo: string; ano_publicacao?: number; autor_id: number; categoria_id: number; quantidade?: number }) =>
    post("/api/livros", data, true),
  criarMembro: (data: { nome: string; email: string; telefone?: string }) =>
    post("/api/membros", data, true),

  // Solicitações de empréstimo (aluno pede; bibliotecário aprova ou recusa)
  reservas: () => get("/api/reservas", true),
  criarReserva: (livro_id: number) => post("/api/reservas", { livro_id }, true),
  atenderReserva: (id: number) => patch(`/api/reservas/${id}/atender`, true),
  cancelarReserva: (id: number) => patch(`/api/reservas/${id}/cancelar`, true),

  // Empréstimos: só bibliotecário
  criarEmprestimo: (data: { membro_id: number; livro_id: number; dias?: number }) =>
    post("/api/emprestimos", data, true),
  devolverEmprestimo: (id: number) => patch(`/api/emprestimos/${id}/devolver`, true),
};