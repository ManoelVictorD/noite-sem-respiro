# Design: Noite Sem Respiro

Identidade de abajur de cabeceira: fundo azul noite profundo, luz quente de alerta, curva de temperatura como fio de luz. Diferente do modelo.

Dor: Quarto de idoso nao esfria a noite na onda de calor ate 07/01/2027 e ninguem percebe a temperatura interna subindo.

Fonte e data: Inmet, alerta vermelho de 30/12/2026, e Climatempo, persistencia ate pelo menos 07/01/2027, conferidos em 31/12/2026; limiares do produto declarados como parametros educativos ajustaveis, nao como recomendacao medica.

Limites: Nao e dispositivo medico e nao substitui cuidado humano, ventilacao, hidratacao nem atendimento de saude. Sem bancada HIL fisica nesta entrega: roteiro documentado.

## Jornada da tarefa principal
Blueprint de serviço, Percurso cognitivo, Divulgação progressiva e tree testing como praticas de UX da jornada. Estados vazio, erro, carregando e sucesso, foco visivel e movimento reduzido.


## Arsenal aplicado (referencia, decisao, evidencia)

- Referencia estudada: nanopb/nanopb (A103). Decisao sustentada: firmware enxuto com leitura limitada. Evidencia no produto: firmware ESP32 do modelo com sensor e alerta local.
- Referencia estudada: ActivityWatch/activitywatch (A103). Decisao sustentada: registro local de persistencia. Evidencia no produto: noite.js com classificacao de noite e persistencia de noites quentes.
