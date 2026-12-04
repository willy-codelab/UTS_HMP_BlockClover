import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TabsPage } from './tabs.page';
import { offlineCatalogGuard } from '../guards/offline-catalog.guard';

const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'dashboard',
        canActivate: [offlineCatalogGuard],
        loadChildren: () =>
          import('../pages/dashboard/dashboard.module').then(
            (m) => m.DashboardPageModule,
          ),
      },
      {
        path: 'products',
        canActivate: [offlineCatalogGuard],
        loadChildren: () =>
          import('../pages/products/products.module').then(
            (m) => m.ProductsPageModule,
          ),
      },
      {
        path: 'transactions',
        loadChildren: () =>
          import('../pages/transactions/transactions.module').then(
            (m) => m.TransactionsPageModule,
          ),
      },
      {
        path: 'profile',
        loadChildren: () =>
          import('../pages/profile/profile.module').then(
            (m) => m.ProfilePageModule,
          ),
      },
      {
        path: '',
        redirectTo: '/tabs/dashboard',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/dashboard',
    pathMatch: 'full',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
})
export class TabsPageRoutingModule {}
