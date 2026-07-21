import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatSliderModule } from '@angular/material/slider';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule } from '@angular/material/table';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { SupplyEngineService } from '../../services/supply-engine.service';
import { ModelParameters, ScenarioResult } from '../../models/model';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-supply',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatCardModule, MatSliderModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatTabsModule, MatTableModule, MatExpansionModule,
    MatIconModule, MatTooltipModule, MatChipsModule
  ],
  templateUrl: './supply.component.html',
  styleUrls: ['./supply.component.css']
})
export class SupplyComponent implements OnInit, AfterViewInit {
  params!: ModelParameters;
  result!: ScenarioResult;
  bePrice = 0;
  loading = false;

  // Summary table
  summaryResults: ScenarioResult[] = [];
  summaryCols = ['tier', 'years', 'price', 'rate', 'npvCust', 'npvTotal', 'bess', 'solar'];

  // All scenarios
  allScenarios: ScenarioResult[] = [];
  allCols = ['tier', 'years', 'wacc', 'price', 'rate', 'npvCust', 'npvTotal', 'bess', 'adeq', 'solar'];

  // Sensitivity
  sensVariable = 'Utilization';
  sensResults: ScenarioResult[] = [];
  sensLabels: string[] = [];
  sensValues: number[] = [];
  @ViewChild('sensChart') sensChart!: ElementRef<HTMLCanvasElement>;
  private sensChartInstance: Chart | null = null;

  // Cash flow
  cfSelectedId = 0;
  cfResults: ScenarioResult[] = [];
  cfCols = ['year', 'net', 'costs', 'ancillary'];
  @ViewChild('cfChart') cfChart!: ElementRef<HTMLCanvasElement>;
  private cfChartInstance: Chart | null = null;

  // Parameter categories
  paramGroups = [
    {
      name: 'Pricing & Customer',
      keys: ['price', 'allocationKwh', 'utilizationPct', 'projectLife', 'customerCount', 'cac', 'platformCost', 'discountRate']
    },
    {
      name: 'BESS Infrastructure',
      keys: ['bessCapexPerKwh', 'bessOpexPerKwh', 'bessFloatPct', 'bessRteLoss', 'bessAugmentPct', 'bessResidualPct', 'degradBess']
    },
    {
      name: 'Power & Market',
      keys: ['ppaBase', 'ancillaryRevPerKwhBess', 'rpi', 'peakPortion', 'windLullDays', 'peakWindowHours', 'peakKwPerCust', 'degradCustomer']
    },
    {
      name: 'Financial',
      keys: ['workingCapitalPct', 'overageMargin', 'overageRate', 'exportCredit']
    }
  ];

  paramLabels: Record<string, string> = {
    price: 'Customer Price (£)', allocationKwh: 'Allocation (kWh/yr)',
    utilizationPct: 'Utilization Rate', projectLife: 'Commitment (years)',
    customerCount: 'Customer Count', cac: 'CAC (£/cust)',
    platformCost: 'Platform (£/cust/yr)', discountRate: 'Discount Rate (WACC)',
    bessCapexPerKwh: 'BESS CapEx (£/kWh)', bessOpexPerKwh: 'BESS OpEx (£/kWh/yr)',
    bessFloatPct: 'BESS Float Allocation', bessRteLoss: 'BESS RTE Loss',
    bessAugmentPct: 'BESS Augmentation', bessResidualPct: 'BESS Residual',
    degradBess: 'BESS Degradation', ppaBase: 'PPA Price (£/MWh)',
    ancillaryRevPerKwhBess: 'Ancillary (£/kWh BESS)', rpi: 'RPI Escalation',
    peakPortion: 'Peak Portion', windLullDays: 'Wind Lull Buffer (days)',
    peakWindowHours: 'Peak Window (hours)', peakKwPerCust: 'Peak kW/cust',
    degradCustomer: 'Cust Degradation', workingCapitalPct: 'Working Capital %',
    overageMargin: 'Overage Margin (£/kWh)', overageRate: 'Overage Rate',
    exportCredit: 'Export Credit (£/kWh)'
  };

  constructor(private supply: SupplyEngineService) {}

  ngOnInit() {
    this.params = this.supply.defaults();
    this.compute();
    this.loadSummary();
    this.loadAllScenarios();
  }

  ngAfterViewInit() {}

  getSliderMin(key: string): number {
    const map: Record<string, number> = {
      price: 500, allocationKwh: 1000, utilizationPct: 0.4, projectLife: 5, customerCount: 100,
      cac: 10, platformCost: 20, discountRate: 0.04, bessCapexPerKwh: 200, bessOpexPerKwh: 5,
      bessFloatPct: 0.2, bessRteLoss: 0.05, bessAugmentPct: 0.1, bessResidualPct: 0.05,
      degradBess: 0.005, ppaBase: 25, ancillaryRevPerKwhBess: 0, rpi: 0.01, peakPortion: 0.1,
      windLullDays: 0.5, peakWindowHours: 1, peakKwPerCust: 0.5, degradCustomer: 0.001,
      workingCapitalPct: 0.02, overageMargin: 0.02, overageRate: 0.01, exportCredit: 0.01
    };
    return map[key] ?? 0;
  }

  getSliderMax(key: string): number {
    const map: Record<string, number> = {
      price: 15000, allocationKwh: 12000, utilizationPct: 0.95, projectLife: 30, customerCount: 20000,
      cac: 500, platformCost: 150, discountRate: 0.18, bessCapexPerKwh: 500, bessOpexPerKwh: 40,
      bessFloatPct: 0.60, bessRteLoss: 0.30, bessAugmentPct: 0.50, bessResidualPct: 0.30,
      degradBess: 0.05, ppaBase: 100, ancillaryRevPerKwhBess: 30, rpi: 0.08, peakPortion: 0.60,
      windLullDays: 5, peakWindowHours: 8, peakKwPerCust: 3, degradCustomer: 0.02,
      workingCapitalPct: 0.20, overageMargin: 0.30, overageRate: 0.15, exportCredit: 0.10
    };
    return map[key] ?? 100;
  }

  getSliderStep(key: string): number {
    if (['utilizationPct', 'bessFloatPct', 'bessRteLoss', 'bessAugmentPct', 'bessResidualPct',
      'peakPortion', 'overageMargin', 'overageRate', 'exportCredit', 'degradCustomer', 'degradBess',
      'discountRate', 'rpi', 'workingCapitalPct', 'ancillaryRevPerKwhBess'].includes(key))
      return 0.01;
    if (['price', 'cac', 'platformCost', 'bessCapexPerKwh', 'bessOpexPerKwh', 'ppaBase',
      'allocationKwh'].includes(key))
      return 10;
    return 1;
  }

  resetParams() {
    this.params = this.supply.defaults();
    this.compute();
    this.loadSummary();
    this.loadAllScenarios();
  }

  onTabChange(idx: number) {
    if (idx === 2) this.runSensitivity();
  }

  compute() {
    this.loading = true;
    this.result = this.supply.compute(this.params);
    this.bePrice = this.supply.findBreakeven(this.params);
    this.loading = false;
  }

  loadSummary() {
    const all = this.supply.runAllScenarios(this.params);
    this.summaryResults = all.filter(s =>
      (s.tierLabel.includes('Base') && s.discountRate === 0.08) ||
      (s.tierLabel.includes('Wealth') && s.discountRate === 0.10)
    );
  }

  loadAllScenarios() {
    this.allScenarios = this.supply.runAllScenarios(this.params);
  }

  onParamChange() {
    this.compute();
  }

  fmtCurrency(v: number): string {
    if (Math.abs(v) >= 1_000_000) return '£' + (v / 1_000_000).toFixed(1) + 'M';
    if (Math.abs(v) >= 1_000) return '£' + (v / 1_000).toFixed(0) + 'K';
    return '£' + Math.round(v).toLocaleString();
  }

  pct(v: number): string { return (v * 100).toFixed(1) + '%'; }

  runSensitivity() {
    let values: number[] = [];
    switch (this.sensVariable) {
      case 'Utilization': values = [0.50, 0.60, 0.70, 0.80, 0.85]; break;
      case 'PPA': values = [35, 40, 45, 50, 55]; break;
      case 'BessCapEx': values = [280, 310, 340, 370, 400]; break;
      case 'CAC': values = [20, 50, 100, 150, 200]; break;
      case 'Ancillary': values = [5, 8, 10, 12, 15]; break;
      case 'Price': values = [2000, 2500, 3000, 3500, 4000]; break;
      case 'DiscountRate': values = [0.06, 0.08, 0.10, 0.12, 0.15]; break;
    }

    this.sensLabels = values.map(v => this.sensVariable === 'DiscountRate' || this.sensVariable === 'Utilization'
      ? (v * 100).toFixed(0) + '%' : '£' + v);
    this.sensValues = values;

    this.sensResults = this.supply.runSensitivity(this.params, this.sensVariable, values);
    setTimeout(() => this.drawSensChart(), 100);
  }

  drawSensChart() {
    if (!this.sensChart) return;
    if (this.sensChartInstance) this.sensChartInstance.destroy();

    this.sensChartInstance = new Chart(this.sensChart.nativeElement, {
      type: 'bar',
      data: {
        labels: this.sensLabels,
        datasets: [{
          label: 'NPV per Customer (£)',
          data: this.sensResults.map(r => Math.round(r.npvPerCust)),
          backgroundColor: this.sensResults.map(r => r.npvPerCust >= 0 ? 'rgba(0,200,83,0.7)' : 'rgba(255,82,82,0.7)'),
          borderColor: this.sensResults.map(r => r.npvPerCust >= 0 ? '#00c853' : '#ff5252'),
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: '#e4e6eb' } },
          tooltip: { callbacks: { label: (ctx) => '£' + (ctx.raw as number).toLocaleString() } }
        },
        scales: {
          x: { ticks: { color: '#8b8fa3' }, grid: { color: '#2a2d3a' } },
          y: { ticks: { color: '#8b8fa3', callback: (v) => '£' + ((v as number) / 1000).toFixed(0) + 'K' }, grid: { color: '#2a2d3a' } }
        }
      }
    });
  }

  selectCashFlow(idx: number) {
    this.cfSelectedId = idx;
    const s = this.allScenarios[idx];
    const p = { ...this.params };
    p.price = s.price;
    p.projectLife = s.projectLife;
    p.discountRate = s.discountRate;
    p.allocationKwh = s.allocationKwh;
    p.utilizationPct = s.actualUse / s.allocationKwh;

    const r = this.supply.compute(p);
    this.cfResults = [r];
    setTimeout(() => this.drawCfChart(r), 100);
  }

  drawCfChart(r: ScenarioResult) {
    if (!this.cfChart) return;
    if (this.cfChartInstance) this.cfChartInstance.destroy();

    const labels = ['Y0', ...r.annualDetails.map(d => 'Y' + d.year)];
    const netCf = [r.cashFlows[0], ...r.annualDetails.map(d => d.netCashFlow)];
    const costs = [0, ...r.annualDetails.map(d => -(d.totalCost + d.augment))];
    const revs = [0, ...r.annualDetails.map(d => d.ancillary + d.overageRev + d.residual)];

    this.cfChartInstance = new Chart(this.cfChart.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Net Cash Flow', data: netCf, borderColor: '#4f8cff', borderWidth: 2, tension: 0.1, fill: false },
          { label: 'Costs', data: costs, borderColor: '#ff5252', borderWidth: 1.5, tension: 0.1, fill: false, borderDash: [5, 3] },
          { label: 'Ancillary + Residual', data: revs, borderColor: '#00c853', borderWidth: 1.5, tension: 0.1, fill: false, borderDash: [3, 3] }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: '#e4e6eb', usePointStyle: true } },
          tooltip: { callbacks: { label: (ctx) => ctx.dataset.label + ': £' + (ctx.raw as number).toLocaleString() } }
        },
        scales: {
          x: { ticks: { color: '#8b8fa3', maxTicksLimit: 12 }, grid: { color: '#2a2d3a' } },
          y: { ticks: { color: '#8b8fa3', callback: (v) => '£' + (v as number).toLocaleString() }, grid: { color: '#2a2d3a' } }
        }
      }
    });
  }
}
