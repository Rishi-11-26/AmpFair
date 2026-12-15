import { expandHourlyToSlots } from './time';
import type { ScenarioInput } from './types';

// Typical residential TOU tariff ($/kWh): off-peak night, mid-peak day, high-peak 17:00-21:00
const RESIDENTIAL_TOU_24H = [
  0.12, 0.12, 0.12, 0.12, 0.12, 0.14,
  0.18, 0.22, 0.22, 0.20, 0.20, 0.20,
  0.22, 0.22, 0.24, 0.26, 0.32, 0.42,
  0.45, 0.45, 0.38, 0.28, 0.18, 0.14,
];

// Commercial / University TOU tariff ($/kWh): solar midday dip, afternoon peak
const COMMERCIAL_TOU_24H = [
  0.11, 0.11, 0.11, 0.11, 0.11, 0.13,
  0.17, 0.21, 0.24, 0.20, 0.16, 0.14,
  0.14, 0.15, 0.19, 0.27, 0.36, 0.40,
  0.38, 0.30, 0.22, 0.16, 0.13, 0.11,
];

const APARTMENT_BASE_LOAD_24H = [
  28, 25, 24, 23, 24, 28,
  36, 44, 42, 35, 32, 30,
  31, 32, 34, 38, 46, 56,
  62, 60, 54, 46, 38, 32,
];

const UNIVERSITY_BASE_LOAD_24H = [
  35, 34, 33, 33, 35, 42,
  58, 78, 95, 108, 112, 115,
  110, 114, 116, 110, 96, 80,
  66, 56, 48, 42, 38, 36,
];

const OFFICE_BASE_LOAD_24H = [
  22, 22, 21, 21, 23, 28,
  45, 70, 88, 92, 95, 90,
  86, 92, 94, 88, 72, 50,
  36, 28, 25, 23, 22, 22,
];

export const PRESET_SCENARIOS: ScenarioInput[] = [
  {
    id: 'apartment-complex',
    name: 'Apartment Complex',
    description:
      'Multi-unit residential garage with 4 shared 11 kW chargers, evening building peak load, and mixed resident departure deadlines.',
    site: {
      chargerCount: 4,
      chargerMaxPowerKw: 11,
      gridLimitKw: 85,
      baseLoadKw: expandHourlyToSlots(APARTMENT_BASE_LOAD_24H),
      tariffPerKwh: expandHourlyToSlots(RESIDENTIAL_TOU_24H),
    },
    vehicles: [
      { id: 'apt-1', name: 'Apt 102 — Model 3', arrivalTime: '00:00', departureTime: '07:00', batteryCapacityKwh: 60, initialSocPct: 25, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'apt-2', name: 'Apt 204 — Leaf', arrivalTime: '00:00', departureTime: '06:30', batteryCapacityKwh: 40, initialSocPct: 30, targetSocPct: 90, maxChargePowerKw: 6.6, priority: 'high' },
      { id: 'apt-3', name: 'Apt 305 — Ioniq 5', arrivalTime: '00:00', departureTime: '08:30', batteryCapacityKwh: 77, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'apt-4', name: 'Apt 401 — Bolt EV', arrivalTime: '00:30', departureTime: '07:30', batteryCapacityKwh: 65, initialSocPct: 35, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'apt-5', name: 'Apt 108 — ID.4', arrivalTime: '01:00', departureTime: '06:00', batteryCapacityKwh: 77, initialSocPct: 40, targetSocPct: 80, maxChargePowerKw: 11, priority: 'high' },
      { id: 'apt-6', name: 'Apt 210 — Niro EV', arrivalTime: '17:00', departureTime: '23:30', batteryCapacityKwh: 64, initialSocPct: 25, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'apt-7', name: 'Apt 312 — Kona EV', arrivalTime: '17:30', departureTime: '22:00', batteryCapacityKwh: 64, initialSocPct: 30, targetSocPct: 85, maxChargePowerKw: 11, priority: 'high' },
      { id: 'apt-8', name: 'Apt 409 — Model Y', arrivalTime: '18:00', departureTime: '24:00', batteryCapacityKwh: 75, initialSocPct: 20, targetSocPct: 80, maxChargePowerKw: 11, priority: 'low' },
      { id: 'apt-9', name: 'Apt 115 — Polestar 2', arrivalTime: '18:30', departureTime: '21:30', batteryCapacityKwh: 78, initialSocPct: 45, targetSocPct: 80, maxChargePowerKw: 11, priority: 'high' },
      { id: 'apt-10', name: 'Apt 220 — Mach-E', arrivalTime: '19:00', departureTime: '24:00', batteryCapacityKwh: 88, initialSocPct: 35, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
    ],
  },
  {
    id: 'university-campus',
    name: 'University Campus',
    description:
      'Daytime commuter lot with 6 shared 11 kW chargers, high midday campus base load, and tight class-schedule departures.',
    site: {
      chargerCount: 6,
      chargerMaxPowerKw: 11,
      gridLimitKw: 145,
      baseLoadKw: expandHourlyToSlots(UNIVERSITY_BASE_LOAD_24H),
      tariffPerKwh: expandHourlyToSlots(COMMERCIAL_TOU_24H),
    },
    vehicles: [
      { id: 'uni-1', name: 'Faculty — Model Y', arrivalTime: '07:30', departureTime: '16:30', batteryCapacityKwh: 75, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'uni-2', name: 'Staff — Bolt EUV', arrivalTime: '07:45', departureTime: '16:00', batteryCapacityKwh: 65, initialSocPct: 25, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'uni-3', name: 'Student — Leaf', arrivalTime: '08:00', departureTime: '12:00', batteryCapacityKwh: 40, initialSocPct: 35, targetSocPct: 85, maxChargePowerKw: 6.6, priority: 'high' },
      { id: 'uni-4', name: 'Visiting — Ioniq 6', arrivalTime: '08:15', departureTime: '11:30', batteryCapacityKwh: 77, initialSocPct: 45, targetSocPct: 80, maxChargePowerKw: 11, priority: 'high' },
      { id: 'uni-5', name: 'Fleet — eTransit', arrivalTime: '08:00', departureTime: '17:00', batteryCapacityKwh: 68, initialSocPct: 20, targetSocPct: 90, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'uni-6', name: 'Student — Model 3', arrivalTime: '08:30', departureTime: '14:00', batteryCapacityKwh: 60, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'uni-7', name: 'Faculty — EV6', arrivalTime: '09:00', departureTime: '15:30', batteryCapacityKwh: 77, initialSocPct: 40, targetSocPct: 85, maxChargePowerKw: 11, priority: 'low' },
      { id: 'uni-8', name: 'Student — Mini SE', arrivalTime: '09:30', departureTime: '12:30', batteryCapacityKwh: 32, initialSocPct: 30, targetSocPct: 90, maxChargePowerKw: 7.4, priority: 'high' },
      { id: 'uni-9', name: 'Lab Van — Rivian', arrivalTime: '10:00', departureTime: '15:00', batteryCapacityKwh: 105, initialSocPct: 35, targetSocPct: 75, maxChargePowerKw: 11, priority: 'high' },
      { id: 'uni-10', name: 'Staff — ID.4', arrivalTime: '10:30', departureTime: '17:30', batteryCapacityKwh: 77, initialSocPct: 25, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'uni-11', name: 'Student — Kona', arrivalTime: '11:00', departureTime: '14:30', batteryCapacityKwh: 64, initialSocPct: 40, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'uni-12', name: 'Guest — Polestar 2', arrivalTime: '12:00', departureTime: '16:00', batteryCapacityKwh: 78, initialSocPct: 30, targetSocPct: 75, maxChargePowerKw: 11, priority: 'low' },
    ],
  },
  {
    id: 'office-parking',
    name: 'Office Parking',
    description:
      'Workplace parking deck with 5 chargers (22 kW max), tight 125 kW transformer limit, and midday solar tariff dip.',
    site: {
      chargerCount: 5,
      chargerMaxPowerKw: 22,
      gridLimitKw: 125,
      baseLoadKw: expandHourlyToSlots(OFFICE_BASE_LOAD_24H),
      tariffPerKwh: expandHourlyToSlots(COMMERCIAL_TOU_24H),
    },
    vehicles: [
      { id: 'off-1', name: 'Exec — Taycan', arrivalTime: '08:00', departureTime: '17:00', batteryCapacityKwh: 93, initialSocPct: 30, targetSocPct: 85, maxChargePowerKw: 22, priority: 'low' },
      { id: 'off-2', name: 'Eng — Model 3', arrivalTime: '08:15', departureTime: '17:30', batteryCapacityKwh: 60, initialSocPct: 25, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'off-3', name: 'Sales — Ioniq 5', arrivalTime: '08:30', departureTime: '12:30', batteryCapacityKwh: 77, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'high' },
      { id: 'off-4', name: 'Ops — Bolt EV', arrivalTime: '08:30', departureTime: '16:30', batteryCapacityKwh: 65, initialSocPct: 20, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'off-5', name: 'PM — Mach-E', arrivalTime: '08:45', departureTime: '18:00', batteryCapacityKwh: 88, initialSocPct: 35, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'off-6', name: 'Field — EV6', arrivalTime: '09:00', departureTime: '12:00', batteryCapacityKwh: 77, initialSocPct: 45, targetSocPct: 85, maxChargePowerKw: 11, priority: 'high' },
      { id: 'off-7', name: 'Design — ID.4', arrivalTime: '09:15', departureTime: '17:00', batteryCapacityKwh: 77, initialSocPct: 30, targetSocPct: 80, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'off-8', name: 'Support — Leaf', arrivalTime: '09:30', departureTime: '13:30', batteryCapacityKwh: 40, initialSocPct: 35, targetSocPct: 90, maxChargePowerKw: 6.6, priority: 'high' },
      { id: 'off-9', name: 'HR — Niro EV', arrivalTime: '10:00', departureTime: '16:00', batteryCapacityKwh: 64, initialSocPct: 40, targetSocPct: 85, maxChargePowerKw: 11, priority: 'normal' },
      { id: 'off-10', name: 'Courier — eSprinter', arrivalTime: '11:00', departureTime: '14:30', batteryCapacityKwh: 81, initialSocPct: 25, targetSocPct: 70, maxChargePowerKw: 22, priority: 'high' },
    ],
  },
];
