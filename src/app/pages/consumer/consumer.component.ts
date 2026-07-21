import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { ConsumerEngineService } from '../../services/consumer-engine.service';
import { ConsumerPlanRequest, ConsumerPlanResult, PlanMenuEntry } from '../../models/consumer-model';

@Component({
  selector: 'app-consumer',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatTableModule, MatChipsModule],
  templateUrl: './consumer.component.html',
  styleUrls: ['./consumer.component.css']
})
export class ConsumerComponent implements OnInit {
  consumerRequest: ConsumerPlanRequest = { tier: 'Standard', duration: 15, breakPlan: true };
  consumerResult!: ConsumerPlanResult;
  featuredPlans: PlanMenuEntry[] = [];
  tiers = ['Small', 'Standard', 'Large'];
  durations = [5, 10, 15, 20, 25];
  planCols = ['tier', 'duration', 'break', 'down', 'monthly', 'total', 'rate', 'saving', 'solar'];
  breakCols = ['breakYear', 'returnAmount', 'totalPaid', 'powerValue', 'netPosition'];

  constructor(private consumer: ConsumerEngineService) {}

  ngOnInit() {
    this.computePlan();
    this.featuredPlans = this.consumer.getFeaturedPlans();
  }

  computePlan() {
    this.consumerResult = this.consumer.computePlan({ ...this.consumerRequest });
  }

  setTier(tier: string) { this.consumerRequest.tier = tier; this.computePlan(); }
  setDuration(dur: number) { this.consumerRequest.duration = dur; this.computePlan(); }
  toggleBreak() { this.consumerRequest.breakPlan = !this.consumerRequest.breakPlan; this.computePlan(); }
}
