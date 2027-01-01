#include <unity.h>

#include "noite.h"

using noite::Banda;
using noite::Quarto;
using noite::Estado;
using noite::Leitura;

static Leitura leitura(uint8_t indice, uint16_t horas, uint8_t abafada,
                       bool ok = true) {
  return Leitura{indice, horas, abafada, ok};
}

void test_limiares_carro() {
  const auto l = noite::limiaresDe(Quarto::QuartoIdoso);
  TEST_ASSERT_EQUAL_UINT8(45, l.quente);
  TEST_ASSERT_EQUAL_UINT8(60, l.semRespiro);
  TEST_ASSERT_EQUAL_UINT8(78, l.forte);
  TEST_ASSERT_EQUAL_UINT8(3, l.horasMinimas);
  const auto placa = noite::limiaresDe(Quarto::QuartoCrianca);
  TEST_ASSERT_TRUE(placa.forte < l.forte);
}

void test_respira_e_abafada_sem_calor() {
  TEST_ASSERT_EQUAL(Estado::Respira,
                    noite::classificar(Quarto::QuartoIdoso, leitura(6, 0, 4)));
  // Abafada forte molha o sensor sem bater forte: nunca semRespiro.
  TEST_ASSERT_EQUAL(Estado::Abafada,
                    noite::classificar(Quarto::QuartoIdoso, leitura(28, 1, 92)));
  TEST_ASSERT_EQUAL(Estado::Abafada,
                    noite::classificar(Quarto::QuartoIdoso, leitura(10, 0, 40)));
}

void test_quente_e_isolado() {
  TEST_ASSERT_EQUAL(Estado::Quente,
                    noite::classificar(Quarto::QuartoIdoso, leitura(45, 2, 60)));
  TEST_ASSERT_EQUAL(Estado::Quente,
                    noite::classificar(Quarto::QuartoIdoso, leitura(59, 5, 60)));
  // Calor forte isolado pode ser galho ou fruta: quente.
  TEST_ASSERT_EQUAL(Estado::Quente,
                    noite::classificar(Quarto::QuartoIdoso, leitura(90, 1, 80)));
  TEST_ASSERT_EQUAL(Estado::Quente,
                    noite::classificar(Quarto::QuartoIdoso, leitura(90, 2, 80)));
}

void test_semRespiro_e_forte() {
  TEST_ASSERT_EQUAL(Estado::SemRespiro,
                    noite::classificar(Quarto::QuartoIdoso, leitura(60, 3, 78)));
  TEST_ASSERT_EQUAL(Estado::SemRespiro,
                    noite::classificar(Quarto::QuartoIdoso, leitura(66, 9, 78)));
  TEST_ASSERT_EQUAL(Estado::Critica,
                    noite::classificar(Quarto::QuartoIdoso, leitura(78, 9, 85)));
  TEST_ASSERT_EQUAL(Estado::Critica,
                    noite::classificar(Quarto::QuartoIdoso, leitura(100, 26, 85)));
}

void test_mesma_noite_quente_quartos_diferentes() {
  TEST_ASSERT_EQUAL(Estado::Critica,
                    noite::classificar(Quarto::QuartoCobertura, leitura(70, 6, 80)));
  TEST_ASSERT_EQUAL(Estado::SemRespiro,
                    noite::classificar(Quarto::QuartoIdoso, leitura(70, 6, 80)));
}

void test_sem_leitura_nunca_respira() {
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    noite::classificar(Quarto::QuartoIdoso, leitura(0, 0, 0, false)));
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    noite::classificar(Quarto::QuartoIdoso, leitura(90, 9, 90, false)));
}

void test_limiar_proprio() {
  const auto l = noite::limiaresComForteProprio(Quarto::QuartoIdoso, 90);
  TEST_ASSERT_EQUAL_UINT8(54, l.quente);
  TEST_ASSERT_EQUAL_UINT8(72, l.semRespiro);
  TEST_ASSERT_EQUAL_UINT8(90, l.forte);
  TEST_ASSERT_EQUAL_UINT8(78, noite::limiaresComForteProprio(Quarto::QuartoIdoso, 10).forte);
}

void test_histerese() {
  const auto l = noite::limiaresDe(Quarto::QuartoIdoso);
  TEST_ASSERT_EQUAL(Estado::SemRespiro,
                    noite::estadoComHisterese(Estado::SemRespiro, l, leitura(56, 4, 70)));
  TEST_ASSERT_EQUAL(Estado::Quente,
                    noite::estadoComHisterese(Estado::SemRespiro, l, leitura(50, 4, 70)));
  TEST_ASSERT_EQUAL(Estado::Critica,
                    noite::estadoComHisterese(Estado::Critica, l, leitura(74, 9, 85)));
  TEST_ASSERT_EQUAL(Estado::Critica,
                    noite::estadoComHisterese(Estado::Respira, l, leitura(90, 9, 85)));
  TEST_ASSERT_EQUAL(Estado::SemLeitura,
                    noite::estadoComHisterese(Estado::SemRespiro, l, leitura(0, 0, 0, false)));
}

void test_indice_de_calor() {
  TEST_ASSERT_EQUAL_INT(0, noite::indiceDeCalor(200, 200, 3600));
  TEST_ASSERT_EQUAL_INT(100, noite::indiceDeCalor(3600, 200, 3600));
  TEST_ASSERT_EQUAL_INT(50, noite::indiceDeCalor(1900, 200, 3600));
  TEST_ASSERT_EQUAL_INT(0, noite::indiceDeCalor(100, 200, 3600));
  TEST_ASSERT_EQUAL_INT(-1, noite::indiceDeCalor(1000, 3500, 3600));
  TEST_ASSERT_EQUAL_INT(-1, noite::indiceDeCalor(1000, 200, 5000));
}

void test_bandas_supervisao_e_umidade() {
  TEST_ASSERT_EQUAL(Banda::Falha, noite::bandaSupervisao(300));
  TEST_ASSERT_EQUAL(Banda::Umido, noite::bandaSupervisao(301));
  TEST_ASSERT_EQUAL(Banda::Umido, noite::bandaSupervisao(1500));
  TEST_ASSERT_EQUAL(Banda::Respira, noite::bandaSupervisao(1501));
  TEST_ASSERT_EQUAL(Banda::Respira, noite::bandaSupervisao(3300));
  TEST_ASSERT_EQUAL(Banda::Falha, noite::bandaSupervisao(3301));
  TEST_ASSERT_EQUAL_INT(0, noite::umidadeDoArPct(3300));
  TEST_ASSERT_EQUAL_INT(50, noite::umidadeDoArPct(1800));
  TEST_ASSERT_EQUAL_INT(-1, noite::umidadeDoArPct(100));
}

void test_nomes_e_severidade() {
  TEST_ASSERT_EQUAL_STRING("respira", noite::nomeEstado(Estado::Respira));
  TEST_ASSERT_EQUAL_STRING("critica", noite::nomeEstado(Estado::Critica));
  TEST_ASSERT_EQUAL_STRING("sem-leitura", noite::nomeEstado(Estado::SemLeitura));
  TEST_ASSERT_EQUAL_UINT8(0, noite::severidade(Estado::Respira));
  TEST_ASSERT_EQUAL_UINT8(3, noite::severidade(Estado::Critica));
  TEST_ASSERT_EQUAL_UINT8(2, noite::severidade(Estado::SemLeitura));
}

void test_relogio_com_volta() {
  TEST_ASSERT_EQUAL_UINT32(20, noite::decorridoMs(0xFFFFFFF6u, 10u));
  TEST_ASSERT_EQUAL_UINT32(500, noite::decorridoMs(1000, 1500));
}

void test_token() {
  TEST_ASSERT_TRUE(noite::tokenConfere("token-longo-de-teste-123",
                                       "token-longo-de-teste-123"));
  TEST_ASSERT_FALSE(noite::tokenConfere("token-longo-de-teste-123",
                                        "token-longo-de-teste-124"));
  TEST_ASSERT_FALSE(noite::tokenConfere("curto", "curto"));
  TEST_ASSERT_FALSE(noite::tokenConfere(nullptr, "token-longo-de-teste-123"));
}

void test_entrada_token_malformada() {
  // ESP-09 (ETSI EN 303 645, 5.13): tamanho, estrutura e conteudo.
  TEST_ASSERT_TRUE(noite::entradaTokenValida("token-longo-de-teste-123"));
  TEST_ASSERT_FALSE(noite::entradaTokenValida(nullptr));
  TEST_ASSERT_FALSE(noite::entradaTokenValida(""));
  TEST_ASSERT_FALSE(noite::entradaTokenValida("curto-demais-15"));
  TEST_ASSERT_FALSE(noite::entradaTokenValida("token com espaco aqui"));
  TEST_ASSERT_FALSE(noite::entradaTokenValida("token-com-quebra\nlinha"));
  char gigante[300];
  for (int i = 0; i < 299; i++) gigante[i] = 'a';
  gigante[299] = '\0';
  TEST_ASSERT_FALSE(noite::entradaTokenValida(gigante));
  TEST_ASSERT_FALSE(noite::tokenConfere("token-longo-de-teste-123", gigante));
}

void test_url_local() {
  TEST_ASSERT_TRUE(noite::urlLocalSegura("http://192.168.1.50:8080/noite"));
  TEST_ASSERT_TRUE(noite::urlLocalSegura("http://10.0.0.8/hook"));
  TEST_ASSERT_FALSE(noite::urlLocalSegura("http://8.8.8.8/hook"));
  TEST_ASSERT_FALSE(noite::urlLocalSegura("https://192.168.1.50/hook"));
  TEST_ASSERT_FALSE(noite::urlLocalSegura("http://evil.example.com/hook"));
  TEST_ASSERT_FALSE(noite::urlLocalSegura(nullptr));
  TEST_ASSERT_FALSE(noite::ipv4Privado(172, 32, 0, 1));
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_limiares_carro);
  RUN_TEST(test_respira_e_abafada_sem_calor);
  RUN_TEST(test_quente_e_isolado);
  RUN_TEST(test_semRespiro_e_forte);
  RUN_TEST(test_mesma_noite_quente_quartos_diferentes);
  RUN_TEST(test_sem_leitura_nunca_respira);
  RUN_TEST(test_limiar_proprio);
  RUN_TEST(test_histerese);
  RUN_TEST(test_indice_de_calor);
  RUN_TEST(test_bandas_supervisao_e_umidade);
  RUN_TEST(test_nomes_e_severidade);
  RUN_TEST(test_relogio_com_volta);
  RUN_TEST(test_token);
  RUN_TEST(test_entrada_token_malformada);
  RUN_TEST(test_url_local);
  return UNITY_END();
}
