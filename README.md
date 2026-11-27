# 📱 App de Suporte às Vendas Externas — Amigão Distribuidora

<p align="center">
  <img src="./src/assets/logo_name_horizontal.png" alt="Amigão Distribuidora de Bebidas" width="380" />
</p>

<p align="center">
  <strong>Aplicativo corporativo de Força de Vendas e Suporte Comercial em campo</strong><br>
  Desenvolvido sob medida para a <strong>Distribuidora de Bebidas Amigão</strong> (Canoinhas - SC).
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo%20SDK-58-000020?logo=expo&logoColor=white" alt="Expo SDK" />
  <img src="https://img.shields.io/badge/Architecture-Offline--First-198754?logo=pwa&logoColor=white" alt="Offline-First" />
  <img src="https://img.shields.io/badge/Backend-Node.js%20%7C%20PostgreSQL-336791?logo=postgresql&logoColor=white" alt="Backend" />
</p>

---

## 📸 Capturas de Tela do Aplicativo

<div align="center">
  <table>
    <tr>
      <th align="center" width="50%">📱 Menu Principal</th>
      <th align="center" width="50%">🗺️ Minha Rota & Clientes</th>
    </tr>
    <tr>
      <td align="center" valign="top">
        <img src="./assets/menu-app.png" width="260" alt="Menu Principal" /><br><br>
        <em>Interface intuitiva com controle RBAC, data e cards de ação rápida</em>
      </td>
      <td align="center" valign="top">
        <img src="./assets/minha-rota.png" width="260" alt="Minha Rota e Clientes" /><br><br>
        <em>Roteirização diária, métricas de positivação e CNPJ/CPF formatado</em>
      </td>
    </tr>
    <tr>
      <th align="center" width="50%">📊 Relatório de Vendas (Dashboard)</th>
      <th align="center" width="50%">⚡ Cobrança Pix Instantânea</th>
    </tr>
    <tr>
      <td align="center" valign="top">
        <img src="./assets/relatorio-vendas.png" width="260" alt="Minhas Vendas e Métricas" /><br><br>
        <em>Faturamento, ticket médio e divisão por formas de pagamento</em>
      </td>
      <td align="center" valign="top">
        <img src="./assets/cobranca-pix.png" width="260" alt="Cobrança Pix e QR Code" /><br><br>
        <em>QR Code dinâmico e código Copia-e-Cola no padrão oficial do Bacen</em>
      </td>
    </tr>
  </table>
</div>

---

## 🎯 Visão Geral do Projeto

O aplicativo foi projetado para operar no padrão **Offline-First**, permitindo que os vendedores externos trabalhem em áreas rurais ou de conectividade oscilante com máxima agilidade e sem perda de produtividade. Todas as operações críticas — como lançamento de novos pedidos, validação de estoques, consulta de clientes, cálculo de totais e coleta de GPS — funcionam de forma totalmente desacoplada da internet, realizando a sincronização com a API central (**`node-amiguinho-central`**) através de rotinas seguras de **Descarga** e **Carga**.

---

## 🚀 Funcionalidades Detalhadas

### 🗺️ 1. Minha Rota (Roteirização Diária Inteligente)
- Filtra automaticamente os clientes atendidos no dia da semana atual (`SEGUNDA`, `TERÇA`, `QUARTA`, etc.).
- **Indicadores Visuais de Desempenho:**
  - 🟢 **Positivados:** Clientes que já realizaram compra no dia com percentual da meta.
  - 🟠 **Tendência de Positivação:** Clientes em atendimento e pedidos acumulados.
  - 🟡 **Pendente:** Clientes previstos na rota aguardando visita em campo.
- **Identificação Completa:** Exibição do nome fantasia, CNPJ/CPF formatado, endereço e cidade de cada estabelecimento.
- Acesso rápido em um toque para iniciar um novo pedido ou consultar o histórico do cliente.

### 📋 2. Pedidos & Histórico de Vendas do Dia
- **Listagem Consolidada:** Exibe os pedidos do dia atual mesclando pedidos salvos no aparelho (offline) e pedidos já sincronizados na Central.
- **Cópia de Nota de Pedido (Estilo Cupom Fiscal):**
  - Identificação completa com dados da distribuidora (Razão Social, CNPJ, Endereço).
  - Dados do destinatário com **Nome do Cliente** e **CNPJ/CPF formatado** para fácil conferência.
  - Relação de itens com quantidade, valor unitário e subtotal.
  - Forma de pagamento e valor total da nota.
- **Comprovantes & Compartilhamento:**
  - Captura da nota em alta definição (`react-native-view-shot`).
  - Salvamento automático na galeria do celular (`expo-media-library`).
  - Envio e compartilhamento direto via **WhatsApp** para confirmação do cliente.
- **Edição de Pedidos com Proteção em Camadas (Abordagem A):**
  - **Pedidos no Aparelho (`digitado`):** Edição 100% livre e offline.
  - **Pedidos na Central (`enviado`):** Exige conexão ativa com a internet para verificar se a mercadoria já foi carregada no caminhão (`status: carregado` / `cargaId`). Se já estiver em carga física, a edição é bloqueada para evitar divergências de estoque físico.
  - **Dupla Confirmação:** Diálogo de confirmação antes de salvar qualquer alteração.

### 💵 3. Gestão de Pagamentos & Cobrança de Débitos
- **Consulta de Contas a Receber:** Visualização detalhada das pendências financeiras e débitos por cliente.
- **Baixa em Campo:** Registro de pagamentos recebidos pelo vendedor (Dinheiro, Pix, Cheque, etc.).
- **Auditoria Financeira Estrita:** Todo pagamento criado em campo é registrado obrigatoriamente com o status inicial `'coletado'`, garantindo que o financeiro da distribuidora realize a conferência antes da baixa definitiva.

### 👤 4. Cadastro de Novos Clientes
- **Consulta Automática na Receita Federal (CNPJ):**
  - Busca pública instantânea via API pelo CNPJ digitado.
  - Preenchimento automático de Razão Social, Nome Fantasia, Município, Bairro e Logradouro.
- **Validação Matemática de CPF:** Verificação de dígitos verificadores para clientes pessoa física.
- Envio das solicitações de cadastro direto para o banco de dados central da distribuidora.

### ⚡ 5. Cobrança Instantânea via Pix
- **QR Code Dinâmico:** Geração instantânea na tela do celular para leitura pelo app do banco do cliente.
- **Pix Copia-e-Cola:** Código alfanumérico no padrão oficial EMV / Banco Central.
- **Cálculo de Checksum CRC16:** Implementação própria do algoritmo CRC-CCITT (Polinômio `0x1021`) garantindo 100% de conformidade com as instituições financeiras.

### 📍 6. Fora de Rota (Busca Geral de Clientes)
- Permite a venda para qualquer cliente da base, mesmo fora do dia padrão de atendimento.
- Campo de busca instantânea com filtro em tempo real por nome fantasia, razão social ou cidade.

### 📈 7. Minhas Vendas (Dashboard & Relatórios)
- **Filtros por Período:** Abas dinâmicas para consulta de **Hoje**, **Este Mês** ou **Período Personalizado**.
- **Métricas Chave:** Faturamento total acumulado, quantidade de pedidos emitidos e ticket médio.
- **Distribuição por Forma de Pagamento:** Barras de progresso com percentual e valor para À Vista, Pix, Vale, Cartão, Boleto e Cheque.
- **Controle RBAC:** Visão individual para o Vendedor Externo e visão geral consolidada para o Administrador.

### 📦 8. Catálogo de Produtos & Saldo de Estoque
- Consulta a todo o catálogo de bebidas, embalagens e vasilhames.
- Exibição de preços unitários e saldo de estoque disponível.
- Validação automática de saldo no momento do lançamento do pedido, impedindo vendas com quantidade superior ao disponível.

### 🔄 9. Comunicação (Carga & Descarga de Dados)
- **Descarga:**
  - Envio em lote dos pedidos pendentes armazenados localmente para a API.
  - Envio das coordenadas geográficas (GPS) coletadas no momento da venda.
  - Atualização dos saldos de estoque após sincronização confirmada.
- **Carga:**
  - Limpeza segura de caches obsoletos no dispositivo.
  - Recarga completa da base atualizada de produtos, preços e clientes.

### ℹ️ 10. Informações da Empresa
- Dados cadastrais oficiais da Distribuidora de Bebidas Amigão (CNPJ, endereço da matriz e telefones).
- Informações sobre a versão do sistema e status de conectividade.

---

## 🛡️ Controle de Acesso & Perfis (RBAC)

O aplicativo possui controle de permissões centralizado (`src/utils/permissoes.js`):

| Perfil | Escopo de Visão | Regra de Consulta na API |
| :--- | :--- | :--- |
| **Administrador (`ADMIN`)** | Toda a Distribuidora | Parâmetro `vendedor = undefined` (retorna dados globais de todos os vendedores e clientes). |
| **Vendedor Externo (`EXTERNO`)** | Própria Carteira | Parâmetro `vendedor = user.nome.toLowerCase()` (acesso estrito aos seus próprios clientes e vendas). |

---

## 🔄 Arquitetura de Sincronização & Persistência

```
  ┌────────────────────────────────────────────────────────┐
  │                   VENDEDOR EM CAMPO                    │
  │                  (Com ou sem Internet)                 │
  └───────────────────────────┬────────────────────────────┘
                              │
                    1. Grava no Storage Local
                              ▼
  ┌────────────────────────────────────────────────────────┐
  │                 AsyncStorage (Dispositivo)             │
  │  • @pedidos         (Fila técnica para Descarga)       │
  │  • @pedidoParaLista (Exibição visual da nota)          │
  │  • @gps             (Coordenadas da venda)             │
  │  • @pagamentos      (Baixas e débitos coletados)       │
  │  • @clientes        (Cache da base de clientes)        │
  │  • @produtos        (Catálogo e saldos de estoque)     │
  └───────────────────────────┬────────────────────────────┘
                              │
                    2. Envio Online / Descarga
                              ▼
  ┌────────────────────────────────────────────────────────┐
  │                  API Central (Node.js)                 │
  │   Rotas: /novo-pedido-app, /pagamentos, /status-pedido  │
  └───────────────────────────┬────────────────────────────┘
                              │
                    3. Persistência Final
                              ▼
  ┌────────────────────────────────────────────────────────┐
  │                 Banco de Dados PostgreSQL              │
  └────────────────────────────────────────────────────────┘
```

---

## 💻 Stack Tecnológica

### Mobile (Front-end):
- **Framework:** [React Native](https://reactnative.dev/) (v0.88) com [Expo SDK](https://expo.dev/) (^58)
- **Linguagem:** JavaScript (ES6+ JSX)
- **Navegação:** `@react-navigation/native` & `@react-navigation/native-stack`
- **Comunicação HTTP:** [Axios](https://axios-http.com/) com `axios-retry` e interceptors para Refresh Token JWT
- **Persistência Local:** `@react-native-async-storage/async-storage`
- **Geolocalização:** `expo-location` e `expo-network`
- **Gráficos & UI:** `react-native-chart-kit`, `react-native-progress`, `@expo/vector-icons`
- **Mídia & Comprovantes:** `react-native-view-shot` e `expo-media-library`
- **Cobrança Pix:** `react-native-qrcode-svg` e cálculo CRC16 próprio

### Integração (Back-end):
- **Servidor:** Node.js com Express
- **ORM / Banco:** Prisma ORM com banco de dados relacional **PostgreSQL**
- **Autenticação:** Híbrida via JWT (Access Token de 10h) + Refresh Token stateful (7 dias) com renovação transparente em fila (*anti-thundering herd*)

---

## ⚙️ Instalação e Execução

### Pré-requisitos:
- [Node.js](https://nodejs.org/) (versão LTS recomendada: 18 ou superior)
- Gerenciador de pacotes `npm` ou `yarn`
- Dispositivo físico com o app **Expo Go** (Android/iOS) ou emulador configurado

### 1. Clonar o repositório:
```bash
git clone https://github.com/LeonardoRodrigues01/app-distribuidora-amigao.git
cd app-distribuidora-amigao
```

### 2. Instalar as dependências:
```bash
npm install
```

### 3. Configurar variáveis de ambiente (`.env`):
Crie um arquivo `.env` na raiz do projeto com a URL da API da Central:
```env
EXPO_PUBLIC_API_URL=https://sua-api-central.up.railway.app
```

### 4. Iniciar o servidor de desenvolvimento:
```bash
npx expo start
```
Escaneie o QR Code gerado pelo terminal através do app **Expo Go** no celular.

---

## 👨‍💻 Desenvolvedor & Manutenção

Projeto concebido, desenvolvido e mantido por:  
**Leonardo Rodrigues** — Desenvolvedor Full Stack  
*Distribuidora de Bebidas Amigão — Canoinhas, SC*
