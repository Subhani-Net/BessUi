export interface ConsumerPlanRequest {
  tier: string;
  duration: number;
  breakPlan: boolean;
  overrideUtilization?: number;
  customerAnnualKwh?: number;
}

export interface ConsumerPlanResult {
  tier: string;
  duration: number;
  breakPlan: boolean;
  allocationKwh: number;
  actualUseKwh: number;
  downPayment: number;
  monthlyPayment: number;
  totalPlanCost: number;
  effectivePencePerKwh: number;
  monthlySaving: number;
  savingVsStandardOverTerm: number;
  solarBenchmark: number | null;
  solarComparison: string;
  standardTariffMonthly: number;
  bessPerCustKwh: number;
  bankLoan: number;
  equityInvestment: number;
  annualLoanPayment: number;
  y0NetCash: number;
  companyNpv: number;
  breakSettlements: BreakSettlement[];
  monthlyDetails: ConsumerMonthlyDetail[];
}

export interface BreakSettlement {
  breakYear: number;
  returnAmount: number;
  totalPaidSoFar: number;
  freePowerValue: number;
  customerNetPosition: number;
  earnedByCompany: number;
}

export interface ConsumerMonthlyDetail {
  year: number;
  ppaCost: number;
  bessOpex: number;
  loanService: number;
  platformCost: number;
  ancillaryRevenue: number;
  overageRevenue: number;
  netCashFlow: number;
}

export interface PlanMenuEntry {
  tier: string;
  duration: number;
  breakPlan: boolean;
  allocationKwh: number;
  downPayment: number;
  monthlyPayment: number;
  totalPlanCost: number;
  effectivePencePerKwh: number;
  monthlySaving: number;
  solarBenchmark: number | null;
  solarComparison: string;
}

// ============================================================
// SOLAR COMPARISON TYPES
// ============================================================

export interface ComparisonRequest {
  annualKwh: number;
  currentTariffPence: number;
  postcode?: string;
  roofType?: string;
}

export interface ComparisonResult {
  currentTariff: CurrentTariffSummary;
  solar: SolarSolution;
  bessAnnuity: BESSAnnuityOption;
  verdict: ComparisonVerdict;
}

export interface CurrentTariffSummary {
  annualCost: number;
  monthlyCost: number;
  pencePerKwh: number;
  standingCharge: number;
  twentyFiveYearCost: number;
}

export interface SolarSolution {
  recommendedKwp: number;
  recommendedBatteryKwh: number;
  panelCount: number;
  annualGenerationKwh: number;
  selfConsumptionPct: number;
  selfConsumedKwh: number;
  annualGridImport: number;
  annualExportKwh: number;
  segIncomePerYear: number;
  winterDropNote: string;
  systemCostMid: number;
  systemCostLow: number;
  amortisedMonthlyCost: number;
  amortisedMonthlyCostLow: number;
  effectivePencePerKwh: number;
  effectivePencePerKwhLow: number;
  inverterReplacementYr12: number;
  batteryReplacementYr10: number;
  twentyFiveYearTotalCost: number;
  twentyFiveYearTotalCostLow: number;
  sources: string[];
}

export interface BESSAnnuityOption {
  recommendedTier: string;
  recommendedDuration: number;
  allocationKwh: number;
  downPayment: number;
  monthlyPayment: number;
  totalPlanCost: number;
  effectivePencePerKwh: number;
  monthlySaving: number;
  twentyFiveYearCost: number;
  noRoofRequired: string;
  noMaintenance: string;
  portable: string;
  breakWindowsNote: string;
}

export interface ComparisonVerdict {
  winner: string;
  savingsVsSolar: number;
  savingsVsStayAsIs: number;
  savingsVsSolarFormatted: string;
  savingsVsStayAsIsFormatted: string;
}
