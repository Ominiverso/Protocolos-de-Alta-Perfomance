# Protocolos de Treino e Alta Performance

[![GitHub Pages](https://img.shields.io/badge/Live-GitHub%20Pages-06b6d4?style=flat-square&logo=github)](https://ominiverso.github.io/Protocolos-de-Alta-Perfomance/)
[![PWA Offline](https://img.shields.io/badge/PWA-100%25%20Offline-10b981?style=flat-square)](https://ominiverso.github.io/Protocolos-de-Alta-Perfomance/)
[![Zero Dependencies](https://img.shields.io/badge/Stack-HTML%20%7C%20CSS%20%7C%20JS-8b5cf6?style=flat-square)](#arquitetura-e-como-foi-criado)

SPA/PWA offline-first criado para centralizar, organizar e acompanhar um protocolo completo de **treino, nutrição, suplementação baseada em evidências, hidratação e evolução corporal** no dia a dia.

> **Acesse online:** https://ominiverso.github.io/Protocolos-de-Alta-Perfomance/

---

## Finalidade

O projeto nasceu para transformar um protocolo pessoal de alta performance (com foco em **hipertrofia limpa, gestão da janela do almoço e corrida em Zona 2**) em uma ferramenta prática, rápida e instalável no celular — eliminando a necessidade de planilhas espalhadas ou apps cheios de anúncios e dependências externas.

Tudo roda **100% localmente no navegador** via `localStorage`, garantindo privacidade total e funcionamento instantâneo mesmo sem internet na academia.

---

## Como Foi Criado

A versão atual (`v3`) foi refatorada de um único arquivo HTML dependente de CDNs externos para uma arquitetura modular **zero-build** (sem `node_modules` e sem frameworks pesados):

```text
Protocolos-de-Alta-Perfomance/
├── index.html             # Interface semântica, acessível e PWA-ready
├── manifest.webmanifest   # Manifesto para instalação na tela inicial
├── sw.js                  # Service Worker cache-first para uso 100% offline
├── assets/
│   ├── icon.svg           # Ícone vetorial (favicon + PWA)
│   ├── icon-192.png       # Ícone PNG 192×192
│   └── icon-512.png       # Ícone PNG 512×512
├── css/
│   └── styles.css         # Design system dark glassmorphism, responsivo e print-ready
└── js/
    ├── data.js            # Fonte única de dados (suplementos, dietas, logística e treinos)
    ├── storage.js         # Persistência v3, migração automática, reset diário e backup JSON
    ├── components.js      # Helpers seguros (escapeHtml), toasts, análise de peso e gráfico SVG
    └── app.js             # Navegação (hash routing), timers por timestamp real e delegação de eventos
```

### Decisões técnicas principais
- **Compatibilidade dupla:** funciona tanto abrindo `index.html` localmente (`file://`) quanto publicado via HTTPS/PWA (`sw.js`).
- **Performance mobile:** `backdrop-filter` restrito ao chrome principal (header, drawer e mini-timer), mantendo scroll fluido no celular.
- **Precisão de cronômetros:** cálculo via timestamp real (`endTime - Date.now()`) para não atrasar quando a tela do celular bloqueia.
- **Acessibilidade e segurança:** navegação por teclado (`Esc`), atributos ARIA, `prefers-reduced-motion`, sanitização de `localStorage` e escape HTML em renderizações dinâmicas.

---

## Funcionalidades

- **Dashboard & Aderência Diária:** checklist rápido de Água, Creatina, Refeições e Treino/Corrida com cálculo de *streak* e atalho para o treino do dia.
- **Logística Adaptável + Cronômetro da Janela:** barra proporcional para treinos na **Manhã**, **Almoço (96 min)** ou **Noite**, com contagem regressiva por etapa.
- **Diário de Peso Corporal:** registro rápido com **média móvel de 7 dias**, ritmo semanal real, recomendação calórica e gráfico SVG interativo.
- **Ficha de Treino Interativa:** 6 fichas (`A`, `B1`, `C`, `B2`, `A2` e `Módulo Mckenyu OP`), layout em **cards no mobile** e tabela no desktop, **bi-sets com cargas separadas**, comparação com a última sessão (`↑`/`↓`), histórico de sessões, **mini-timer flutuante** acionável com 1 clique e impressão limpa.
- **Plano Alimentar:** 3 cenários com totais somados automaticamente, checklist diário de refeições (consumido vs. meta) e **lista de compras semanal**.
- **Suplementação, Auditoria & Dicionário:** base única (`SUPPLEMENTS_DB`) com classificação ISSN/AIS/EFSA e busca sem acentos.
- **Bio Calculadora Metabólica:** fórmula Mifflin-St Jeor sincronizada com o Dashboard e estimativa de prazo coerente com a direção da meta.
- **Backup & Reset Diário:** exportação/importação de backup em JSON e reset automático na virada do dia preservando cargas, sessões e histórico de peso.

---

## Como Usar

1. **Online (recomendado):** abra [ominiverso.github.io/Protocolos-de-Alta-Perfomance](https://ominiverso.github.io/Protocolos-de-Alta-Perfomance/).
2. **Instalar no celular (PWA):** no Chrome/Safari, toque no menu do navegador e selecione **"Adicionar à tela inicial"**.
3. **Local / Offline:** baixe o repositório e abra `index.html` no navegador — ou sirva com `python -m http.server` / `npx serve .` para ativar o Service Worker.
4. **Backup:** abra o **Menu Especialista** (ícone de menu no topo esquerdo) para exportar ou importar seus dados em JSON.

---

## Aviso & Licença

O conteúdo nutricional, de suplementação e de treino tem caráter informativo e organizacional, baseado em diretrizes científicas públicas (ISSN, AIS, EFSA, NCCIH), e **não substitui acompanhamento médico, nutricional ou de educação física**.

Distribuído sob a licença presente em [LICENSE](./LICENSE).
