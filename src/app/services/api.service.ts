import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/+$/, '');

  get<T>(
    endpoint: string,
    params?: Record<string, string | number>,
  ): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}/${endpoint}`, { params });
  }

  post<T>(endpoint: string, fields: URLSearchParams): Observable<T> {
    return this.http.post<T>(
      `${this.baseUrl}/${endpoint}`,
      fields.toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    );
  }
}