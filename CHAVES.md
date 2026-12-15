# Chaves e tokens do site DigitalJew / BarFácil

Este arquivo **não guarda nenhum valor secreto**: só diz o que cada chave faz, onde ela nasce,
onde está colada e o que quebra sem ela. Os valores ficam no gerenciador de senhas
(pasta "DigitalJew – chaves"), cada um com a data de criação e de vencimento.

Todo token vive em dois lugares:
1. **Onde nasce:** o painel do serviço que o gerou.
2. **Onde é usado:** onde foi colado para o sistema funcionar.

Ao renovar: gere o novo no lugar 1, **cole no lugar 2**, e atualize a data no gerenciador e o lembrete na agenda
(14 dias e 3 dias antes do vencimento).

## Segredos das funções (Supabase › Edge Functions › Secrets)

| Nome | Nasce em | Usado por | O que quebra sem ele | Vence? |
|---|---|---|---|---|
| `GITHUB_TOKEN` | GitHub › Settings › Developer settings › Personal access tokens (só leitura do repositório dos instaladores) | função `download-instalador` | Botão de baixar o app na Área do Cliente | **Sim** — na data escolhida ao criar |
| `RELEASES_REPO` | (não é segredo: nome do repositório dos instaladores, ex.: `dono/repositorio`) | função `download-instalador` | Botão de baixar o app | Não |
| `ASAAS_API_KEY` | Painel da Asaas › Integrações › Chave de API (uma para sandbox, outra para produção) | funções `pagamentos` e `asaas-webhook` | Gerar cobrança por Pix e cartão | Não, mas é invalidada se gerar outra |
| `ASAAS_WEBHOOK_TOKEN` | Inventado por você; colado nos **dois lados**: Asaas › Integrações › Webhooks e aqui | função `asaas-webhook` | Licença não é liberada sozinha após o pagamento | Não |
| `BREVO_API_KEY` | Brevo › SMTP & API › Chaves de API | função `boas-vindas` | E-mail de boas-vindas | Não, mas é invalidada se apagada |
| `EMAIL_REMETENTE` | (não é segredo: e-mail remetente validado no Brevo) | função `boas-vindas` | E-mail de boas-vindas | Não |
| `SITE_URL` | (não é segredo: endereço público do site) | funções `pagamentos` e `boas-vindas` | Links de volta para o site em cobranças e e-mails | Não |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Preenchidos automaticamente pelo Supabase | várias funções | — (não mexer) | Não |

## Segredos do GitHub Actions (repositório `barfacil-source-code` › Settings › Secrets and variables › Actions)

| Nome | Nasce em | Usado por | O que quebra sem ele | Vence? |
|---|---|---|---|---|
| `RELEASES_TOKEN` | GitHub › Settings › Developer settings › Personal access tokens (fine-grained, só `carecaware/releases`, **Contents: Read and write**) | publicação automática de versões (`release.yml`) | Versões novas não chegam ao `carecaware/releases` (e ao site) | **Sim** — na data escolhida ao criar |
| `APK_KEY_PEM`, `APK_CERT_PEM` | A keystore de assinatura do Android | gerar o APK assinado (`interno.yml`) | APK não é gerado/assinado | Não |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase › Project Settings › API | builds do app | App gerado sem conexão com a nuvem | Não |

> Há **dois tokens do GitHub** para o mesmo repositório `carecaware/releases`: o de **leitura** (`GITHUB_TOKEN`, colado no Supabase, para o site entregar os downloads) e o de **escrita** (`RELEASES_TOKEN`, colado no GitHub Actions, para publicar versões). Na lista de tokens do GitHub, a permissão de cada um mostra qual é qual.

## Outros lugares

| Chave | Nasce em | Colada em | O que quebra sem ela | Vence? |
|---|---|---|---|---|
| SMTP do Brevo (usuário e senha SMTP) | Brevo › SMTP & API › SMTP | Supabase › Authentication › SMTP Settings | E-mails de código de acesso e de troca de senha | Não, mas é invalidada se apagada |
| Credencial do Google (Client ID e Client secret) | Google Cloud › APIs e serviços › Credenciais | Supabase › Authentication › Providers › Google | Botão "Entrar com Google" | O secret pode ter validade — conferir no Google Cloud |
| Chave pública do Supabase (`sb_publishable_…`) e URL do projeto | Supabase › Project Settings › API | arquivo `config.js` do site | Login, cadastro e Área do Cliente | Não (pública por natureza) |
| Access token do Supabase (`sbp_…`) | Supabase › Account › Access tokens | Só para aplicar mudanças no banco por ferramenta | — | Uso pontual: **criar, usar e apagar** |
| Conexão do GitHub com o Claude | claude.ai/connect-github | — | Claude ler e subir código nos repositórios | Não costuma vencer; cai se mudar senha ou permissões |

## Fora do site, mas igualmente importantes

| Item | Para que serve | Cuidado |
|---|---|---|
| Keystore de assinatura do Android (+ senha) | Publicar o APK e as atualizações | Não vence, mas **se perder, não dá mais para atualizar o app**. Guardar 2 cópias em lugares diferentes |
| Certificado de assinatura do Windows (se comprado) | Evitar o aviso de "editor desconhecido" no instalador | Vence em 1 a 3 anos — pôr lembrete |

## Regras
- Maior validade que o serviço permitir, com o **mínimo de permissões**.
- Um token por finalidade; nunca o mesmo token em dois sistemas.
- Trocou um token? Atualize na hora o gerenciador de senhas, a agenda e, se mudou o lugar onde está colado, este arquivo.
