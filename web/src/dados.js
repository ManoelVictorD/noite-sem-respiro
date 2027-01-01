// Dados datados com fonte. Sem fingir tempo real: cada fato carrega
// fonte, data e validade. scripts/frescor-dados.py reprova o CI
// quando a validade vence, para o texto ser atualizado ou retirado.
export const CONTEXTO_INMET = Object.freeze({
  titulo: "Alerta vermelho de calor em 2.387 municipios",
  fonte: "Instituto Nacional de Meteorologia (Inmet), alerta vermelho de onda de calor",
  dataPublicacao: "2026-12-30",
  validoAte: "2027-01-31",
  url: "https://portal.inmet.gov.br/",
  fatos: Object.freeze([
    "Em 30/12/2026 o Inmet manteve alerta vermelho de grande perigo para 2.387 municipios em 15 estados e no DF.",
    "O criterio do alerta: temperatura pelo menos 5 graus acima da media por mais de cinco dias, com onda desde 23/12/2026.",
    "A Climatempo indicou persistencia do calor ate pelo menos 07/01/2027 em areas do interior de varios estados e no DF.",
    "O alerta cobre milhares de municipios de uma vez: ele nao diz se o quarto do idoso esfriou de madrugada. E essa noite interna que este projeto acompanha.",
  ]),
});

export const LEITURA_DO_ALERTA = Object.freeze({
  fonte: "Inmet, alerta vermelho de 30/12/2026, e Climatempo, persistencia ate 07/01/2027",
  dataConferencia: "2026-12-31",
  validoAte: "2027-06-30",
  url: "https://portal.inmet.gov.br/",
  texto:
    "No alerta vermelho, a orientacao e redobrar cuidado com hidratacao, ventilacao e pessoas vulneraveis ao calor. Este projeto nao e dispositivo medico nem substitui cuidado humano ou atendimento de saude: ele acompanha temperatura e umidade do quarto, percebe a noite que nao esfria e avisa para ventilar, oferecer agua e conferir quem dorme ali.",
});

export const CENARIOS = Object.freeze([
  { id: "respira", nome: "Noite que respira", tipo: "quarto-idoso", indice: 6, horasAcima: 0, umidadePct: 4, leituraOk: true },
  { id: "abafada-forte", nome: "Abafado sem persistencia", tipo: "quarto-idoso", indice: 28, horasAcima: 1, umidadePct: 92, leituraOk: true },
  { id: "quente", nome: "Quente persistente", tipo: "quarto-idoso", indice: 52, horasAcima: 4, umidadePct: 64, leituraOk: true },
  { id: "sem-respiro", nome: "Noite sem respiro", tipo: "quarto-idoso", indice: 66, horasAcima: 9, umidadePct: 78, leituraOk: true },
  { id: "critica", nome: "Noite critica", tipo: "quarto-idoso", indice: 88, horasAcima: 26, umidadePct: 85, leituraOk: true },
  { id: "sem-leitura", nome: "Sensor sem leitura", tipo: "quarto-idoso", indice: 30, horasAcima: 0, umidadePct: 40, leituraOk: false },
]);
