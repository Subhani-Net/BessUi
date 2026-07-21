import { Injectable } from '@angular/core';
import {
  ConsumerPlanRequest, ConsumerPlanResult, BreakSettlement, ConsumerMonthlyDetail, PlanMenuEntry,
  ComparisonRequest, ComparisonResult,
  CurrentTariffSummary, SolarSolution, BESSAnnuityOption, ComparisonVerdict
} from '../models/consumer-model';

@Injectable({ providedIn: 'root' })
export class ConsumerEngineService {

  private readonly bessPerCust = 3.0;
  private readonly bessCapex = 340;
  private readonly bessOpex = 15;
  private readonly bessRteLoss = 0.15;
  private readonly ppaBase = 45;
  private readonly ancillaryRev = 10;
  private readonly cac = 50;
  private readonly platformCost = 50;
  private readonly workingCapPct = 0.07;
  private readonly bankLtv = 0.65;
  private readonly loanRate = 0.075;
  private readonly wacc = 0.08;
  private readonly rpi = 0.025;
  private readonly peakPortion = 0.30;
  private readonly overageMargin = 0.10;
  private readonly overageRate = 0.03;
  private readonly hedgePct = 0.04;
  private readonly tariffPence = 22;

  private readonly tiers: [string, number, number, number | null][] = [
    ['Small', 2500, 0.70, null],
    ['Standard', 4500, 0.70, 6000],
    ['Large', 8100, 0.70, 11000],
  ];

  // ============================================================
  // PLAN CALCULATOR
  // ============================================================

  computePlan(req: ConsumerPlanRequest): ConsumerPlanResult {
    const tierDef = this.tiers.find(t => t[0] === req.tier) ?? this.tiers[1];
    const [, alloc, util, solar] = tierDef;
    const actualUse = alloc * util;
    const dur = req.duration;
    const breakPts = req.breakPlan ? Math.floor((dur - 1) / 5) : 0;

    const bessCapexTotal = this.bessPerCust * this.bessCapex;
    const equity = bessCapexTotal * (1 - this.bankLtv);
    const loan = bessCapexTotal * this.bankLtv;
    const loanAmort = Math.min(dur, 15);
    const loanAnnual = loan > 0 && this.loanRate > 0
      ? loan * this.loanRate * Math.pow(1 + this.loanRate, loanAmort) / (Math.pow(1 + this.loanRate, loanAmort) - 1)
      : 0;

    const ppaYr = actualUse * this.ppaBase / 1000;
    const peakKwh = actualUse * this.peakPortion;
    const rteYr = peakKwh * this.bessRteLoss / (1 - this.bessRteLoss) * this.ppaBase / 1000;
    const bessOpYr = this.bessPerCust * this.bessOpex;
    const ancYr = this.bessPerCust * this.ancillaryRev;
    const ovrYr = actualUse * this.overageRate * this.overageMargin;
    const costYr = ppaYr + rteYr + bessOpYr + this.platformCost + loanAnnual - ancYr - ovrYr;
    const monthlyCost = costYr / 12;

    let hedgeMonthly = 0;
    if (breakPts > 0) {
      const avgRem = dur / 2;
      const hedgeTot = breakPts * this.hedgePct * actualUse * (this.ppaBase / 1000) * avgRem;
      hedgeMonthly = hedgeTot / (dur * 12);
    }

    const tierFactor = alloc / 2500;
    const capTotal = solar != null ? solar * 0.75 : actualUse * (this.tariffPence / 100) * dur * 0.55;
    const maxDown = capTotal * 0.35;
    let down = Math.min((equity + this.cac) * tierFactor + monthlyCost * 3, maxDown, 3000);
    down = Math.max(Math.round(down / 10) * 10, 300);

    let monthly = Math.max(Math.ceil((monthlyCost + hedgeMonthly) * 1.2), 12);
    let total = down + monthly * 12 * dur;
    if (total > capTotal) {
      monthly = Math.max(Math.ceil((capTotal - down) / (12 * dur)), 12);
    }
    total = down + monthly * 12 * dur;

    const effective = dur > 0 ? total / (alloc * dur) * 100 : 0;
    const stdMonthly = actualUse * (this.tariffPence / 100) / 12;
    const saving = stdMonthly - monthly;
    const savingTerm = saving * 12 * dur;

    const y0Net = down - this.cac - (down * this.workingCapPct) - equity;

    const breaks: BreakSettlement[] = [];
    if (req.breakPlan) {
      for (let bk = 5; bk < dur; bk += 5) {
        const earned = down * (bk / dur);
        const unearned = down - earned;
        const paid = down + monthly * 12 * bk;
        const pwrVal = actualUse * (this.tariffPence / 100) * bk;
        const netCust = pwrVal - paid + unearned;
        breaks.push({ breakYear: bk, returnAmount: unearned, totalPaidSoFar: paid, freePowerValue: pwrVal, customerNetPosition: netCust, earnedByCompany: earned });
      }
    }

    let npv = -equity + y0Net;
    for (let yr = 1; yr <= dur; yr++) {
      const infl = Math.pow(1 + this.rpi, yr - 1);
      const deg = Math.pow(1 - 0.005, yr - 1);
      const ppaC = actualUse * deg * this.ppaBase * infl / 1000;
      const yrCost = ppaC + peakKwh * deg * this.bessRteLoss / (1 - this.bessRteLoss) * this.ppaBase * infl / 1000
        + this.bessPerCust * this.bessOpex * infl + this.platformCost * infl + loanAnnual
        - this.bessPerCust * this.ancillaryRev * Math.pow(1 - 0.02, yr - 1)
        - actualUse * deg * this.overageRate * this.overageMargin;
      const yrNet = monthly * 12 - yrCost;
      npv += yrNet / Math.pow(1 + this.wacc, yr);
    }

    const details: ConsumerMonthlyDetail[] = [{
      year: 1, ppaCost: ppaYr, bessOpex: bessOpYr, loanService: loanAnnual,
      platformCost: this.platformCost, ancillaryRevenue: ancYr, overageRevenue: ovrYr,
      netCashFlow: monthly * 12 - costYr
    }];

    let solarComp = 'N/A';
    if (solar != null) {
      const diff = solar - total;
      solarComp = diff >= 0 ? `BELOW ${diff.toFixed(0)}` : `OVER ${Math.abs(diff).toFixed(0)}`;
    }

    return {
      tier: req.tier, duration: dur, breakPlan: req.breakPlan,
      allocationKwh: alloc, actualUseKwh: actualUse,
      downPayment: down, monthlyPayment: monthly, totalPlanCost: total,
      effectivePencePerKwh: effective, monthlySaving: saving,
      savingVsStandardOverTerm: savingTerm,
      solarBenchmark: solar, solarComparison: solarComp,
      standardTariffMonthly: stdMonthly,
      bessPerCustKwh: this.bessPerCust, bankLoan: loan, equityInvestment: equity,
      annualLoanPayment: loanAnnual, y0NetCash: y0Net, companyNpv: npv,
      breakSettlements: breaks, monthlyDetails: details
    };
  }

  getAllPlans(): PlanMenuEntry[] {
    const menu: PlanMenuEntry[] = [];
    for (const [tier, alloc, util, solar] of this.tiers) {
      for (const dur of [5, 10, 15, 20, 25]) {
        const p = this.computePlan({ tier, duration: dur, breakPlan: true });
        menu.push({
          tier, duration: dur, breakPlan: true, allocationKwh: alloc,
          downPayment: p.downPayment, monthlyPayment: p.monthlyPayment,
          totalPlanCost: p.totalPlanCost, effectivePencePerKwh: p.effectivePencePerKwh,
          monthlySaving: p.monthlySaving, solarBenchmark: solar, solarComparison: p.solarComparison
        });
      }
    }
    return menu;
  }

  getFeaturedPlans(): PlanMenuEntry[] {
    const selections: [string, number][] = [
      ['Standard', 15], ['Standard', 20], ['Standard', 25],
      ['Large', 15], ['Large', 20], ['Large', 25],
      ['Small', 15]
    ];
    return selections.map(([t, d]) => {
      const p = this.computePlan({ tier: t, duration: d, breakPlan: true });
      return {
        tier: t, duration: d, breakPlan: true, allocationKwh: p.allocationKwh,
        downPayment: p.downPayment, monthlyPayment: p.monthlyPayment,
        totalPlanCost: p.totalPlanCost, effectivePencePerKwh: p.effectivePencePerKwh,
        monthlySaving: p.monthlySaving, solarBenchmark: p.solarBenchmark, solarComparison: p.solarComparison
      };
    });
  }

  // ============================================================
  // SOLAR COMPARISON ENGINE
  // ============================================================

  private readonly solarKwhPerKwp = 900;
  private readonly solarCostMid = 1400;
  private readonly solarCostLow = 1100;
  private readonly batteryCostPerKwh = 550;
  private readonly solarSelfConsume = 0.65;
  private readonly segRate = 0.045;
  private readonly inverterLife = 12;
  private readonly inverterCost = 1000;
  private readonly batteryLife = 10;
  private readonly standingCharge = 182.50;

  computeComparison(req: ComparisonRequest): ComparisonResult {
    const annualKwh = req.annualKwh;
    const tPence = req.currentTariffPence;
    const dailyKwh = annualKwh / 365;

    const current: CurrentTariffSummary = {
      pencePerKwh: tPence, standingCharge: this.standingCharge,
      annualCost: annualKwh * tPence / 100 + this.standingCharge,
      monthlyCost: (annualKwh * tPence / 100 + this.standingCharge) / 12,
      twentyFiveYearCost: (annualKwh * tPence / 100 + this.standingCharge) * 25
    };

    let rawKwp = annualKwh / (this.solarKwhPerKwp * this.solarSelfConsume);
    let recKwp = Math.ceil(rawKwp / 0.5) * 0.5;
    recKwp = Math.max(recKwp, 2);

    let recBat = Math.ceil(dailyKwh * 0.65 / 0.5) * 0.5;
    recBat = Math.max(recBat, 3);

    const panels = Math.ceil(recKwp / 0.43);
    const annualGen = recKwp * this.solarKwhPerKwp;
    const selfConsumed = annualGen * this.solarSelfConsume;
    const exportKwh = annualGen - selfConsumed;
    const gridImport = Math.max(0, annualKwh - selfConsumed);
    const segIncome = exportKwh * this.segRate;

    const sysCostMid = recKwp * this.solarCostMid + recBat * this.batteryCostPerKwh;
    const sysCostLow = recKwp * this.solarCostLow + recBat * this.batteryCostPerKwh;
    const pvAnnuity = (1 - Math.pow(1.06, -25)) / 0.06;
    const amortMthlyMid = sysCostMid / pvAnnuity / 12;
    const amortMthlyLow = sysCostLow / pvAnnuity / 12;

    const importCost = gridImport * tPence / 100;
    const effPenceMid = Math.round(((sysCostMid / 25 + importCost * 25 + this.inverterCost + this.batteryCostPerKwh * recBat) / (annualKwh * 25) * 100) * 10) / 10;
    const effPenceLow = Math.round(((sysCostLow / 25 + importCost * 25) / (annualKwh * 25) * 100) * 10) / 10;
    const twentyFiveMid = sysCostMid + importCost * 25 + this.inverterCost + this.batteryCostPerKwh * recBat + this.standingCharge * 25;
    const twentyFiveLow = sysCostLow + importCost * 25 + this.standingCharge * 25;

    const solar: SolarSolution = {
      recommendedKwp: recKwp, recommendedBatteryKwh: recBat, panelCount: panels,
      annualGenerationKwh: annualGen, selfConsumptionPct: this.solarSelfConsume,
      selfConsumedKwh: selfConsumed, annualGridImport: gridImport, annualExportKwh: exportKwh,
      segIncomePerYear: segIncome, winterDropNote: '60-80% generation drop (Dec vs July)',
      systemCostMid: sysCostMid, systemCostLow: sysCostLow,
      amortisedMonthlyCost: amortMthlyMid, amortisedMonthlyCostLow: amortMthlyLow,
      effectivePencePerKwh: effPenceMid, effectivePencePerKwhLow: effPenceLow,
      inverterReplacementYr12: this.inverterCost, batteryReplacementYr10: this.batteryCostPerKwh * recBat,
      twentyFiveYearTotalCost: twentyFiveMid, twentyFiveYearTotalCostLow: twentyFiveLow,
      sources: this.solarSources()
    };

    // BESS Annuity — auto-select tier
    let tier: string, alloc: number, dur: number;
    if (annualKwh < 2200) { tier = 'Small'; alloc = 2500; dur = 15; }
    else if (annualKwh < 5600) { tier = 'Standard'; alloc = 4500; dur = 15; }
    else { tier = 'Large'; alloc = 8100; dur = 20; }

    const plan = this.computePlan({ tier, duration: dur, breakPlan: true });
    let bess25Yr = plan.totalPlanCost;
    if (dur < 25) {
      const remaining = 25 - dur;
      const annualRate = plan.totalPlanCost / dur;
      bess25Yr += annualRate * remaining;
    }

    const annuity: BESSAnnuityOption = {
      recommendedTier: tier, recommendedDuration: dur, allocationKwh: alloc,
      downPayment: plan.downPayment, monthlyPayment: plan.monthlyPayment,
      totalPlanCost: plan.totalPlanCost, effectivePencePerKwh: plan.effectivePencePerKwh,
      monthlySaving: plan.monthlySaving, twentyFiveYearCost: bess25Yr,
      noRoofRequired: 'Works for renters, flats, shaded roofs',
      noMaintenance: 'Company responsibility',
      portable: 'Moves with your meter',
      breakWindowsNote: 'Exit every 5 years with deposit return'
    };

    const savingsVsSolar = solar.twentyFiveYearTotalCost - bess25Yr;
    const savingsVsStay = current.twentyFiveYearCost - bess25Yr;
    let winner: string;
    if (savingsVsSolar > 100 && savingsVsStay > 100) winner = 'BESS Annuity — cheapest option, no hardware';
    else if (savingsVsStay < 0) winner = 'Stay on standard tariff — neither saves you money';
    else winner = 'BESS Annuity';

    const verdict: ComparisonVerdict = {
      winner,
      savingsVsSolar, savingsVsStayAsIs: savingsVsStay,
      savingsVsSolarFormatted: savingsVsSolar >= 0
        ? `You save £${savingsVsSolar.toFixed(0)} with us vs solar over 25 years`
        : `Solar saves £${Math.abs(savingsVsSolar).toFixed(0)} vs our plan`,
      savingsVsStayAsIsFormatted: savingsVsStay >= 0
        ? `You save £${savingsVsStay.toFixed(0)} vs staying on standard tariff`
        : `Standard tariff is £${Math.abs(savingsVsStay).toFixed(0)} cheaper`
    };

    return { currentTariff: current, solar, bessAnnuity: annuity, verdict };
  }

  private solarSources(): string[] {
    return [
      'UK solar generation: BEIS/PVGIS average 900 kWh/kWp/yr',
      'System cost: MCS average £1,400/kWp installed (2025)',
      'Self-consumption: Solar Energy UK field data 65% (with battery)',
      'Battery cost: MCS battery storage index £550/kWh installed',
      'SEG export rate: Ofgem SEG tracker 4.5p/kWh (2025)',
      'Inverter replacement: Year 10-12, £800-1,200',
      'Battery lifespan: 8-10 years at 70% capacity (LFP)',
      'Panel degradation: 0.5-0.7%/year (NREL/industry)'
    ];
  }
}
