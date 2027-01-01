// Nucleo da noite sem respiro: persistencia de calor noturno.
// Alerta vermelho do Inmet de 30/12/2026 e onda desde 23/12/2026;
// noite que nao refresca impede o corpo de recuperar.
export function classificarNoite(leituras) {
  // leituras: [{hora, temperatura, umidade}] da noite.
  if (!Array.isArray(leituras) || !leituras.length) throw new TypeError("leituras_invalidas");
  const minima = Math.min(...leituras.map((l) => l.temperatura));
  const horasAcimaDe28 = leituras.filter((l) => l.temperatura >= 28).length;
  const umidadeMedia = leituras.reduce((s, l) => s + l.umidade, 0) / leituras.length;
  const nivel = minima >= 28 ? "critica" : minima >= 26 ? "quente" : minima >= 24 ? "abafada" : "respira";
  return {
    minima, horasAcimaDe28, umidadeMedia: Math.round(umidadeMedia), nivel,
    alerta: nivel === "critica" || nivel === "quente",
    acao: nivel === "respira"
      ? "Noite de recuperacao: mantenha ventilacao e agua perto."
      : "Noite sem respiro: ventile, molhe o lencol, agua na cabeceira e confira idosos e criancas.",
  };
}
export function persistencia(noites) {
  const quentes = noites.filter((n) => n.alerta).length;
  return { noites: noites.length, quentes, sequencia: quentes >= 3 };
}
