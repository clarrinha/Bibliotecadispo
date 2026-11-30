import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const JWT_SECRET: string = process.env.JWT_SECRET || 'troque-essa-chave-depois';

// Configuração da conexão com o banco
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'biblioteca',
  port: Number(process.env.DB_PORT) || 5432,
});

// ===================== Preparação do banco =====================

async function prepararBanco() {
  try {
    await pool.query('ALTER TABLE membros ADD COLUMN IF NOT EXISTS foto TEXT');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id            SERIAL PRIMARY KEY,
        nome          VARCHAR(150) NOT NULL,
        email         VARCHAR(150) NOT NULL UNIQUE,
        senha_hash    VARCHAR(255) NOT NULL,
        papel         VARCHAR(20) NOT NULL DEFAULT 'aluno',
        membro_id     INTEGER REFERENCES membros(id) ON DELETE SET NULL,
        data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
     await pool.query('ALTER TABLE livros ADD COLUMN IF NOT EXISTS descricao TEXT');
    await pool.query("ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS papel VARCHAR(20) NOT NULL DEFAULT 'aluno'");
    await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS membro_id INTEGER REFERENCES membros(id) ON DELETE SET NULL');

    const email = process.env.BIBLIOTECARIO_EMAIL || 'bibliotecario@biblioteca.com';
    const senha = process.env.BIBLIOTECARIO_SENHA || 'biblio123';

    const existe = await pool.query('SELECT id FROM usuarios WHERE email = $1', [email]);
    if (existe.rows.length === 0) {
      const hash = await bcrypt.hash(senha, 10);
      await pool.query(
        "INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES ($1, $2, $3, 'bibliotecario')",
        ['Bibliotecário', email, hash]
      );
      console.log(` Bibliotecário criado -> email: ${email}`);
    } else {
      await pool.query("UPDATE usuarios SET papel = 'bibliotecario' WHERE email = $1", [email]);
    }
  } catch (err: any) {
    console.error(' Não foi possível preparar a tabela de usuários:', err.message);
    console.error(' Confira se o banco "biblioteca" existe e se o schema-postgres.sql foi executado.');
  }
}

// ===================== Autenticação =====================
// Cadastro público: cria sempre um ALUNO (e o vincula a um registro em "membros")
app.post('/api/auth/registrar', async (req, res) => {
  const { nome, email, senha } = req.body;
  if (!nome || !email || !senha) {
    return res.status(400).json({ error: 'nome, email e senha são obrigatórios' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Reaproveita o membro com o mesmo email (se o bibliotecário já cadastrou) ou cria um novo
    let membroId: number;
    const membro = await client.query('SELECT id FROM membros WHERE email = $1', [email]);
    if (membro.rows.length > 0) {
      membroId = membro.rows[0].id;
    } else {
      const novo = await client.query(
        'INSERT INTO membros (nome, email) VALUES ($1, $2) RETURNING id',
        [nome, email]
      );
      membroId = novo.rows[0].id;
    }

    const senha_hash = await bcrypt.hash(senha, 10);
    const result = await client.query(
      "INSERT INTO usuarios (nome, email, senha_hash, papel, membro_id) VALUES ($1, $2, $3, 'aluno', $4) RETURNING id, nome, email, papel",
      [nome, email, senha_hash, membroId]
    );

    await client.query('COMMIT');
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    await client.query('ROLLBACK');
    if (err.code === '23505') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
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

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, papel: usuario.papel, membro_id: usuario.membro_id },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        papel: usuario.papel,
        membro_id: usuario.membro_id,
      },
    });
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

// Middleware: só o bibliotecário passa (usar sempre depois de "autenticar")
function apenasBibliotecario(req: any, res: any, next: any) {
  if (req.usuario?.papel !== 'bibliotecario') {
    return res.status(403).json({ error: 'Acesso restrito ao bibliotecário' });
  }
  next();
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

app.post('/api/autores', autenticar, apenasBibliotecario, async (req, res) => {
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

app.put('/api/autores/:id', autenticar, apenasBibliotecario, async (req, res) => {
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

app.delete('/api/autores/:id', autenticar, apenasBibliotecario, async (req, res) => {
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

app.post('/api/categorias', autenticar, apenasBibliotecario, async (req, res) => {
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

app.put('/api/categorias/:id', autenticar, apenasBibliotecario, async (req, res) => {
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

app.delete('/api/categorias/:id', autenticar, apenasBibliotecario, async (req, res) => {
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

app.post('/api/livros', autenticar, apenasBibliotecario, async (req, res) => {
  const { titulo, ano_publicacao, autor_id, categoria_id, quantidade, descricao } = req.body;
  if (!titulo || !autor_id || !categoria_id) {
    return res.status(400).json({ error: 'titulo, autor_id e categoria_id são obrigatórios' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO livros (titulo, ano_publicacao, autor_id, categoria_id, quantidade, descricao) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [titulo, ano_publicacao || null, autor_id, categoria_id, quantidade ?? 1, descricao || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/livros/:id', autenticar, apenasBibliotecario, async (req, res) => {
  const { id } = req.params;
  const { titulo, ano_publicacao, autor_id, categoria_id, quantidade, descricao } = req.body;
  if (!titulo || !autor_id || !categoria_id) {
    return res.status(400).json({ error: 'titulo, autor_id e categoria_id são obrigatórios' });
  }
  try {
    const result = await pool.query(
      `UPDATE livros
       SET titulo = $1, ano_publicacao = $2, autor_id = $3, categoria_id = $4, quantidade = $5,
           descricao = COALESCE($6, descricao)
       WHERE id = $7 RETURNING *`,
      [titulo, ano_publicacao || null, autor_id, categoria_id, quantidade ?? 1, descricao || null, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Livro não encontrado' });
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
app.delete('/api/livros/:id', autenticar, apenasBibliotecario, async (req, res) => {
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

// ===================== Membros (dados pessoais: só bibliotecário) =====================
app.get('/api/membros', autenticar, apenasBibliotecario, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM membros ORDER BY nome');
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/membros', autenticar, apenasBibliotecario, async (req, res) => {
  const { nome, email, telefone, foto } = req.body;
  if (!nome || !email) return res.status(400).json({ error: 'Nome e email são obrigatórios' });
  try {
    const result = await pool.query(
      'INSERT INTO membros (nome, email, telefone, foto) VALUES ($1, $2, $3, $4) RETURNING *',
      [nome, email, telefone || null, foto || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/membros/:id', autenticar, apenasBibliotecario, async (req, res) => {
  const { id } = req.params;
  const { nome, email, telefone, foto } = req.body;
  if (!nome || !email) return res.status(400).json({ error: 'Nome e email são obrigatórios' });
  try {
    const result = await pool.query(
      'UPDATE membros SET nome = $1, email = $2, telefone = $3, foto = COALESCE($4, foto) WHERE id = $5 RETURNING *',
      [nome, email, telefone || null, foto || null, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Membro não encontrado' });
    res.json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/membros/:id', autenticar, apenasBibliotecario, async (req, res) => {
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
// Bibliotecário vê todos; aluno vê apenas os empréstimos do próprio membro_id.
app.get('/api/emprestimos', autenticar, async (req: any, res: any) => {
  try {
    const params: any[] = [];
    let where = '';
    if (req.usuario.papel !== 'bibliotecario') {
      if (!req.usuario.membro_id) return res.json([]);
      params.push(req.usuario.membro_id);
      where = 'WHERE e.membro_id = $1';
    }
    const result = await pool.query(
      `SELECT e.*, m.nome as membro_nome, l.titulo as livro_titulo
       FROM emprestimos e
       JOIN membros m ON e.membro_id = m.id
       JOIN livros l ON e.livro_id = l.id
       ${where}
       ORDER BY e.data_emprestimo DESC`,
      params
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/emprestimos/ativos', autenticar, async (req: any, res: any) => {
  try {
    const params: any[] = [];
    let filtroAluno = '';
    if (req.usuario.papel !== 'bibliotecario') {
      if (!req.usuario.membro_id) return res.json([]);
      params.push(req.usuario.membro_id);
      filtroAluno = 'AND e.membro_id = $1';
    }
    const result = await pool.query(
      `SELECT e.*, m.nome as membro_nome, l.titulo as livro_titulo
       FROM emprestimos e
       JOIN membros m ON e.membro_id = m.id
       JOIN livros l ON e.livro_id = l.id
       WHERE e.status = 'aberto' ${filtroAluno}
       ORDER BY e.data_devolucao_prevista`,
      params
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Registrar empréstimo (bibliotecário): confere estoque e desconta 1 exemplar, numa transação
app.post('/api/emprestimos', autenticar, apenasBibliotecario, async (req, res) => {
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

// Devolver livro (bibliotecário): fecha o empréstimo e devolve 1 exemplar ao estoque
app.patch('/api/emprestimos/:id/devolver', autenticar, apenasBibliotecario, async (req, res) => {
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

// ===================== Reservas (solicitações de empréstimo) =====================
// O aluno solicita um livro; o bibliotecário aprova (vira empréstimo) ou recusa.

// Bibliotecário vê todas; aluno vê apenas as próprias
app.get('/api/reservas', autenticar, async (req: any, res: any) => {
  try {
    const params: any[] = [];
    let where = '';
    if (req.usuario.papel !== 'bibliotecario') {
      if (!req.usuario.membro_id) return res.json([]);
      params.push(req.usuario.membro_id);
      where = 'WHERE r.membro_id = $1';
    }
    const result = await pool.query(
      `SELECT r.*, m.nome as membro_nome, l.titulo as livro_titulo
       FROM reservas r
       JOIN membros m ON r.membro_id = m.id
       JOIN livros l ON r.livro_id = l.id
       ${where}
       ORDER BY r.data_reserva DESC`,
      params
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Solicitar empréstimo: o aluno sempre pede para si mesmo
app.post('/api/reservas', autenticar, async (req: any, res: any) => {
  const { livro_id } = req.body;
  const membro_id = req.usuario.papel === 'bibliotecario' ? req.body.membro_id : req.usuario.membro_id;
  if (!livro_id) return res.status(400).json({ error: 'livro_id é obrigatório' });
  if (!membro_id) return res.status(400).json({ error: 'Seu usuário não está vinculado a um membro' });

  try {
    const duplicada = await pool.query(
      "SELECT 1 FROM reservas WHERE membro_id = $1 AND livro_id = $2 AND status = 'pendente'",
      [membro_id, livro_id]
    );
    if (duplicada.rows.length > 0) {
      return res.status(409).json({ error: 'Você já tem uma solicitação pendente para este livro' });
    }

    const emprestado = await pool.query(
      "SELECT 1 FROM emprestimos WHERE membro_id = $1 AND livro_id = $2 AND status IN ('aberto', 'atrasado')",
      [membro_id, livro_id]
    );
    if (emprestado.rows.length > 0) {
      return res.status(409).json({ error: 'Este livro já está emprestado para você' });
    }

    const result = await pool.query(
      'INSERT INTO reservas (membro_id, livro_id) VALUES ($1, $2) RETURNING *',
      [membro_id, livro_id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23503') return res.status(404).json({ error: 'Livro ou membro inexistente' });
    res.status(500).json({ error: err.message });
  }
});

// Aprovar solicitação (bibliotecário): confere estoque, cria o empréstimo e marca a reserva como atendida
app.patch('/api/reservas/:id/atender', autenticar, apenasBibliotecario, async (req, res) => {
  const { id } = req.params;
  const diasEmprestimo = Number(req.body?.dias) || 14;
  const dataPrevista = new Date();
  dataPrevista.setDate(dataPrevista.getDate() + diasEmprestimo);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const reserva = await client.query(
      "SELECT * FROM reservas WHERE id = $1 AND status = 'pendente' FOR UPDATE",
      [id]
    );
    if (reserva.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Solicitação pendente não encontrada' });
    }
    const { membro_id, livro_id } = reserva.rows[0];

    const livro = await client.query('SELECT quantidade FROM livros WHERE id = $1 FOR UPDATE', [livro_id]);
    if (livro.rows.length === 0 || livro.rows[0].quantidade <= 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Livro sem exemplares disponíveis no momento' });
    }

    await client.query('UPDATE livros SET quantidade = quantidade - 1 WHERE id = $1', [livro_id]);

    const emprestimo = await client.query(
      'INSERT INTO emprestimos (membro_id, livro_id, data_devolucao_prevista) VALUES ($1, $2, $3) RETURNING *',
      [membro_id, livro_id, dataPrevista]
    );

    await client.query("UPDATE reservas SET status = 'atendida' WHERE id = $1", [id]);

    await client.query('COMMIT');
    res.json(emprestimo.rows[0]);
  } catch (err: any) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Cancelar/recusar: o bibliotecário cancela qualquer pendente; o aluno só as dele
app.patch('/api/reservas/:id/cancelar', autenticar, async (req: any, res: any) => {
  try {
    const params: any[] = [req.params.id];
    let filtro = '';
    if (req.usuario.papel !== 'bibliotecario') {
      params.push(req.usuario.membro_id ?? null);
      filtro = 'AND membro_id = $2';
    }
    const result = await pool.query(
      `UPDATE reservas SET status = 'cancelada' WHERE id = $1 AND status = 'pendente' ${filtro} RETURNING *`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Solicitação pendente não encontrada' });
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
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
prepararBanco().finally(() => {
  app.listen(PORT, () => {
    console.log(` Servidor backend PostgreSQL completo rodando em http://localhost:${PORT}`);
  });
});