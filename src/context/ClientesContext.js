import { createContext, useContext, useEffect, useState } from "react";
import { buscarStorage, salvarStorage } from "../storage/ControladorStorage";
import { buscarClientes } from "../API/buscarClientes";
import { useAuth } from "./AuthContext";
import { obterFiltroVendedor } from "../utils/permissoes";

const ClientesContext = createContext();

export const ClientesProvider = ({ children }) => {
  const [clientes, setClientes] = useState([]);
  const [carregandoClientes, setCarregandoClientes] = useState(true);

  const { user } = useAuth();

  async function sincronizarClientes() {
    if (!user) return;

    // Utiliza controle centralizado de permissões
    const vendedorAtual = obterFiltroVendedor(user);
    const params = vendedorAtual ? { vendedor: vendedorAtual } : {};

    const data = await buscarClientes(params);

    if (!Array.isArray(data)) {
      throw new Error("Resposta inválida da API");
    }

    setClientes(data);
    await salvarStorage("@clientes", data);
  }

  useEffect(() => {
    // Enquanto o usuário ainda não foi carregado do storage/token, não faz nada
    if (!user) return;

    async function carregarClientes() {
      setCarregandoClientes(true);
      try {
        const cache = await buscarStorage("@clientes");

        if (Array.isArray(cache) && cache.length > 0) {
          setClientes(cache);
        }

        await sincronizarClientes();
      } catch (error) {
        console.error("Erro ao carregar clientes:", error);
      } finally {
        setCarregandoClientes(false);
      }
    }

    carregarClientes();
  }, [user]); // ✅ agora reexecuta quando "user" for definido após o reload

  const atualizarClientes = async () => {
    setCarregandoClientes(true);
    try {
      await sincronizarClientes();
    } catch (error) {
      console.error("Erro ao atualizar clientes:", error);
    } finally {
      setCarregandoClientes(false);
    }
  };

  return (
    <ClientesContext.Provider
      value={{ clientes, carregandoClientes, atualizarClientes }}
    >
      {children}
    </ClientesContext.Provider>
  );
};

export const usarClientes = () => useContext(ClientesContext);
