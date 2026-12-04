import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ApiService } from '../../services/api.service';
import { BranchesPageModule } from './branches.module';
import { BranchesPage } from './branches.page';

describe('BranchesPage', () => {
  let component: BranchesPage;
  let fixture: ComponentFixture<BranchesPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BranchesPageModule],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            get: () => of([]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BranchesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
