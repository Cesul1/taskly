import jwt from 'jsonwebtoken';
 
const SEGREDO = process.env.JWT_SECRET;
const SETE_DIAS = 60 * 60 * 24 * 7;
 
export function criarCookie(usuario) {
  const token = jwt.sign({ id: usuario.id, email: usuario.email }, SEGREDO, { expiresIn: SETE_DIAS });
  return `token=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SETE_DIAS}`;
}
 
export function limparCookie() {
  return 'token=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0';
}
 
// Retorna { id, email } ou null se não estiver logado
export function usuarioDaRequisicao(req) {
  const cookies = req.headers.cookie || '';
  const par = cookies.split(';').map(c => c.trim()).find(c => c.startsWith('token='));
  if (!par) return null;
  try {
    const { id, email } = jwt.verify(par.slice(6), SEGREDO);
    return { id, email };
  } catch {
    return null;
  }
}
 
