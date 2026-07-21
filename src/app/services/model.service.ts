import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ModelParameters, ScenarioResult, SensitivityRequest } from '../models/model';

@Injectable({ providedIn: 'root' })
export class ModelService {
  private base = 'http://localhost:5000/api/model';

  constructor(private http: HttpClient) {}

  getDefaults(): Observable<ModelParameters> {
    return this.http.get<ModelParameters>(`${this.base}/defaults`);
  }

  compute(p: ModelParameters): Observable<ScenarioResult> {
    return this.http.post<ScenarioResult>(`${this.base}/compute`, p);
  }

  breakeven(p: ModelParameters): Observable<number> {
    return this.http.post<number>(`${this.base}/breakeven`, p);
  }

  sensitivity(p: ModelParameters, variable: string, values: number[]): Observable<ScenarioResult[]> {
    const req: SensitivityRequest = { parameters: p, variable, values };
    return this.http.post<ScenarioResult[]>(`${this.base}/sensitivity`, req);
  }

  scenarios(p: ModelParameters): Observable<ScenarioResult[]> {
    return this.http.post<ScenarioResult[]>(`${this.base}/scenarios`, p);
  }
}
