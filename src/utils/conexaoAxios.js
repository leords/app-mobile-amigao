import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axiosRetry from "axios-retry";

function getBaseURL() {
  const servidor = process.env.EXPO_PUBLIC_API_URL;
  return (servidor || "https://api.amigaodistribuidora.com.br").replace(/\/+$/, "");
}

export const api = axios.create({
  baseURL: getBaseURL(),
  timeout: 15000,
});

axiosRetry(api, {
  retries: 2,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) =>
    axiosRetry.isNetworkError(error) || axiosRetry.isRetryableError(error),
});

// Helper para setar Authorization com suporte a AxiosHeaders e objetos comuns
const aplicarTokenNoHeader = (headers, token) => {
  if (!headers) return;
  if (typeof headers.set === "function") {
    headers.set("Authorization", `Bearer ${token}`);
  } else {
    headers["Authorization"] = `Bearer ${token}`;
    headers.Authorization = `Bearer ${token}`;
  }
};

// ==========================================
// AUTENTICAÇÃO - INTERCEPTOR DE REQUISIÇÃO
// ==========================================
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("token");
  if (token) {
    if (!config.headers) {
      config.headers = {};
    }
    aplicarTokenNoHeader(config.headers, token);
  }
  return config;
});

// ==========================================
// AUTENTICAÇÃO - INTERCEPTOR DE RESPOSTA (REFRESH)
// ==========================================
let isRefreshing = false;
let filaRequisicoes = [];

const processarFila = (erro, token = null) => {
  filaRequisicoes.forEach((promessa) => {
    if (erro) {
      promessa.reject(erro);
    } else {
      promessa.resolve(token);
    }
  });
  filaRequisicoes = [];
};

// Callback opcional para forçar logout global (setado pelo AuthContext)
let onSessaoExpirada = () => {};
export const definirCallbackSessaoExpirada = (callback) => {
  onSessaoExpirada = callback;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Se não tem response (erro de rede / timeout), deixa o axios-retry cuidar
    if (!error.response || !originalRequest) {
      return Promise.reject(error);
    }

    const statusInvalido = error.response.status === 401;
    const jaTentouRenovar = originalRequest._retryAuth;
    const ehRotaDeAuth =
      originalRequest.url?.includes("/login") ||
      originalRequest.url?.includes("/refresh-token") ||
      originalRequest.url?.includes("/logout");

    if (statusInvalido && !jaTentouRenovar && !ehRotaDeAuth) {
      originalRequest._retryAuth = true;

      // Se já houver renovação em andamento, enfileira a requisição
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          filaRequisicoes.push({ resolve, reject });
        })
          .then((novoToken) => {
            aplicarTokenNoHeader(originalRequest.headers, novoToken);
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const storedRefreshToken = await AsyncStorage.getItem("refreshToken");

        if (!storedRefreshToken) {
          throw new Error("Refresh token não encontrado no dispositivo");
        }

        // Faz chamada direta via axios puro para evitar interceptors em loop
        const { data } = await axios.post(
          `${getBaseURL()}/refresh-token`,
          { refreshToken: storedRefreshToken },
          { timeout: 15000 }
        );

        if (!data?.token) {
          throw new Error("Novo token não retornado pelo servidor");
        }

        const novoAccessToken = data.token;

        // Atualiza APENAS o Access Token (mantém o refreshToken original intacto)
        await AsyncStorage.setItem("token", novoAccessToken);

        // Processa todas as requisições que estavam aguardando na fila
        processarFila(null, novoAccessToken);

        // Atualiza a requisição original e a reexecuta
        aplicarTokenNoHeader(originalRequest.headers, novoAccessToken);
        return api(originalRequest);
      } catch (refreshError) {
        // Rejeita todas as requisições que estavam aguardando
        processarFila(refreshError, null);

        // ⚠️ REGRA OFFLINE-FIRST:
        // Só limpa o storage e desloga se o servidor explicitamente rejeitou com 401 ou 403
        // (indicando que o refresh token de 7 dias expirou ou foi revogado no banco).
        // Se for erro de rede/timeout/queda de conexão (!refreshError.response), PRESERVA a sessão local!
        const statusErro = refreshError.response?.status;
        const sessaoRealmenteInvalida = statusErro === 401 || statusErro === 403;

        if (sessaoRealmenteInvalida) {
          await AsyncStorage.multiRemove([
            "token",
            "refreshToken",
            "nomeUsuario",
            "idUsuario",
            "nivelAcesso",
          ]);

          if (typeof onSessaoExpirada === "function") {
            onSessaoExpirada();
          }
        }

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
