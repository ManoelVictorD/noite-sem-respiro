# Dicionário de dados: Noite Sem Respiro

Quarto monitorado: nome (2 a 60 caracteres), tipo (quarto-idoso,
quarto-crianca, quarto-interno, quarto-cobertura, outro), indice
(0 a 100), horasAcima na janela de 10 segundos (0 a 600),
umidadePct (0 a 100), leituraOk (booleano), limiarForte opcional
(30 a 100; vazio usa o padrão do quarto).

Resposta à noite quente: quando (ISO 8601), quartoNome, tipo, acoes
(recolheu-carro, cobriu-placa-ou-cobertura, fechou-janelas,
conferiu-quarto), indicePico (0 a 100), horasAcima
(0 a 600). Conferir o quarto é obrigatório.

Estados: respira, abafada, quente, sem-respiro, critica e
sem-leitura. Limiares padrão por quarto em índice de calor
(quente, sem-respiro, forte, com pelo menos 3 horas fortes na
janela): carro na rua 45/60/78, placa solar 40/55/72, cobertura
frágil 42/58/75, estufa e horta 38/52/68, outro 45/60/78. Limiar
forte próprio deriva quente em 60% e sem-respiro em 80%. Todo limiar
é valor de projeto ajustável na calibração, não garantia de
detecção.

Firmware: indice do último segundo, horas fortes da janela de
10 segundos, umidade da placa de abafada, maior indice, alertas e
reconhecimentos em NVS. JSON local de /status com estado, indice,
horas_fortes_janela, abafada_pct, maior_indice, limiar_forte,
alertas, reconhecimentos e uptime_ms.

Dados datados: contexto do INMET de 20/12/2026 com validade até
31/01/2027 e leitura do alerta conferida em 22/12/2026 com validade
até 30/06/2027. Frescor reprova o CI ao vencer.

## Passada ESP-01 a ESP-07 de 2026-12-23, dados (ESP-06)

Grao declarado: uma linha por janela de leitura classificada e uma por resposta registrada. Camada semantica: estado, indice de calor e limiar por quarto tem definicao unica neste dicionario; simulador, historico e firmware leem a mesma definicao, com limiares espelhados e testados. Dimensao de variacao lenta tipo 2: N/A por superficie inexistente, sem armazem analitico; calibracao nova vale da data do registro e o historico guarda o limiar usado, sem reescrever noite quente antiga.

Contrato de dados: campo novo ou renomeado atualiza este dicionario e o teste de contrato na mesma passada; divergencia entre dado e definicao reprova no CI onde ha suite de contrato.
