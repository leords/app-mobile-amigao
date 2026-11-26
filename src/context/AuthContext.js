import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";
import { api, definirCallbackSessaoExpirada } from "../utils/conexaoAxios";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [sincronizando, setSincronizando] = useState(false);

  // Função deslogar
  const sair = async (forcarLocal = false) => {
    if (!forcarLocal) {
      try {
        const refreshToken = await AsyncStorage.getItem("refreshToken");
        if (refreshToken) {
          await api.post("/logout", { refreshToken });
        }
      } catch {
        // Se falhar no servidor, desloga localmente mesmo assim
      }
    }

    await AsyncStorage.multiRemove([
      "token",
      "refreshToken",
      "nomeUsuario",
      "idUsuario",
      "nivelAcesso",
    ]);
    setUser(null);
  };

  useEffect(() => {
    const checkUsuario = async () => {
      try {
        const token = await AsyncStorage.getItem("token");
        const nome = await AsyncStorage.getItem("nomeUsuario");
        const id = await AsyncStorage.getItem("idUsuario");
        const nivelAcesso = await AsyncStorage.getItem("nivelAcesso");

        if (token && id) {
          setUser({
            id: Number(id),
            nome,
            nivelAcesso,
            token,
          });
        }
      } catch (e) {
        console.error("Erro ao checar usuário no storage:", e);
      }
    };

    checkUsuario();

    // Registra o callback que o api.js vai chamar se o refresh falhar definitivamente
    definirCallbackSessaoExpirada(() => sair(true));
  }, []);

  // Função logar
  const login = async (credenciais) => {
    const token = credenciais?.token;
    const refreshToken =
      credenciais?.refreshToken || credenciais?.refresh_token;
    const usuario = credenciais?.usuario || {};

    if (token) {
      await AsyncStorage.setItem("token", token);
    }
    if (refreshToken) {
      await AsyncStorage.setItem("refreshToken", refreshToken);
    }
    if (usuario.nome) {
      await AsyncStorage.setItem("nomeUsuario", usuario.nome);
    }
    if (usuario.id) {
      await AsyncStorage.setItem("idUsuario", String(usuario.id));
    }
    if (usuario.nivelAcesso) {
      await AsyncStorage.setItem("nivelAcesso", usuario.nivelAcesso);
    }

    setUser({
      id: usuario.id,
      nome: usuario.nome,
      nivelAcesso: usuario.nivelAcesso,
      token: token,
    });
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, sincronizando, setSincronizando, login, sair }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
