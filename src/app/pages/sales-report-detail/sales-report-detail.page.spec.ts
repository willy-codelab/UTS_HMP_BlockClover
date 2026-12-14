import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { ApiTransaction } from '../../models/api.model';
import { ProductService } from '../../services/product.service';
import { TransactionService } from '../../services/transaction.service';
import { SalesReportDetailPage } from './sales-report-detail.page';

describe('SalesReportDetailPage', () => {
  const transaction: ApiTransaction = {
    id: '1d4c3212-91b4-4c69-8cd9-84e26dc073bf',
    branchId: 1,
    createdAt: '2026-12-09T17:00:00.000Z',
    lines: [],
    total: 0,
    profit: 0,
  };

  function createPage(
    getByIdFromServer: () => Observable<ApiTransaction>,
    getById: () => ApiTransaction | undefined = () => undefined,
  ): SalesReportDetailPage {
    const route = {
      snapshot: {
        paramMap: convertToParamMap({ id: transaction.id }),
      },
    } as unknown as ActivatedRoute;
    const transactionService = {
      getById,
      getByIdFromServer,
    } as unknown as TransactionService;
    const productService = {
      getById: () => undefined,
    } as unknown as ProductService;

    return new SalesReportDetailPage(
      route,
      transactionService,
      productService,
      { markForCheck: () => undefined } as unknown as ChangeDetectorRef,
    );
  }

  it('loads the report detail from the server', async () => {
    const page = createPage(() => of(transaction));
    await page.ionViewWillEnter();

    expect(page.transaction).toEqual(transaction);
    expect(page.errorMessage).toBe('');
  });

  it('does not present a server 404 as a cached report', async () => {
    const page = createPage(() =>
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    await page.ionViewWillEnter();

    expect(page.transaction).toBeUndefined();
    expect(page.isNotFound).toBe(true);
  });
});
