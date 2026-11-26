/**
 * Utilitário central de controle de acesso e permissões por perfil.
 */

/**
 * Verifica se o usuário autenticado possui perfil de Administrador.
 * Aceita variações como "ADMIN", "ADMINISTRADOR", "admin", "administrador".
 *
 * @param {Object} user - Objeto do usuário autenticado ({ nivelAcesso, ... })
 * @returns {boolean} true se for administrador, false caso contrário
 */
export const eAdministrador = (user) => {
  if (!user || !user.nivelAcesso) return false;
  const nivel = String(user.nivelAcesso).trim().toUpperCase();
  return nivel === "ADMIN" || nivel === "ADMINISTRADOR";
};

/**
 * Retorna o valor do parâmetro de filtro de vendedor para consultas à API:
 * - Se for Administrador: retorna `undefined` (para a API realizar busca geral de todos os vendedores).
 * - Se for Vendedor Comum: retorna o nome do vendedor em minúsculo.
 *
 * @param {Object} user - Objeto do usuário autenticado ({ nome, nivelAcesso, ... })
 * @returns {string|undefined}
 */
export const obterFiltroVendedor = (user) => {
  if (eAdministrador(user)) {
    return undefined;
  }
  return user?.nome ? String(user.nome).trim().toLowerCase() : undefined;
};

