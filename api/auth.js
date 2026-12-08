import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { criarCookie, limparCookie, usuarioDaRequisicao } from './_auth.js';
 
const sql = neon(process.env.DATABASE_URL);
 
export default async function handler(req, res) {
  try {
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
      const logado = usuarioDaRequisicao(req);
      if (!logado) return res.status(401).json({ erro: 'Não autenticado' });
      const [u] = await sql`SELECT id, email, nome, tema FROM usuarios WHERE id = ${logado.id}`;
      if (!u) {
        res.setHeader('Set-Cookie', limparCookie());
        return res.status(401).json({ erro: 'Não autenticado' });
      }
      return res.status(200).json(u);
    }
 
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ erro: 'Método não permitido' });
    }
 
    const { acao } = req.query; 
 
    if (acao === 'logout') {
      res.setHeader('Set-Cookie', limparCookie());
      return res.status(204).end();
    }
 
    const email = (req.body?.email || '').trim().toLowerCase();
    const senha = req.body?.senha || '';
 
    if (acao === 'cadastro') {
      const nome = (req.body?.nome || '').trim();
      if (!nome) return res.status(400).json({ erro: 'Informe seu nome' });
      if (nome.length > 50) return res.status(400).json({ erro: 'Nome muito longo (máx. 50 caracteres)' });
      if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ erro: 'E-mail inválido' });
      if (senha.length < 6) return res.status(400).json({ erro: 'A senha precisa ter ao menos 6 caracteres' });
 
      const hash = await bcrypt.hash(senha, 10);
      try {
       
        const [u] = await sql`
          INSERT INTO usuarios (nome, email, senha_hash)
          VALUES (${nome}, ${email}, ${hash})
          RETURNING id, email, nome, tema`;
        res.setHeader('Set-Cookie', criarCookie(u));
        return res.status(201).json(u);
      } catch (e) {
        if (e.code === '23505') return res.status(409).json({ erro: 'Esse e-mail já está cadastrado' });
        throw e;
      }
    }
 
    if (acao === 'login') {
      const [u] = await sql`SELECT id, email, nome, tema, senha_hash FROM usuarios WHERE email = ${email}`;
      const ok = u && (await bcrypt.compare(senha, u.senha_hash));
      if (!ok) return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
      res.setHeader('Set-Cookie', criarCookie(u));
      return res.status(200).json({ id: u.id, email: u.email, nome: u.nome, tema: u.tema });
    }
 
    if (acao === 'tema') {
      const logado = usuarioDaRequisicao(req);
      if (!logado) return res.status(401).json({ erro: 'Não autenticado' });
      const tema = req.body?.tema;
      if (tema !== 'claro' && tema !== 'escuro') return res.status(400).json({ erro: 'Tema inválido' });
      await sql`UPDATE usuarios SET tema = ${tema} WHERE id = ${logado.id}`;
      return res.status(200).json({ tema });
    }
 
    if (acao === 'excluir') {
      const logado = usuarioDaRequisicao(req);
      if (!logado) return res.status(401).json({ erro: 'Não autenticado' });

      const [u] = await sql`SELECT id, email, senha_hash FROM usuarios WHERE id = ${logado.id}`;
      const ok = u && email === u.email && (await bcrypt.compare(senha, u.senha_hash));
      if (!ok) return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
 
      await sql`DELETE FROM tarefas WHERE usuario_id = ${u.id}`;
      await sql`DELETE FROM usuarios WHERE id = ${u.id}`;
      res.setHeader('Set-Cookie', limparCookie());
      return res.status(204).end();
    }
 
    return res.status(400).json({ erro: 'Ação inválida' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: 'Erro interno' });
  }
}
 
