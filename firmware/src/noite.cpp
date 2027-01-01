#include "noite.h"

#include <cstring>

namespace noite {

Limiares limiaresDe(Quarto quarto) {
  switch (quarto) {
    case Quarto::QuartoIdoso: return {45, 60, 78, 3};
    case Quarto::QuartoCrianca: return {40, 55, 72, 3};
    case Quarto::QuartoInterno: return {42, 58, 75, 3};
    case Quarto::QuartoCobertura: return {38, 52, 68, 3};
    case Quarto::Outro: return {45, 60, 78, 3};
  }
  return {45, 60, 78, 3};
}

Limiares limiaresComForteProprio(Quarto quarto, uint8_t forte) {
  if (forte < 30 || forte > 100) return limiaresDe(quarto);
  return {static_cast<uint8_t>(forte * 6 / 10),
          static_cast<uint8_t>(forte * 8 / 10),
          forte,
          limiaresDe(quarto).horasMinimas};
}

Estado classificarComLimiares(const Limiares& limiares, const Leitura& leitura) {
  if (!leitura.leituraOk) return Estado::SemLeitura;
  const bool repetido = leitura.horasAcima >= limiares.horasMinimas;
  if (leitura.indice >= limiares.forte && repetido) return Estado::Critica;
  if (leitura.indice >= limiares.semRespiro && repetido) return Estado::SemRespiro;
  if (leitura.indice >= limiares.quente && leitura.horasAcima >= 2) {
    return Estado::Quente;
  }
  if (leitura.indice >= limiares.semRespiro && !repetido) return Estado::Quente;
  if (leitura.umidadePct >= 25) return Estado::Abafada;
  return Estado::Respira;
}

Estado classificar(Quarto quarto, const Leitura& leitura) {
  return classificarComLimiares(limiaresDe(quarto), leitura);
}

const char* nomeEstado(Estado estado) {
  switch (estado) {
    case Estado::Respira: return "respira";
    case Estado::Abafada: return "abafada";
    case Estado::Quente: return "quente";
    case Estado::SemRespiro: return "semRespiro";
    case Estado::Critica: return "critica";
    case Estado::SemLeitura: return "sem-leitura";
  }
  return "sem-leitura";
}

uint8_t severidade(Estado estado) {
  switch (estado) {
    case Estado::Respira: return 0;
    case Estado::Abafada: return 1;
    case Estado::Quente: return 1;
    case Estado::SemRespiro: return 2;
    case Estado::Critica: return 3;
    case Estado::SemLeitura: return 2;
  }
  return 2;
}

Estado estadoComHisterese(Estado anterior, const Limiares& limiares,
                          const Leitura& leitura, uint8_t margem) {
  const Estado atual = classificarComLimiares(limiares, leitura);
  if (atual == Estado::SemLeitura || anterior == Estado::SemLeitura) return atual;
  if (static_cast<uint8_t>(atual) >= static_cast<uint8_t>(anterior)) return atual;
  if (anterior != Estado::Quente && anterior != Estado::SemRespiro &&
      anterior != Estado::Critica) {
    return atual;
  }
  uint8_t limiarDoAnterior = limiares.quente;
  if (anterior == Estado::Critica) limiarDoAnterior = limiares.forte;
  if (anterior == Estado::SemRespiro) limiarDoAnterior = limiares.semRespiro;
  const uint8_t margemOk = margem > 30 ? 30 : margem;
  if (static_cast<int>(leitura.indice) + margemOk >= limiarDoAnterior) {
    return anterior;
  }
  return atual;
}

int indiceDeCalor(int picoAdc, int baseAdc, int fundoAdc) {
  if (baseAdc < 0 || fundoAdc > 4095 || fundoAdc - baseAdc < 200) return -1;
  const int indice = (picoAdc - baseAdc) * 100 / (fundoAdc - baseAdc);
  if (indice < 0) return 0;
  if (indice > 100) return 100;
  return indice;
}

Banda bandaSupervisao(int leituraAdc) {
  const int l = leituraAdc < 0 ? 0 : (leituraAdc > 4095 ? 4095 : leituraAdc);
  if (l <= 300) return Banda::Falha;
  if (l <= 1500) return Banda::Umido;
  if (l <= 3300) return Banda::Respira;
  return Banda::Falha;
}

int umidadeDoArPct(int leituraAdc) {
  if (bandaSupervisao(leituraAdc) == Banda::Falha) return -1;
  const int pct = (3300 - leituraAdc) * 100 / 3000;
  if (pct < 0) return 0;
  if (pct > 100) return 100;
  return pct;
}

uint32_t decorridoMs(uint32_t inicioMs, uint32_t agoraMs) {
  // Aritmetica modular: correta mesmo com a volta dos 32 bits.
  return agoraMs - inicioMs;
}

bool entradaTokenValida(const char* recebido) {
  if (recebido == nullptr) return false;
  size_t tamanho = 0;
  for (const char* p = recebido; *p != '\0'; p++) {
    const unsigned char c = static_cast<unsigned char>(*p);
    if (c < 33 || c > 126) return false;
    tamanho++;
    if (tamanho > 128) return false;
  }
  return tamanho >= 16;
}

bool tokenConfere(const char* esperado, const char* recebido) {
  if (esperado == nullptr || !entradaTokenValida(recebido)) return false;
  const size_t tamEsperado = std::strlen(esperado);
  const size_t tamRecebido = std::strlen(recebido);
  if (tamEsperado == 0 || tamEsperado < 16) return false;
  uint8_t diferenca = (tamEsperado == tamRecebido) ? 0 : 1;
  const size_t maior = tamEsperado > tamRecebido ? tamEsperado : tamRecebido;
  for (size_t i = 0; i < maior; i++) {
    const char a = i < tamEsperado ? esperado[i] : '\0';
    const char b = i < tamRecebido ? recebido[i] : '\0';
    diferenca |= static_cast<uint8_t>(a ^ b);
  }
  return diferenca == 0;
}

bool ipv4Privado(uint8_t a, uint8_t b, uint8_t /*c*/, uint8_t /*d*/) {
  if (a == 10) return true;
  if (a == 172 && b >= 16 && b <= 31) return true;
  if (a == 192 && b == 168) return true;
  if (a == 127) return true;
  return false;
}

bool urlLocalSegura(const char* url) {
  if (url == nullptr) return false;
  const char* prefixo = "http://";
  if (std::strncmp(url, prefixo, 7) != 0) return false;
  const char* host = url + 7;
  unsigned octetos[4] = {0, 0, 0, 0};
  int parte = 0;
  int digitos = 0;
  for (const char* p = host;; p++) {
    if (*p >= '0' && *p <= '9') {
      octetos[parte] = octetos[parte] * 10 + static_cast<unsigned>(*p - '0');
      if (octetos[parte] > 255) return false;
      digitos++;
    } else if (*p == '.' && digitos > 0 && parte < 3) {
      parte++;
      digitos = 0;
    } else if ((*p == ':' || *p == '/' || *p == '\0') && parte == 3 && digitos > 0) {
      break;
    } else {
      return false;
    }
  }
  return ipv4Privado(static_cast<uint8_t>(octetos[0]), static_cast<uint8_t>(octetos[1]),
                     static_cast<uint8_t>(octetos[2]), static_cast<uint8_t>(octetos[3]));
}

}  // namespace noite
