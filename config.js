/* Configuração do site. Os instaladores e as notas das versões vêm das releases do repositório
   privado carecaware/releases, pela função download-instalador do Supabase (ver README). */
window.DIGITALJEW_CONFIG = {
  productName: "BarFácil",
  windowsAssetPattern: /\.(exe|msi)$/i,
  androidAssetPattern: /\.apk$/i,

  /* Cadastro de clientes (cadastro.html) — projeto Supabase do BarFácil.
     A chave "publishable" é pública por natureza: pode ficar no site. */
  supabaseUrl: "https://sydjqruprgixevqcrhdv.supabase.co",
  supabaseKey: "sb_publishable_-Ht37rNyJ83bWWpuZSe37g_HnENbcI9",
  /* Precisa bater com a validade configurada no Supabase (Authentication → Providers → Email e Phone). */
  codeTtlMinutes: 10,
  /* Quantidade de dígitos do código (igual ao Supabase: Authentication -> Providers -> Email). */
  codeLength: 6,
  /* Intervalo mínimo entre pedidos de código (o padrão do Supabase é 60 s). */
  resendCooldownSeconds: 60,

  /* Valor mensal mostrado na Área do Cliente (deixe null para não mostrar). Ex.: basica: 29.90 */
  precos: { basica: 15.90, premium: 34.90, aparelho_extra: 12.90, aparelho_extra_basica: 7.90, basica_anual: 159.00, premium_anual: 349.00, aparelho_extra_anual: 129.00, aparelho_extra_basica_anual: 79.00 },
  // versões dos documentos legais (data da última atualização); o cadastro grava qual versão a pessoa aceitou
  legal: { termos: '2026-12-25', privacidade: '2026-12-21' },

  /* Endereço do app na Play Store. Vazio = os botões aparecem com o selo "em breve" e não abrem nada.
     Quando o app estiver público, cole aqui o link (https://play.google.com/store/apps/details?id=...). */
  playStore: "",

  /* WhatsApp de atendimento (só números, com DDI e DDD), usado enquanto o Pix não está integrado. */
  whatsapp: "5511930607881"
};
