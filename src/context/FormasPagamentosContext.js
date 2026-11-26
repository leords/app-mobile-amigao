import { createContext, useContext, useEffect, useState } from "react";
import { buscarFormasPagamento } from "../API/buscarFormasPagamento";
import { useAuth } from "./AuthContext";

const FormasPagamentosContext = createContext();

export const FormaPagamentosProvider = ({ children }) => {
  const [formasPagamento, setFormasPagamento] = useState([]);
  const [carregandoFormasPagamento, setCarregandoFormasPagamento] = useState(true);
  const { user } = useAuth();

  const carregarFormasPagamento = async () => {
    if (!user) return;
    setCarregandoFormasPagamento(true);
    try {
      const data = await buscarFormasPagamento();
      if (Array.isArray(data)) {
        setFormasPagamento(data);
      }
    } catch (error) {
      console.error("Erro ao carregar formas de pagamento:", error?.message || error);
    } finally {
      setCarregandoFormasPagamento(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setFormasPagamento([]);
      setCarregandoFormasPagamento(false);
      return;
    }

    carregarFormasPagamento();
  }, [user]);

  return (
    <FormasPagamentosContext.Provider
      value={{
        formasPagamento,
        carregandoFormasPagamento,
        atualizarFormasPagamento: carregarFormasPagamento,
      }}
    >
      {children}
    </FormasPagamentosContext.Provider>
  );
};

export const usarFormasPagamento = () => useContext(FormasPagamentosContext);