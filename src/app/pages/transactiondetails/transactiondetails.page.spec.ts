import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { throwError } from 'rxjs';
import { TransactionService } from '../../services/transaction.service';
import { TransactionDetailPageModule } from './transactiondetails.module';
import { TransactionDetailPage } from './transactiondetails.page';

describe('TransactionDetailPage', () => {
  let component: TransactionDetailPage;
  let fixture: ComponentFixture<TransactionDetailPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionDetailPageModule],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 'tidak-ada' }),
            },
          },
        },
        {
          provide: TransactionService,
          useValue: {
            getById: () => undefined,
            getByIdFromServer: () =>
              throwError(() => new HttpErrorResponse({ status: 404 })),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows a not-found state for a server 404 response', async () => {
    await component.ionViewWillEnter();

    expect(component.transaction).toBeUndefined();
    expect(component.isNotFound).toBe(true);
    expect(component.errorMessage).toContain('tidak ditemukan');
  });
});