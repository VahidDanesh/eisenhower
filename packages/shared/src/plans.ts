import { z } from 'zod';

export const PLAN_IDS = ['free', 'general', 'president'] as const;
export const planIdSchema = z.enum(PLAN_IDS);
export type PlanId = z.infer<typeof planIdSchema>;

const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  general: 1,
  president: 2,
};

export const FEATURE_MIN_PLAN = {
  darkMode: 'general',
  taskDetails: 'general',
  inbox: 'general',
  unlimitedHistory: 'general',
  quarterlyGoals: 'general',
  insights: 'general',
  board: 'president',
  goalsView: 'president',
  calendarView: 'president',
  statusesAndLabels: 'president',
  apiAndMcp: 'president',
} as const satisfies Record<string, PlanId>;

export type FeatureId = keyof typeof FEATURE_MIN_PLAN;

export function hasFeature(plan: PlanId, feature: FeatureId): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[FEATURE_MIN_PLAN[feature]];
}

export function requiredPlanFor(feature: FeatureId): PlanId {
  return FEATURE_MIN_PLAN[feature];
}

export const entitlementSchema = z
  .object({
    plan: planIdSchema,
    source: z.string().optional(),
    updatedAt: z.date().nullable().optional(),
  })
  .strict();
export type Entitlement = z.infer<typeof entitlementSchema>;
