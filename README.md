# DeskChat

Cliente desktop de comunicação construído com Electron, TypeScript e Vite.
Possui autenticação, cadastro, verificação de e-mail, recuperação de senha,
presença online, mensagens em tempo real e chamadas de áudio com WebRTC.

## Arquitetura

- `src/main`: processo principal do Electron, acesso à API, sessão e Socket.IO.
- `src/preload`: ponte IPC exposta ao renderer com `contextIsolation` habilitado.
- `src/renderer`: interface, estado local e WebRTC.
- `src/common`: contratos compartilhados entre os processos.
- `tests`: testes que não pertencem exclusivamente a um dos processos.

O refresh token é persistido com `safeStorage`. O access token permanece somente
em memória.

## Requisitos

- Node.js 22.13 ou mais recente
- npm 10 ou mais recente
- API e servidor Socket.IO compatíveis com os eventos usados pelo cliente

## Configuração

Copie `.env.example` para `.env` e preencha:

```dotenv
API_URL=http://localhost:3000/api
SOCKET_URL=http://localhost:3000
WEB_URL=http://localhost:5173
```

`WEB_URL` é usado apenas durante o desenvolvimento. `API_URL` e `SOCKET_URL`
também precisam estar disponíveis no ambiente ao executar uma versão empacotada.
Essas variáveis devem conter URLs completas. Na versão empacotada, API e Socket.IO devem usar HTTPS.

## Desenvolvimento

```bash
npm install
npm run dev
```

O comando inicia o compilador do processo principal, a verificação do renderer,
o Vite e o Electron em modo de recarregamento automático.

## Qualidade e build

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

Para executar todas as verificações:

```bash
npm run check
```

## Empacotamento

```bash
npm run package
```

Os artefatos são gravados em `release/`. A configuração atual gera AppImage no
Linux e instalador NSIS no Windows. Antes de distribuir, adicione ícones, assinatura
de código e uma estratégia de configuração dos endpoints de produção.
