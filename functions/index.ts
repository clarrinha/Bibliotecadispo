
import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
 
dotenv.config();
 
const app = express();
app.use(cors());
app.use(express.json());
 
const JWT_SECRET: string = process.env.JWT_SECRET || 'troque-essa-chave-depois';
 
// Configuração da conexão com o banco
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'biblioteca',
  port: Number(process.env.DB_PORT) || 5432,
});
 
// ===================== Autenticação =====================
app.post('/api/auth/registrar', async (req, res) => {
  const { nome, email, senha } = req.body;
  if (!nome || !email || !senha) {
    return res.status(400).json({ error: 'nome, email e senha são obrigatórios' });
  }
  try {
    const senha_hash = await bcrypt.hash(senha, 10);
    const result = await pool.query(
      'INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, $2, $3) RETURNING id, nome, email',
      [nome, email, senha_hash]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: err.message });
  }
});
 
app.post('/api/auth/login', async (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) {
    return res.status(400).json({ error: 'email e senha são obrigatórios' });
  }
  try {
    const result = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    const usuario = result.rows[0];
    if (!usuario) return res.status(401).json({ error: 'Email ou senha inválidos' });
 
    const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);
    if (!senhaCorreta) return res.status(401).json({ error: 'Email ou senha inválidos' });
 
    const token = jwt.sign({ id: usuario.id, email: usuario.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email } });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
// Middleware: exige token JWT válido
function autenticar(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token não fornecido' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.usuario = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}
 
// ===================== Autores =====================
app.get('/api/autores', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM autores ORDER BY nome');
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.post('/api/autores', async (req, res) => {
  const { nome, nacionalidade, data_nascimento } = req.body;
  if (!nome) return res.status(400).json({ error: 'Nome é obrigatório' });
  try {
    const result = await pool.query(
      'INSERT INTO autores (nome, nacionalidade, data_nascimento) VALUES ($1, $2, $3) RETURNING *',
      [nome, nacionalidade || null, data_nascimento || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.put('/api/autores/:id', autenticar, async (req, res) => {
  const { id } = req.params;
  const { nome, nacionalidade, data_nascimento } = req.body;
  if (!nome) return res.status(400).json({ error: 'Nome é obrigatório' });
  try {
    const result = await pool.query(
      'UPDATE autores SET nome = $1, nacionalidade = $2, data_nascimento = $3 WHERE id = $4 RETURNING *',
      [nome, nacionalidade || null, data_nascimento || null, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Autor não encontrado' });
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.delete('/api/autores/:id', autenticar, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM autores WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Autor não encontrado' });
    res.json({ mensagem: 'Autor excluído com sucesso' });
  } catch (err: any) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Não é possível excluir: o autor possui livros cadastrados' });
    }
    res.status(500).json({ error: err.message });
  }
});
 
// ===================== Categorias =====================
app.get('/api/categorias', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM categorias ORDER BY nome');
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.post('/api/categorias', async (req, res) => {
  const { nome, descricao } = req.body;
  if (!nome) return res.status(400).json({ error: 'Nome é obrigatório' });
  try {
    const result = await pool.query(
      'INSERT INTO categorias (nome, descricao) VALUES ($1, $2) RETURNING *',
      [nome, descricao || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Já existe uma categoria com esse nome' });
    res.status(500).json({ error: err.message });
  }
});
 
app.put('/api/categorias/:id', autenticar, async (req, res) => {
  const { id } = req.params;
  const { nome, descricao } = req.body;
  if (!nome) return res.status(400).json({ error: 'Nome é obrigatório' });
  try {
    const result = await pool.query(
      'UPDATE categorias SET nome = $1, descricao = $2 WHERE id = $3 RETURNING *',
      [nome, descricao || null, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Categoria não encontrada' });
    res.json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Já existe uma categoria com esse nome' });
    res.status(500).json({ error: err.message });
  }
});
 
app.delete('/api/categorias/:id', autenticar, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM categorias WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Categoria não encontrada' });
    res.json({ mensagem: 'Categoria excluída com sucesso' });
  } catch (err: any) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Não é possível excluir: a categoria possui livros cadastrados' });
    }
    res.status(500).json({ error: err.message });
  }
});
 
// ===================== Livros =====================
app.get('/api/livros', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT l.*, a.nome as autor_nome, c.nome as categoria_nome
      FROM livros l
      JOIN autores a ON l.autor_id = a.id
      JOIN categorias c ON l.categoria_id = c.id
      ORDER BY l.titulo
    `);
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.post('/api/livros', async (req, res) => {
  const { titulo, ano_publicacao, autor_id, categoria_id, quantidade } = req.body;
  if (!titulo || !autor_id || !categoria_id) {
    return res.status(400).json({ error: 'titulo, autor_id e categoria_id são obrigatórios' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO livros (titulo, ano_publicacao, autor_id, categoria_id, quantidade) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [titulo, ano_publicacao || null, autor_id, categoria_id, quantidade ?? 1]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.put('/api/livros/:id', autenticar, async (req, res) => {
  const { id } = req.params;
  const { titulo, ano_publicacao, autor_id, categoria_id, quantidade } = req.body;
  if (!titulo || !autor_id || !categoria_id) {
    return res.status(400).json({ error: 'titulo, autor_id e categoria_id são obrigatórios' });
  }
  try {
    const result = await pool.query(
      `UPDATE livros
       SET titulo = $1, ano_publicacao = $2, autor_id = $3, categoria_id = $4, quantidade = $5
       WHERE id = $6 RETURNING *`,
      [titulo, ano_publicacao || null, autor_id, categoria_id, quantidade ?? 1, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Livro não encontrado' });
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.delete('/api/livros/:id', autenticar, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM livros WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Livro não encontrado' });
    res.json({ mensagem: 'Livro excluído com sucesso' });
  } catch (err: any) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Não é possível excluir: o livro possui empréstimos registrados' });
    }
    res.status(500).json({ error: err.message });
  }
});
 
// ===================== Membros =====================
app.get('/api/membros', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM membros ORDER BY nome');
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.post('/api/membros', async (req, res) => {
  const { nome, email, telefone } = req.body;
  if (!nome || !email) return res.status(400).json({ error: 'Nome e email são obrigatórios' });
  try {
    const result = await pool.query(
      'INSERT INTO membros (nome, email, telefone) VALUES ($1, $2, $3) RETURNING *',
      [nome, email, telefone || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: err.message });
  }
});
 
app.put('/api/membros/:id', autenticar, async (req, res) => {
  const { id } = req.params;
  const { nome, email, telefone } = req.body;
  if (!nome || !email) return res.status(400).json({ error: 'Nome e email são obrigatórios' });
  try {
    const result = await pool.query(
      'UPDATE membros SET nome = $1, email = $2, telefone = $3 WHERE id = $4 RETURNING *',
      [nome, email, telefone || null, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Membro não encontrado' });
    res.json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: err.message });
  }
});
 
app.delete('/api/membros/:id', autenticar, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM membros WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Membro não encontrado' });
    res.json({ mensagem: 'Membro excluído com sucesso' });
  } catch (err: any) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Não é possível excluir: o membro possui empréstimos registrados' });
    }
    res.status(500).json({ error: err.message });
  }
});
 
// ===================== Empréstimos =====================
app.get('/api/emprestimos', autenticar, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT e.*, m.nome as membro_nome, l.titulo as livro_titulo
      FROM emprestimos e
      JOIN membros m ON e.membro_id = m.id
      JOIN livros l ON e.livro_id = l.id
      ORDER BY e.data_emprestimo DESC
    `);
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
app.get('/api/emprestimos/ativos', autenticar, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT e.*, m.nome as membro_nome, l.titulo as livro_titulo
      FROM emprestimos e
      JOIN membros m ON e.membro_id = m.id
      JOIN livros l ON e.livro_id = l.id
      WHERE e.status = 'aberto'
      ORDER BY e.data_devolucao_prevista
    `);
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
// Registrar empréstimo: confere estoque e desconta 1 exemplar (dentro de uma transação)
app.post('/api/emprestimos', autenticar, async (req, res) => {
  const { membro_id, livro_id, dias } = req.body;
  if (!membro_id || !livro_id) {
    return res.status(400).json({ error: 'membro_id e livro_id são obrigatórios' });
  }
 
  const diasEmprestimo = Number(dias) || 14;
  const dataPrevista = new Date();
  dataPrevista.setDate(dataPrevista.getDate() + diasEmprestimo);
 
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
 
    const livro = await client.query('SELECT quantidade FROM livros WHERE id = $1 FOR UPDATE', [livro_id]);
    if (livro.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Livro não encontrado' });
    }
    if (livro.rows[0].quantidade <= 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Livro sem exemplares disponíveis' });
    }
 
    await client.query('UPDATE livros SET quantidade = quantidade - 1 WHERE id = $1', [livro_id]);
 
    const result = await client.query(
      'INSERT INTO emprestimos (membro_id, livro_id, data_devolucao_prevista) VALUES ($1, $2, $3) RETURNING *',
      [membro_id, livro_id, dataPrevista]
    );
 
    await client.query('COMMIT');
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    await client.query('ROLLBACK');
    if (err.code === '23503') return res.status(404).json({ error: 'Membro ou livro inexistente' });
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});
 
// Devolver livro: fecha o empréstimo e devolve 1 exemplar ao estoque
app.patch('/api/emprestimos/:id/devolver', autenticar, async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
 
    const result = await client.query(
      "UPDATE emprestimos SET data_devolucao_real = CURRENT_TIMESTAMP, status = 'devolvido' WHERE id = $1 AND status IN ('aberto', 'atrasado') RETURNING *",
      [id]
    );
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Empréstimo em aberto não encontrado' });
    }
 
    await client.query('UPDATE livros SET quantidade = quantidade + 1 WHERE id = $1', [result.rows[0].livro_id]);
 
    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});
 
// ===================== Dashboard =====================
app.get('/api/dashboard', async (req, res) => {
  try {
    const totalLivros = await pool.query('SELECT COUNT(*)::int as count FROM livros');
    const totalMembros = await pool.query('SELECT COUNT(*)::int as count FROM membros');
    const totalAutores = await pool.query('SELECT COUNT(*)::int as count FROM autores');
    const totalCategorias = await pool.query('SELECT COUNT(*)::int as count FROM categorias');
    const ativos = await pool.query("SELECT COUNT(*)::int as count FROM emprestimos WHERE status='aberto'");
 
    res.json({
      totalLivros: totalLivros.rows[0].count,
      totalMembros: totalMembros.rows[0].count,
      totalAutores: totalAutores.rows[0].count,
      totalCategorias: totalCategorias.rows[0].count,
      emprestimosAbertos: ativos.rows[0].count,
      livrosPorCategoria: [],
      emprestimosPorMembro: [],
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
 
// Inicialização do servidor local
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(` Servidor backend PostgreSQL completo rodando em http://localhost:${PORT}`);
});
 

