
export const formatarMoeda = (valor) => {
  const num = Number(valor);
  const seguro = isNaN(num) ? 0 : num;
  return seguro.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
};