import { createContext, useContext, useEffect, useState } from "react";
import { buscarProdutos } from "../API/buscarProdutos";
import { buscarStorage, salvarStorage } from "../storage/ControladorStorage";
import { useAuth } from "./AuthContext";

const ProdutosContext = createContext();

export const ProdutosProvider = ({ children }) => {
  const [produtos, setProdutos] = useState([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(true);

  const { user } = useAuth();

  // Busca na API e seta os novos valores em storage e no estado.
  async function sincronizarProdutos() {
    const data = await buscarProdutos();

    if (!Array.isArray(data)) {
      throw new Error("Resposta inválida da API");
    }

    setProdutos(data);
    await salvarStorage("@produtos", data);
  }

  // Inicializa buscando no storage e populando pela API
  useEffect(() => {
    // Espera o usuário/token estar disponível após o reload
    if (!user) return;

    async function carregarProdutos() {
      setCarregandoProdutos(true);
      try {
        const cache = await buscarStorage("@produtos");

        if (Array.isArray(cache) && cache.length > 0) {
          setProdutos(cache);
        }

        await sincronizarProdutos();
      } catch (error) {
        console.error("Erro ao carregar produtos:", error);
      } finally {
        setCarregandoProdutos(false);
      }
    }

    carregarProdutos();
  }, [user]); // ✅ reexecuta quando o usuário/token estiver pronto

  // Atualiza os produtos.
  const atualizarProdutos = async () => {
    setCarregandoProdutos(true);

    try {
      await sincronizarProdutos();
    } catch (error) {
      console.error("Erro ao carregar produtos:", error?.message, error?.response?.data, error);
    }
    finally {
      setCarregandoProdutos(false);
    }
  };
 
  return (
    <ProdutosContext.Provider
      value={{ produtos, carregandoProdutos, atualizarProdutos }}
    >
      {children}
    </ProdutosContext.Provider>
  );
};

export const usarProdutos = () => useContext(ProdutosContext);
