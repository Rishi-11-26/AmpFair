export type VehiclePriority = 'high' | 'normal' | 'low';
export type StrategyId = 'fifo' | 'ampfair';

export interface VehicleInput {
  id: string;
  name: string;
  arrivalTime: string; // HH:MM (00:00 - 23:45)
  departureTime: string; // HH:MM (00:15 - 24:00)
  batteryCapacityKwh: number;
  initialSocPct: number; // 0..100
  targetSocPct: number; // 0..100
  maxChargePowerKw: number;
  priority: VehiclePriority;
}

export interface NormalizedVehicle extends VehicleInput {
  arrivalSlot: number; // inclusive [0..95]
  departureSlot: number; // exclusive [1..96]
  energyRequiredKwh: number;
}

export interface SiteConfig {
  chargerCount: number;
  chargerMaxPowerKw: number;
  gridLimitKw: number;
  baseLoadKw: number[]; // length 96
  tariffPerKwh: number[]; // length 96 ($/kWh)
}

export interface ScenarioInput {
  id: string;
  name: string;
  description: string;
  site: SiteConfig;
  vehicles: VehicleInput[];
}

export interface ValidationIssue {
  field: string;
  vehicleId?: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface SlotAllocation {
  slot: number;
  vehicleId: string;
  chargerIndex: number;
  powerKw: number;
  energyKwh: number;
  tariffPerKwh: number;
  cost: number;
}

export interface ChargingSession {
  vehicleId: string;
  chargerIndex: number;
  startSlot: number;
  endSlot: number; // exclusive
  energyKwh: number;
  avgPowerKw: number;
  peakPowerKw: number;
  cost: number;
}

export interface VehicleExplanation {
  vehicleId: string;
  summary: string;
  startReason: string;
  deadlineStatus: string;
  bottleneckReason: string | null;
  primaryBottleneck: 'none' | 'window' | 'charger' | 'grid' | 'power' | 'zero-demand';
}

export interface VehicleScheduleSummary {
  vehicleId: string;
  name: string;
  priority: VehiclePriority;
  arrivalSlot: number;
  departureSlot: number;
  batteryCapacityKwh: number;
  initialSocPct: number;
  targetSocPct: number;
  finalSocPct: number;
  energyRequiredKwh: number;
  energyDeliveredKwh: number;
  unmetEnergyKwh: number;
  satisfactionRatio: number; // 0..1
  deadlineMet: boolean;
  individuallyFeasible: boolean;
  firstChargeSlot: number | null;
  lastChargeSlot: number | null;
  waitingSlots: number;
  waitingMinutes: number;
  totalCost: number;
  sessions: ChargingSession[];
  explanation: VehicleExplanation;
}

export interface SlotGridState {
  slot: number;
  timeLabel: string;
  baseLoadKw: number;
  chargingLoadKw: number;
  totalLoadKw: number;
  gridLimitKw: number;
  availableGridKw: number;
  activeChargers: number;
  chargerCount: number;
  tariffPerKwh: number;
  isGridConstrained: boolean;
  isChargerConstrained: boolean;
}

export interface ScheduleMetrics {
  totalEnergyRequiredKwh: number;
  totalEnergyDeliveredKwh: number;
  totalUnmetEnergyKwh: number;
  vehiclesCount: number;
  vehiclesWithDemandCount: number;
  individuallyFeasibleCount: number;
  infeasibleVehiclesCount: number;
  achievableDeadlinesUpperBound: number;
  vehiclesFullyCharged: number;
  deadlineSatisfactionPct: number;
  feasibleDeadlineSatisfactionPct: number;
  averageWaitingMinutes: number;
  peakGridDemandKw: number;
  peakChargingDemandKw: number;
  gridUtilizationPct: number;
  estimatedCost: number;
  chargerUtilizationPct: number;
  jainsFairnessIndex: number;
}

export interface StrategyResult {
  strategy: StrategyId;
  allocations: SlotAllocation[];
  slotStates: SlotGridState[];
  vehicleSummaries: VehicleScheduleSummary[];
  metrics: ScheduleMetrics;
  warnings: string[];
}

export interface ComparisonResult {
  scenario: ScenarioInput;
  validation: ValidationResult;
  fifo: StrategyResult;
  ampfair: StrategyResult;
  tradeOffs: string[];
}

export interface SensitivityPoint {
  parameterValue: number;
  label: string;
  fifoDeliveredKwh: number;
  ampfairDeliveredKwh: number;
  fifoDeadlinePct: number;
  ampfairDeadlinePct: number;
  fifoFairness: number;
  ampfairFairness: number;
  fifoCost: number;
  ampfairCost: number;
}
