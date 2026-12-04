import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular/lazy';

import { BranchesPageRoutingModule } from './branches-routing.module';
import { BranchesPage } from './branches.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, BranchesPageRoutingModule],
  declarations: [BranchesPage],
})
export class BranchesPageModule {}
