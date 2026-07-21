import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatSliderModule } from '@angular/material/slider';
import { ConsumerEngineService } from '../../services/consumer-engine.service';
import { ComparisonRequest, ComparisonResult } from '../../models/consumer-model';

@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatSliderModule],
  templateUrl: './compare.component.html',
  styleUrls: ['./compare.component.css']
})
export class CompareComponent implements OnInit {
  comparisonReq: ComparisonRequest = { annualKwh: 4000, currentTariffPence: 22 };
  comparisonResult!: ComparisonResult;
  showSolarSources = false;

  constructor(private consumer: ConsumerEngineService) {}

  ngOnInit() {
    this.runComparison();
  }

  runComparison() {
    this.comparisonResult = this.consumer.computeComparison({ ...this.comparisonReq });
  }

  onUsageChange() {
    if (this.comparisonReq.annualKwh >= 100) this.runComparison();
  }
}
