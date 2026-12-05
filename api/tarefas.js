import { neon } from '@neondatabase/serverless';
import { usuarioDaRequisicao } from './_auth.js';
 
const sql = neon(process.env.DATABASE_URL);
 
export default async function handler(req, res) {
  try {
    const usuario = usuarioDaRequisicao(req);
    if (!usuario) return res.status(401).json({ erro: 'Não autenticado' });
   
    res.setHeader('Cache-Control', 'no-store');
 
    const id = Number(req.query.id);
 
    if (req.method === 'GET') {
      const tarefas = await sql`
        SELECT id, titulo, concluida, prazo::text AS prazo, criada_em
        FROM tarefas
        WHERE usuario_id = ${usuario.id}
        ORDER BY concluida, id DESC`;
      return res.status(200).json(tarefas);
    }
 
    if (req.method === 'POST') {
      const titulo = (req.body?.titulo || '').trim();
      const prazo = req.body?.prazo || null;
      if (!titulo) return res.status(400).json({ erro: 'Título obrigatório' });
      if (titulo.length > 200) return res.status(400).json({ erro: 'Título muito longo (máx. 200)' });
      const [nova] = await sql`
        INSERT INTO tarefas (titulo, prazo, usuario_id)
        VALUES (${titulo}, ${prazo}, ${usuario.id})
        RETURNING id, titulo, concluida, prazo::text AS prazo, criada_em`;
      return res.status(201).json(nova);
    }
 
    if (req.method === 'PUT') {
      if (!id) return res.status(400).json({ erro: 'ID inválido' });
      let t;
      if (typeof req.body?.titulo === 'string') {
        // editar título
        const titulo = req.body.titulo.trim();
        if (!titulo) return res.status(400).json({ erro: 'Título obrigatório' });
        [t] = await sql`
          UPDATE tarefas SET titulo = ${titulo}
          WHERE id = ${id} AND usuario_id = ${usuario.id}
          RETURNING id, titulo, concluida, prazo::text AS prazo, criada_em`;
      } else {
        
        [t] = await sql`
          UPDATE tarefas SET concluida = NOT concluida
          WHERE id = ${id} AND usuario_id = ${usuario.id}
          RETURNING id, titulo, concluida, prazo::text AS prazo, criada_em`;
      }
      return t ? res.status(200).json(t) : res.status(404).json({ erro: 'Não encontrada' });
    }
 
    if (req.method === 'DELETE') {
      if (req.query.concluidas) {
        await sql`DELETE FROM tarefas WHERE concluida = TRUE AND usuario_id = ${usuario.id}`;
      } else {
        if (!id) return res.status(400).json({ erro: 'ID inválido' });
        await sql`DELETE FROM tarefas WHERE id = ${id} AND usuario_id = ${usuario.id}`;
      }
      return res.status(204).end();
    }
 
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ erro: 'Método não permitido' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: 'Erro interno' });
  }
}
 
