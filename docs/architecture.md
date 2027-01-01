# Arquitetura: Noite Sem Respiro

- `web/src/core.js`: núcleo puro de regras (limiares por quarto,
  classificação por indice e repetição, histerese, índice de
  calor, supervisão e umidade do sensor de abafada, validação,
  exportação, frescor). Sem DOM.
- `web/src/dados.js`: contexto datado do INMET com fonte e validade
  e cenários do simulador.
- `web/src/app.js`: interface do simulador, quarto vivo, histórico
  local e exportação. Sem innerHTML com dado externo.
- `firmware/src/noite.h/.cpp`: o mesmo núcleo em C++ puro, testável
  no host com Unity, espelhando limiares e estados do JS.
- `firmware/src/main.cpp`: amostragem do sensor de temperatura e da placa de abafada,
  janela de 10 segundos, LED, buzzer, botão, NVS, watchdog e rede
  local opcional com token.
- Sem servidor, sem nuvem e sem conta: Pages serve o simulador e o
  aparelho fala só na rede local do dono.

## Passada ESP-01 a ESP-07 de 2026-12-23, arquitetura (ESP-02)

Mapa de contextos delimitados (Fowler e Evans): Contextos delimitados: Sensores (calor e abafada, amostragem e supervisao; linguagem: indice, repeticao, sem leitura), Classificacao (estados por quarto com histerese; linguagem: quente, sem-respiro, noite critica), Resposta (historico e registro do morador; linguagem: noite quente, resposta, calibracao). Sensores nao decide estado, Classificacao nao le hardware, Resposta nao reclassifica a noite quente. O mesmo nucleo roda no simulador e no firmware, com limiares espelhados e testados. Termo que muda de sentido: limiar, que no sensor e indice bruta e na classificacao e o corte por quarto.

Topologia de times (Skelton e Pais): um unico time alinhado ao fluxo do produto, dono de todos os contextos, sem time de plataforma nem de subsistema complicado nesta escala; interacao por colaboracao dentro do time e servico apenas onde ha contrato testado. Carga cognitiva avaliada: contextos nomeados acima sao o limite do que o time precisa segurar.

CQRS: N/A justificado sem assimetria de leitura e escrita que pague modelo separado; leitura e escrita usam o mesmo nucleo e a mesma definicao. Feature toggles: N/A sem lancamento gradual de funcionalidade para publico; mudanca entra versionada com teste. Saga e inbox: N/A sem transacao distribuida entre servicos.
