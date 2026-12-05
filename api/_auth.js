import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { criarCookie, limparCookie, usuarioDaRequisicao } from './_auth.js';
 
const sql = neon(process.env.DATABASE_URL);
 
export default async function handler(req, res) {
  try {
    // GET /api/auth -> quem sou eu?
    if (req.method === 'GET') {
      const u = usuarioDaRequisicao(req);
      return u ? res.status(200).json(u) : res.status(401).json({ erro: 'Não autenticado' });
    }
 
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ erro: 'Método não permitido' });
    }
 
    const { acao } = req.query; // cadastro | login | logout
 
    if (acao === 'logout') {
      res.setHeader('Set-Cookie', limparCookie());
      return res.status(204).end();
    }
 
    const email = (req.body?.email || '').trim().toLowerCase();
    const senha = req.body?.senha || '';
 
    if (acao === 'cadastro') {
      if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ erro: 'E-mail inválido' });
      if (senha.length < 6) return res.status(400).json({ erro: 'A senha precisa ter ao menos 6 caracteres' });
 
      const hash = await bcrypt.hash(senha, 10);
      try {
        const [u] = await sql`INSERT INTO usuarios (email, senha_hash) VALUES (${email}, ${hash}) RETURNING id, email`;
        res.setHeader('Set-Cookie', criarCookie(u));
        return res.status(201).json(u);
      } catch (e) {
        if (e.code === '23505') return res.status(409).json({ erro: 'Esse e-mail já está cadastrado' });
        throw e;
      }
    }
 
    if (acao === 'login') {
      const [u] = await sql`SELECT id, email, senha_hash FROM usuarios WHERE email = ${email}`;
      const ok = u && (await bcrypt.compare(senha, u.senha_hash));
      if (!ok) return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
      res.setHeader('Set-Cookie', criarCookie(u));
      return res.status(200).json({ id: u.id, email: u.email });
    }
 
    return res.status(400).json({ erro: 'Ação inválida' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: 'Erro interno' });
  }
}
 