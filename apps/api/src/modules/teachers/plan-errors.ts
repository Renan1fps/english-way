import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../common/errors';

export const planErrors = {
  featureRequired: () =>
    new ProblemException(
      HttpStatus.PAYMENT_REQUIRED,
      'PLAN_FEATURE_REQUIRED',
      'Seu plano não inclui este recurso. Assine o Profissional para usá-lo.',
    ),
  studentLimitReached: () =>
    new ProblemException(
      HttpStatus.PAYMENT_REQUIRED,
      'STUDENT_LIMIT_REACHED',
      'Seu plano chegou ao limite de alunos ativos. Mude de plano para adicionar mais.',
    ),
};
