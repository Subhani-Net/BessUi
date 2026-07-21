import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ConsumerPlanRequest, ConsumerPlanResult, PlanMenuEntry, ComparisonRequest, ComparisonResult } from '../models/consumer-model';

@Injectable({ providedIn: 'root' })
export class ConsumerService {
  private base = 'http://localhost:5000/api/consumer';

  constructor(private http: HttpClient) {}

  computePlan(req: ConsumerPlanRequest): Observable<ConsumerPlanResult> {
    return this.http.post<ConsumerPlanResult>(`${this.base}/plan`, req);
  }

  getAllPlans(): Observable<PlanMenuEntry[]> {
    return this.http.get<PlanMenuEntry[]>(`${this.base}/plans`);
  }

  getFeaturedPlans(): Observable<PlanMenuEntry[]> {
    return this.http.get<PlanMenuEntry[]>(`${this.base}/featured`);
  }

  getDefaultPlan(): Observable<ConsumerPlanResult> {
    return this.http.get<ConsumerPlanResult>(`${this.base}/default`);
  }

  compare(req: ComparisonRequest): Observable<ComparisonResult> {
    return this.http.post<ComparisonResult>(`${this.base}/compare`, req);
  }
}
