import { Injectable } from '@angular/core';
import { ModelParameters, ScenarioResult, AnnualDetail } from '../models/model';

@Injectable({ providedIn: 'root' })
export class SupplyEngineService {

  defaults(): ModelParameters {
    return {
      rpi: 0.025, discountRate: 0.08, bessCapexPerKwh: 340, bessOpexPerKwh: 15,
      bessFloatPct: 0.35, bessRteLoss: 0.15, bessAugmentPct: 0.25, bessResidualPct: 0.10,
      degradBess: 0.02, peakWindowHours: 3, peakKwPerCust: 1, windLullDays: 1.5,
      peakPortion: 0.30, ppaBase: 45, ancillaryRevPerKwhBess: 10,
      cac: 50, platformCost: 50, workingCapitalPct: 0.07,
      overageMargin: 0.10, overageRate: 0.03, exportCredit: 0.05,
      degradCustomer: 0.005, utilizationPct: 0.70,
      tierLabel: 'Standard', allocationKwh: 4500, price: 2780,
      projectLife: 15, customerCount: 1000, solarBenchmark: 6000
    };
  }

  clone(p: ModelParameters): ModelParameters {
    return JSON.parse(JSON.stringify(p));
  }

  compute(p: ModelParameters): ScenarioResult {
    const r: ScenarioResult = {
      tierLabel: p.tierLabel, allocationKwh: p.allocationKwh, price: p.price,
      projectLife: p.projectLife, customerCount: p.customerCount,
      discountRate: p.discountRate, actualUse: p.allocationKwh * p.utilizationPct,
      bessPerCust: 0, bessFleetMwh: 0, bessRequiredMwh: 0, bessAdequacyPct: 0,
      npvPerCust: 0, npvTotal: 0, effectivePencePerKwh: 0,
      solarBenchmark: p.solarBenchmark, solarCompare: '',
      year0Float: 0, cashFlows: [], annualDetails: []
    };

    r.bessPerCust = (p.price * p.bessFloatPct) / p.bessCapexPerKwh;
    r.bessFleetMwh = (p.customerCount * p.price * p.bessFloatPct) / (p.bessCapexPerKwh * 1000);
    const dailyPeak = p.customerCount * p.peakKwPerCust * p.peakWindowHours;
    const lull = p.customerCount * p.peakKwPerCust * 24 * p.windLullDays;
    r.bessRequiredMwh = (dailyPeak + lull) / 1000;
    r.bessAdequacyPct = r.bessRequiredMwh > 0 ? r.bessFleetMwh / r.bessRequiredMwh : 0;
    r.effectivePencePerKwh = p.price / (p.allocationKwh * p.projectLife) * 100;
    r.solarCompare = this.solarCompare(p.price, p.solarBenchmark);

    const bessPerCust = r.bessPerCust;
    const wc = p.price * p.workingCapitalPct;
    r.year0Float = p.price - p.cac - wc;
    r.cashFlows.push(r.year0Float);

    for (let yr = 1; yr <= p.projectLife; yr++) {
      const infl = Math.pow(1 + p.rpi, yr - 1);
      const custDeg = Math.pow(1 - p.degradCustomer, yr - 1);
      const bessDeg = Math.pow(1 - p.degradBess, yr - 1);

      const ppaPrice = p.ppaBase * infl / 1000;
      const delivered = r.actualUse * custDeg;
      const ppaCost = delivered * ppaPrice;
      const peakKwh = delivered * p.peakPortion;
      const rteCost = peakKwh * p.bessRteLoss / (1 - p.bessRteLoss) * ppaPrice;
      const bessOpex = bessPerCust * p.bessOpexPerKwh * infl;
      const platform = p.platformCost * infl;
      const totalCost = ppaCost + rteCost + bessOpex + platform;
      const overageCost = delivered * p.overageRate * p.exportCredit;
      const ancillary = bessPerCust * p.ancillaryRevPerKwhBess * bessDeg;
      const overageRev = delivered * p.overageRate * p.overageMargin;

      let augment = 0;
      if (yr === Math.floor(p.projectLife * 0.5)) {
        augment = bessPerCust * p.bessCapexPerKwh * p.bessAugmentPct;
      }
      let residual = 0;
      if (yr === p.projectLife) {
        residual = bessPerCust * p.bessCapexPerKwh * p.bessResidualPct;
      }

      const net = -totalCost - overageCost + ancillary + overageRev - augment + residual;
      r.cashFlows.push(net);

      r.annualDetails.push({
        year: yr, ppaCost, rteLoss: rteCost, bessOpex,
        platformCost: platform, totalCost: totalCost + overageCost,
        ancillary, overageRev, augment, residual, netCashFlow: net
      });
    }

    let npv = 0;
    for (let t = 0; t < r.cashFlows.length; t++) {
      npv += r.cashFlows[t] / Math.pow(1 + p.discountRate, t);
    }
    r.npvPerCust = npv;
    r.npvTotal = npv * p.customerCount;
    return r;
  }

  findBreakeven(p: ModelParameters): number {
    let lo = 100, hi = 120000, best = (lo + hi) / 2;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const test = this.clone(p);
      test.price = mid;
      const npv = this.compute(test).npvPerCust;
      if (Math.abs(npv) < 0.5) { best = mid; break; }
      if (npv > 0) hi = mid; else lo = mid;
      best = (lo + hi) / 2;
    }
    return Math.round(best / 10) * 10;
  }

  runAllScenarios(baseP: ModelParameters): ScenarioResult[] {
    const results: ScenarioResult[] = [];
    const tiers: [string, number, number | null][] = [
      ['Small', 2500, null], ['Standard', 4500, 6000], ['Large', 8100, 11000]
    ];
    const lives = [10, 15, 20, 25];
    const rates = [0.06, 0.08, 0.10];

    for (const [label, alloc, solar] of tiers) {
      for (const life of lives) {
        for (const dr of rates) {
          const p = this.clone(baseP);
          p.tierLabel = label;
          p.allocationKwh = alloc;
          p.projectLife = life;
          p.discountRate = dr;
          p.solarBenchmark = solar;

          const be = this.findBreakeven(this.clone(p));
          const bp = Math.round(be * 1.175 / 10) * 10;
          const wp = Math.round(be * 1.35 / 10) * 10;

          for (const [sl, price] of [['BE', be], ['Base', bp], ['Wealth', wp]] as [string, number][]) {
            const tp = this.clone(p);
            tp.tierLabel = `${label} ${sl}`;
            tp.price = price;
            results.push(this.compute(tp));
          }
        }
      }
    }
    return results;
  }

  runSensitivity(p: ModelParameters, variable: string, values: number[]): ScenarioResult[] {
    const results: ScenarioResult[] = [];
    for (const val of values) {
      const test = this.clone(p);
      test.tierLabel = `${variable}=${val}`;
      switch (variable) {
        case 'Utilization': test.utilizationPct = val; break;
        case 'PPA': test.ppaBase = val; break;
        case 'BessCapEx': test.bessCapexPerKwh = val; break;
        case 'CAC': test.cac = val; break;
        case 'Ancillary': test.ancillaryRevPerKwhBess = val; break;
        case 'Price': test.price = val; break;
        case 'DiscountRate': test.discountRate = val; break;
      }
      results.push(this.compute(test));
    }
    return results;
  }

  private solarCompare(price: number, solar: number | null): string {
    if (solar == null) return 'N/A';
    const diff = solar - price;
    return diff >= 0 ? `BELOW ${diff.toFixed(0)}` : `OVER ${Math.abs(diff).toFixed(0)}`;
  }
}
