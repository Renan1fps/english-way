import { ApiError } from '@/lib/api/errors';

const GENERIC_MESSAGE = 'Não foi possível concluir. Tente de novo em instantes.';

// Problem codes of the API, and the codes Google sign-in sends to /entrar?erro=.
const MESSAGES: Record<string, string> = {
  INVALID_PASSWORD: 'Senha incorreta.',
  PASSWORD_NOT_SET:
    'Sua conta entra com o Google. Crie uma senha em "Esqueci minha senha" e tente de novo.',
  TEACHER_ACCOUNT: 'Esta conta é de professor. Exclua-a pelas configurações do professor.',
  INVALID_CREDENTIALS: 'E-mail ou senha incorretos.',
  EMAIL_TAKEN: 'Este e-mail já tem uma conta. Entre ou redefina a senha.',
  RATE_LIMITED: 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.',
  TOKEN_INVALID: 'Este link é inválido ou já expirou. Peça um novo.',
  UNAUTHENTICATED: 'Sua sessão terminou. Entre novamente.',
  VALIDATION_FAILED: 'Confira os campos e tente de novo.',
  NOT_FOUND: 'Não encontramos o que você procura.',
  GOOGLE_UNAVAILABLE: 'A entrada com Google está indisponível. Use e-mail e senha.',
  GOOGLE_CANCELLED: 'A entrada com Google foi cancelada.',
  GOOGLE_STATE_INVALID: 'A entrada com Google demorou demais. Tente de novo.',
  GOOGLE_EMAIL_UNVERIFIED: 'Confirme o e-mail da sua conta Google antes de entrar.',
  GOOGLE_ACCOUNT_CONFLICT: 'Este e-mail já está ligado a outra conta Google.',
  GOOGLE_FAILED: 'Não foi possível entrar com o Google. Tente de novo.',
  INVITE_INVALID: 'Este convite é inválido ou já expirou. Peça um novo ao seu professor.',
  INVITE_EMAIL_REQUIRED: 'Este convite não tem e-mail. Entre com o Google.',
  ACCOUNT_EXISTS_LOGIN_REQUIRED: 'Você já tem uma conta. Entre para aceitar o convite.',
  ALREADY_ENROLLED: 'Esta conta já é de outro aluno deste professor.',
  STUDENT_ALREADY_LINKED: 'Este aluno já tem acesso à área do aluno.',
  STUDENT_EMAIL_TAKEN: 'Já existe um aluno com este e-mail.',
  SLOT_UNAVAILABLE: 'Alguém marcou este horário primeiro. Escolha outro.',
  SLOT_OUTSIDE_AVAILABILITY: 'Seu professor não atende mais neste horário. Escolha outro.',
  SLOT_IN_PAST: 'Este horário já passou. Escolha outro.',
  SLOT_TOO_SOON: 'Este horário está muito em cima da hora. Escolha um mais distante.',
  POLICY_MAKEUP_NONE: 'Você não tem reposição em aberto para marcar.',
  POLICY_MAKEUP_EXPIRED: 'Sua reposição vence antes deste horário. Escolha uma data mais próxima.',
  LESSON_NOT_CANCELABLE: 'Esta aula já não pode ser cancelada.',
  POLICY_INVALID: 'Há um valor inválido na política. Confira e salve de novo.',
  CSV_FILE_REQUIRED: 'Escolha um arquivo CSV.',
  CSV_INVALID_TYPE: 'O arquivo precisa ser um CSV.',
  CSV_INVALID: 'Não conseguimos ler o arquivo. Salve a planilha como CSV e envie de novo.',
  CSV_MISSING_NAME_COLUMN: 'Falta a coluna "nome" na primeira linha da planilha.',
  CSV_TOO_MANY_ROWS: 'Importe no máximo 500 alunos por vez.',
  PAYLOAD_TOO_LARGE: 'O arquivo passa de 1 MB. Divida a planilha em partes.',
  LESSON_NOT_SCHEDULED: 'Esta aula já foi concluída ou cancelada. Atualize a página.',
  LESSON_NOT_LOGGABLE: 'Só dá para registrar a aula a partir de 2 horas antes do início.',
  MONTHLY_CONTRACT_EXISTS: 'Este aluno já tem um contrato mensal ativo.',
  CONTRACT_NOT_ACTIVE: 'Este contrato não está mais ativo.',
  CONTRACT_NOT_PACK: 'Só contratos de pacote vendem créditos.',
  PACK_ALREADY_CHARGED: 'Já existe uma cobrança de pacote para este contrato nesta data.',
  PAUSE_OVERLAP: 'O contrato já está pausado em parte desse período.',
  PAUSE_ALREADY_STARTED: 'Só dá para remover uma pausa que ainda não começou.',
  SUBSCRIPTION_REQUIRED:
    'Sua assinatura está cancelada: dá para consultar, mas não alterar. Assine para continuar.',
  PLAN_NOT_FOUND: 'Este plano não está mais disponível. Atualize a página.',
  PLAN_FEATURE_REQUIRED: 'Seu plano não inclui este recurso. Mude de plano em Assinatura.',
  STUDENT_LIMIT_REACHED:
    'Seu plano chegou ao limite de alunos ativos. Mude de plano em Assinatura para adicionar mais.',
  SUBSCRIPTION_ACTIVE: 'Você já assina este plano. Atualize a página.',
  NO_ACTIVE_SUBSCRIPTION: 'Não há assinatura ativa para cancelar. Atualize a página.',
  PAYMENT_PROVIDER_UNAVAILABLE:
    'O pagamento não respondeu. Nada foi cobrado; tente de novo em instantes.',
  CHARGE_ALREADY_PAID: 'Esta cobrança já foi paga. Atualize a página.',
  CHARGE_CANCELED: 'Esta cobrança foi cancelada. Atualize a página.',
  FILE_TYPE_NOT_ALLOWED: 'Este tipo de arquivo não é aceito.',
  STORAGE_NOT_CONFIGURED: 'O envio de arquivos está indisponível no momento.',
  UPLOAD_NOT_FOUND: 'O envio do arquivo não foi concluído. Envie de novo.',
  UPLOAD_ALREADY_USED: 'Este arquivo já foi salvo. Atualize a página.',
  LESSON_STUDENT_MISMATCH: 'Esta aula é de outro aluno. Escolha outra.',
  LESSON_LOG_NOT_FOUND: 'Registre a aula antes de enviar o resumo.',
  LESSON_NOT_MAKEUP: 'Esta aula não é uma reposição.',
  STUDENT_EMAIL_REQUIRED: 'Este aluno não tem e-mail. Cadastre um e-mail ou envie o link.',
  PLATFORM_PAYMENTS_DISABLED: 'Os pagamentos pela plataforma ainda não estão disponíveis.',
  PAYMENT_ACCOUNT_EXISTS: 'Você já tem uma conta de pagamentos. Atualize a página.',
  GATEWAY_UNAVAILABLE: 'O processador de pagamentos não respondeu. Tente de novo mais tarde.',
};

// Codes whose wording differs when the teacher, not the student, reads them.
const TEACHER_MESSAGES: Record<string, string> = {
  SLOT_UNAVAILABLE: 'Esse horário já está ocupado. Escolha outro.',
  LESSON_NOT_CANCELABLE: 'Só dá para cancelar uma aula agendada.',
};

export function messageForCode(code: string): string {
  return MESSAGES[code] ?? GENERIC_MESSAGE;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? messageForCode(error.code) : GENERIC_MESSAGE;
}

export function teacherErrorMessage(error: unknown): string {
  const override = error instanceof ApiError ? TEACHER_MESSAGES[error.code] : undefined;

  return override ?? errorMessage(error);
}
