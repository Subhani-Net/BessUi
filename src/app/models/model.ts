export interface ModelParameters {
  [key: string]: any;
  rpi: number;
  discountRate: number;
  bessCapexPerKwh: number;
  bessOpexPerKwh: number;
  bessFloatPct: number;
  bessRteLoss: number;
  bessAugmentPct: number;
  bessResidualPct: number;
  degradBess: number;
  peakWindowHours: number;
  peakKwPerCust: number;
  windLullDays: number;
  peakPortion: number;
  ppaBase: number;
  ancillaryRevPerKwhBess: number;
  cac: number;
  platformCost: number;
  workingCapitalPct: number;
  overageMargin: number;
  overageRate: number;
  exportCredit: number;
  degradCustomer: number;
  utilizationPct: number;
  tierLabel: string;
  allocationKwh: number;
  price: number;
  projectLife: number;
  customerCount: number;
  solarBenchmark: number | null;
}

export interface AnnualDetail {
  year: number;
  ppaCost: number;
  rteLoss: number;
  bessOpex: number;
  platformCost: number;
  totalCost: number;
  ancillary: number;
  overageRev: number;
  augment: number;
  residual: number;
  netCashFlow: number;
}

export interface ScenarioResult {
  tierLabel: string;
  allocationKwh: number;
  price: number;
  projectLife: number;
  customerCount: number;
  discountRate: number;
  actualUse: number;
  bessPerCust: number;
  bessFleetMwh: number;
  bessRequiredMwh: number;
  bessAdequacyPct: number;
  npvPerCust: number;
  npvTotal: number;
  effectivePencePerKwh: number;
  solarBenchmark: number | null;
  solarCompare: string;
  year0Float: number;
  cashFlows: number[];
  annualDetails: AnnualDetail[];
}

export interface SensitivityRequest {
  parameters: ModelParameters;
  variable: string;
  values: number[];
}
