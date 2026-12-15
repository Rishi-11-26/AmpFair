export const SLOTS_PER_DAY = 96;
export const SLOT_MINUTES = 15;
export const SLOT_HOURS = SLOT_MINUTES / 60; // 0.25 hours
export const EPSILON = 1e-6;

export const PRIORITY_WEIGHTS = {
  high: 1.5,
  normal: 1.0,
  low: 0.7,
} as const;

export const AMPFAIR_CONFIG = {
  /** Weight for deadline urgency (inverse laxity) */
  urgencyWeight: 40,
  /** Weight for fairness deficit (1 - satisfactionRatio) */
  fairnessWeight: 32,
  /** Weight for anti-starvation waiting time */
  starvationWeight: 18,
  /** Weight for vehicle priority tier */
  priorityWeight: 14,
  /** Weight for tariff savings when vehicle has ample laxity */
  tariffWeight: 10,
  /** Minimum laxity slots required before tariff deferral is allowed */
  tariffDeferralMinLaxitySlots: 4,
  /** Tariff ratio above remaining window minimum that triggers soft deferral */
  tariffDeferralRatioThreshold: 1.25,
  /** Slots waited without charging before starvation boost ramps up */
  starvationRampSlots: 4,
} as const;

export const LIMITS = {
  minChargers: 1,
  maxChargers: 100,
  minPowerKw: 1.4,
  maxPowerKw: 350,
  minGridKw: 1,
  maxGridKw: 5000,
  minBatteryKwh: 5,
  maxBatteryKwh: 300,
  maxVehicles: 250,
} as const;
