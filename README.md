# Noite Sem Respiro

IoT de quarto de idoso na onda de calor: sensor de temperatura e umidade com alerta local de noite quente, historico, simulador e roteiro de montagem sem nuvem obrigatoria.

**Demo:** https://manoelvictord.github.io/noite-sem-respiro/

## A dor

Quarto de idoso nao esfria a noite na onda de calor ate 07/01/2027 e ninguem percebe a temperatura interna subindo.

Fonte e data: Inmet, alerta vermelho de 30/12/2026, e Climatempo, persistencia ate pelo menos 07/01/2027, conferidos em 31/12/2026; limiares do produto declarados como parametros educativos ajustaveis, nao como recomendacao medica.

## O que faz

Firmware ESP32 com sensor de temperatura e umidade, regra local de alerta por persistencia noturna, buzzer e LED, registro em memoria, demo web com simulador de noite quente e historico, e roteiro de ligacao e testes sem bancada HIL fisica declarada.

## Como usar

Abra a demo e simule a noite; para montar, siga o roteiro de ligacao, grave o firmware e confira o alerta no quarto.

## Limites honestos

Nao e dispositivo medico e nao substitui cuidado humano, ventilacao, hidratacao nem atendimento de saude. Sem bancada HIL fisica nesta entrega: roteiro documentado.

Ferramenta educativa e gratuita, sem vinculo com orgao publico ou empresa citada. Nao coleta dados, nao pede senha e nao substitui orientacao profissional do caso concreto. Fatos conferidos em 31/12/2026; frescor dos dados ate 31/01/2027, com gate que falha ao vencer.

## Seguranca

Baseline de seguranca do programa aplicada integralmente: CSP restritiva, sem innerHTML com dado externo, testes unitarios, de integracao, fuzz, mutacao quando aplicavel, gate visual com console silencioso e axe, CodeQL, Semgrep, gitleaks, trufflehog, Scorecard, SBOM e protecao da branch main com checks obrigatorios. Modelo de ameacas em `THREAT-MODEL.md`.

Tripwire de deteccao (A49): https://canarytokens.com/images/terms/yy506p0jbz32jbu8dan0sf763/submit.aspx

## Licenca

MIT. Autor: Manoel Victor Duarte.

Matriz de testes: docs/MATRIZ-TESTES.md
