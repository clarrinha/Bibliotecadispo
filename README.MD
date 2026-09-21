#  Sistema de Gerenciamento de Biblioteca Online

<p align="center">
  <img src="https://img.shields.io/badge/Status-Em%20Desenvolvimento-yellow" alt="Status">
  <img src="https://img.shields.io/badge/Projeto-Acadêmico-blue" alt="Projeto">
  <img src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white" alt="CSS3">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white" alt="Cloudflare Workers">
</p>

---

#  Sobre o Projeto

O Sistema de Gerenciamento de Biblioteca Online foi desenvolvido com o objetivo de modernizar e facilitar a administração de bibliotecas através de uma plataforma digital intuitiva, organizada e eficiente.

O sistema permite o gerenciamento completo do acervo bibliográfico, incluindo cadastro de livros, autores, categorias, membros, empréstimos e reservas, centralizando todas as informações em um único ambiente.

---

#  Objetivos

- Automatizar o gerenciamento de bibliotecas;
- Organizar o acervo bibliográfico;
- Facilitar o controle de empréstimos e devoluções;
- Gerenciar reservas de livros;
- Centralizar informações dos membros;
- Melhorar a experiência dos usuários;
- Garantir maior organização e controle dos dados.

---

#  Funcionalidades

##  Gerenciamento de Livros

- Cadastro de livros;
- Atualização de informações;
- Consulta ao acervo;
- Controle de disponibilidade;
- Organização das obras cadastradas.

##  Gerenciamento de Autores

- Cadastro de autores;
- Atualização de informações;
- Associação de autores aos livros;
- Consulta de autores cadastrados.

##  Gerenciamento de Categorias

- Cadastro de categorias;
- Organização dos livros por gênero;
- Consulta de categorias disponíveis.

##  Gerenciamento de Membros

- Cadastro de membros;
- Atualização de dados;
- Consulta de registros;
- Controle dos usuários da biblioteca.

##  Gerenciamento de Empréstimos

- Registro de empréstimos;
- Controle de devoluções;
- Histórico de movimentações;
- Consulta de empréstimos ativos.

##  Gerenciamento de Reservas

- Registro de reservas;
- Consulta de reservas;
- Controle de disponibilidade dos livros.

---

## Arquitetura do Projeto

O sistema foi desenvolvido utilizando uma arquitetura dividida em três
principais partes: **Web**, **Mobile** e **Back-end**. Essa organização
permite separar as responsabilidades do sistema, facilitando a manutenção,
a evolução e a reutilização dos serviços.

### Estrutura do Projeto

```text
Bibliotecadispo/
├── functions/          # Back-end e API
├── web/                # Aplicação Web
├── mobile/             # Aplicação Mobile
└── README.md           # Documentação do projeto
---

#  Tecnologias Utilizadas

## Front-end

- HTML
- CSS
- JavaScript
- Vite

## Back-end

- TypeScript
- Cloudflare Workers
- Bun Runtime

## Banco de Dados

- PostgreSQL

## Ferramentas

- Git
- GitHub
- Visual Studio Code

---

# Estrutura do Projeto

```bash
BIBLIOTECAWEB/

│
├── doc/
│   └── README.md
│
├── functions/
│   ├── node_modules/
│   ├── .env
│   ├── bun.lock
│   ├── index.ts
│   ├── package.json
│   └── tsconfig.json
│
├── web/
│   ├── node_modules/
│   ├── public/
│   │
│   ├── app.js
│   ├── config.js
│   ├── schema-postgres.sql
│   ├── style.css
│   │
│   ├── index.html
│   ├── livros.html
│   ├── autores.html
│   ├── categorias.html
│   ├── membros.html
│   ├── emprestimos.html
│   ├── sobre.html
│   │
│   ├── package.json
│   ├── vite.config.ts
│   ├── bun.lock
│   └── .gitignore
│
├── mobile/
│   ├── .claude/
│   ├── .expo/
│   ├── .vscode/
│   ├── assets/
│   ├── node_modules/
│   ├── scripts/
│   │
│   ├── src/
│   │
│   ├── app/
│   │   ├── _layout.tsx
│   │   ├── autores.tsx
│   │   ├── categorias.tsx
│   │   ├── emprestimos.tsx
│   │   ├── explore.tsx
│   │   ├── index.tsx
│   │   ├── livros.tsx
│   │   ├── login.tsx
│   │   ├── membros.tsx
│   │   └── registro.tsx
│   │
│   ├── components/
│   ├── constants/
│   │   └── theme.ts
│   │
│   ├── hooks/
│   │
│   ├── services/
│   │   ├── api.ts
│   │   └── auth.ts
│   │
│   ├── global.css
│   ├── package.json
│   └── tsconfig.json
│
├── fork.json
└── .gitignore

```

### Estrutura da Aplicação Mobile

A pasta `mobile/` contém a versão mobile do sistema de biblioteca,
desenvolvida com **React Native** e **Expo**.

- **`app/`** → contém as telas da aplicação e a configuração de navegação utilizando Expo Router.
- **`components/`** → contém componentes reutilizáveis da aplicação.
- **`constants/`** → contém constantes e configurações visuais, como o tema da aplicação.
- **`hooks/`** → contém hooks personalizados utilizados pela aplicação.
- **`services/`** → responsável pela comunicação com a API e pelos serviços de autenticação.
- **`assets/`** → contém imagens, ícones e outros recursos utilizados no aplicativo.
- **`scripts/`** → contém scripts auxiliares do projeto.
- **`global.css`** → contém estilos globais utilizados na aplicação.
- **`package.json`** → contém as dependências e configurações do projeto mobile.
- **`tsconfig.json`** → contém as configurações do TypeScript.

### Telas do Aplicativo Mobile

A pasta `app/` possui as principais interfaces do aplicativo:

- `index.tsx` → tela inicial;
- `login.tsx` → tela de login;
- `registro.tsx` → tela de cadastro;
- `livros.tsx` → gerenciamento de livros;
- `autores.tsx` → gerenciamento de autores;
- `categorias.tsx` → gerenciamento de categorias;
- `membros.tsx` → gerenciamento de membros;
- `emprestimos.tsx` → gerenciamento de empréstimos;
- `explore.tsx` → tela de exploração;
- `_layout.tsx` → configuração do layout e da navegação das telas.

### Serviços

A pasta `services/` centraliza a comunicação da aplicação mobile com o
back-end:

- `api.ts` → responsável pelas requisições à API;
- `auth.ts` → responsável pelos serviços relacionados à autenticação.

Dessa forma, as aplicações **Web** e **Mobile** utilizam o back-end
presente em `functions/`, mantendo a comunicação com os dados e as
regras de negócio centralizadas.
---

#  Módulos do Sistema

| Módulo | Descrição |
|---------|-----------|
| Livros | Gerenciamento do acervo bibliográfico |
| Autores | Cadastro e gerenciamento de autores |
| Categorias | Organização dos livros por categoria |
| Membros | Controle dos usuários da biblioteca |
| Empréstimos | Registro e controle de empréstimos |
| Reservas | Gerenciamento de reservas |

---

#  Como Executar o Projeto
## Executar o Aplicativo Mobile

### 1. Entrar na Pasta do Mobile

```bash
cd mobile
```

### 2. Instalar as Dependências

```bash
npm install
```

### 3. Executar o Aplicativo

```bash
npx expo start
```

Após iniciar o Expo, será possível executar o aplicativo utilizando o
**Android Emulator** ou o **Expo Go**.

### 4. Executar Diretamente no Android Emulator

Com o emulador Android aberto, execute:

```bash
npx expo start --android
```

O aplicativo será iniciado automaticamente no emulador Android.

### Comandos Resumidos

```bash
cd mobile
npm install
npx expo start --android
```
---

#  Banco de Dados

O projeto utiliza PostgreSQL para armazenamento dos dados.

Principais entidades:

- Livros
- Autores
- Categorias
- Membros
- Empréstimos
- Reservas

A estrutura completa pode ser encontrada no arquivo:

```text
web/schema-postgres.sql
```


# Desenvolvimento

Projeto desenvolvido para fins acadêmicos na disciplina de Programação Web.

### Integrante

- Maria Clara Nascimento

# Diagrama de Classes e Casos de Uso

# 📊 Diagrama de Classes e Casos de Uso

## Diagrama de Casos de Uso

![Diagrama de Casos de Uso](doc/diagrama%20de%20casos%20de%20uso.jpg)

## Diagrama de Classes

![Diagrama de Classes](doc/diagrama%20de%20classes.jpg)