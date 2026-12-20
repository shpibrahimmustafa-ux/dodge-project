/**
 * Every figure refers to ONE version:
 * Dodge Challenger SRT Hellcat (standard body, not Redeye / Widebody / Super Stock),
 * model years 2019–2023, 6.2L Supercharged HEMI V8 engine (717 hp).
 *
 * Sources: dodge.com (2020 Challenger SRT Hellcat), Stellantis media (2019 press release),
 * Dodge 2022 Challenger fact sheet, TrueCar spec sheet (2020 SRT Hellcat RWD).
 */
export const MODEL = {
  name: 'Dodge Challenger SRT Hellcat',
  years: '2019–2023',
  note: 'Standard body · 6.2L Supercharged HEMI® V8',
}

export const SPECS = {
  hp: 717,
  hpRpm: 6000,
  kw: 535, // 717 hp × 0.7457
  torqueLbFt: 656,
  torqueRpm: 4800,
  torqueNm: 889, // 656 lb-ft × 1.3558
  displacementL: 6.2,
  displacementCc: 6166,
  cylinders: 8,
  superchargerL: 2.4, // IHI twin-screw (≈2.38 L)
  quarterMileS: 11.2, // Dodge figures
  topSpeedMph: 199, // Dodge figure
  topSpeedKmh: 320,
  zeroSixtyS: 3.6, // independent tests; Dodge does not publish an official figure
  firingOrder: [1, 8, 4, 3, 6, 5, 7, 2],
  transmissionManual: 'Tremec TR-6060 6-speed manual (standard)',
  transmissionAuto: 'TorqueFlite 8HP90 8-speed automatic (option)',
  frontSuspension: 'Independent, short/long-arm double wishbone (SLA)',
  rearSuspension: 'Independent multi-link',
  brakes: 'Brembo: 6-piston calipers front, 4-piston rear',
}

/** ZF / TorqueFlite 8HP90 gear ratios */
export const GEAR_RATIOS = [4.71, 3.14, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67]

export const SECTIONS = [
  { id: 'hero', label: 'Hellcat' },
  { id: 'engine', label: 'Engine' },
  { id: 'transmission', label: 'Transmission' },
  { id: 'suspension', label: 'Suspension' },
  { id: 'exploded', label: 'Exploded' },
  { id: 'performance', label: 'Performance' },
  { id: 'exhaust', label: 'Exhaust' },
  { id: 'final', label: 'Finale' },
] as const
