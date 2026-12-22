import { SetMetadata } from '@nestjs/common';
import type { PlanFeature } from './domain/plans';

export const REQUIRED_FEATURE = Symbol('required-feature');

/** Refuses the endpoint, through TeacherGuard, to a teacher whose plan lacks the feature. */
export const RequiresFeature = (feature: PlanFeature) => SetMetadata(REQUIRED_FEATURE, feature);
