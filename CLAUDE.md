# Instruções para o Claude (rascunho do site DigitalJew / BarFácil)

## Termos de uso e Política de privacidade
Sempre que `termos.html` ou `politica-privacidade.html` mudar de conteúdo, faça tudo isto na mesma tarefa,
sem esperar o Carlos pedir (ele não vai lembrar):
1. Atualize a linha "Última atualização: D de mês de AAAA" do documento alterado para a data de hoje.
   É essa data que faz o app e o cadastro pedirem o aceite de novo.
2. No repositório do app (`barfacil-source-code`, ao lado deste), rode
   `python3 app/make-editions.py <pasta-de-saída>`. Ele copia os textos para dentro do app e acerta
   as versões no app e no `config.js` daqui (`legal: { termos, privacidade }`).
3. Faça commit e push dos dois repositórios (aqui: `config.js` e o documento; no app: `app/index.html`).
Correção só de digitação, que não muda o sentido, pode manter a data (o texto do app é atualizado do mesmo jeito).
