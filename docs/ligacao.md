# Ligacao e bancada: Noite Sem Respiro

| Peca | Pino do ESP32 |
|---|---|
| Sensor de temperatura analogico (sinal) | GPIO 34 |
| Sensor de umidade (saida analogica) | GPIO 35 |
| Botao de reconhecimento | GPIO 26 |
| LED verde / amarelo / vermelho | GPIO 25 / 33 / 32 |
| Buzzer | GPIO 14 |
| Alimentacao | 5 V USB, caixa ventilada longe da cama |

Temperatura: sensor analogico (por exemplo LM35 ou modulo
equivalente) na altura da cama, longe de janela, ventilador direto e
fonte de calor, com cabo curto ate o GPIO 34. O indice de calor de 0
a 100 sai da calibracao entre linha de base (quarto fresco) e fundo
de escala (quarto quente conhecido com termometro de referencia).

Umidade: modulo analogico de umidade no GPIO 35, ao lado do sensor
de temperatura. As bandas de supervisao da ligacao documentada sao:
ate 300 falha (curto), 301 a 1500 umidade alta, 1501 a 3300 circuito
integro, acima de 3300 falha (cabo rompido). Confirme as bandas do
seu modulo na bancada e ajuste se ele responder diferente.

Calibracao: com o quarto fresco de madrugada, anote a linha de base
do ADC (padrao 200). Com o quarto quente e termometro de referencia
ao lado, anote o fundo de escala de partida (padrao 3600). Banho
quente com porta fechada nao pode virar noite sem respiro sozinho:
pico isolado fica como quente; persistencia por horas e o sinal.

Instalacao: sensores na altura de quem dorme, sem sol direto, caixa
longe de cobertor e cabo sem esticar. Nao e dispositivo medico: o
alerta pede ventilar, oferecer agua e conferir o idoso; mal estar
pede atendimento de saude.

Roteiro de bancada (HIL) para quem montar, sem bancada fisica neste
ambiente: 1) ligar e conferir o serial (motivo do reinicio, maior
indice gravado); 2) soprar umidade no sensor e ver o estado abafada
sem buzzer; 3) aquecer o sensor por pouco tempo e ver quente sem
buzzer; 4) manter o calor simulado e ver sem-respiro com buzzer;
5) segurar o botao e confirmar o silencio de 30 minutos; 6)
desligar o cabo do sensor de umidade e ver sem leitura com buzzer em
ate 2 segundos; 7) com Wi-Fi, abrir a pagina local, conferir o JSON
de /status e reconhecer com token; 8) reiniciar e conferir o maior
indice persistido.
