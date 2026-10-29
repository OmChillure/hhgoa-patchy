export type PlanType = 'free' | 'pro'

export type PlanLimits = {
  lessonsPerDay: number | null
  providers: 'cli' | 'all'
}

export function limitsFor(plan: PlanType): PlanLimits {
  if (plan === 'pro') {
    return {
      lessonsPerDay: null, // unlimited
      providers: 'all'
    }
  }

  return {
    lessonsPerDay: 5,
    providers: 'cli'
  }
}
