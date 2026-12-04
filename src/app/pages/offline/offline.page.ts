import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-offline',
  templateUrl: './offline.page.html',
  styleUrls: ['./offline.page.scss'],
  standalone: false,
})
export class OfflinePage {
  readonly status = signal('');

  constructor(private readonly router: Router) {}

  retry(): void {
    if (!navigator.onLine) {
      this.status.set(
        'Koneksi belum pulih. Coba lagi setelah perangkat terhubung.',
      );
      return;
    }

    this.status.set('');
    void this.router.navigateByUrl('/tabs/products', {
      replaceUrl: true,
    });
  }
}
