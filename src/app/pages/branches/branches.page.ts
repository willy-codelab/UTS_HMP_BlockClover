import {
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import * as L from 'leaflet';
import { Subscription, finalize, timeout } from 'rxjs';
import { Branch } from '../../models/api.model';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-branches',
  templateUrl: './branches.page.html',
  styleUrls: ['./branches.page.scss'],
  standalone: false,
})
export class BranchesPage implements OnDestroy {
  @ViewChild('mapContainer')
  private mapContainer!: ElementRef<HTMLDivElement>;

  readonly branches = signal<Branch[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly mapError = signal('');
  readonly tileError = signal(false);
  readonly locating = signal(false);
  readonly locationError = signal('');

  private readonly api = inject(ApiService);
  private readonly position = signal<L.LatLng | undefined>(undefined);

  readonly visibleBranches = computed(() => {
    const position = this.position();

    const rows = this.branches().map((branch) => ({
      ...branch,
      distanceKm: position
        ? position.distanceTo([branch.latitude, branch.longitude]) / 1000
        : null,
    }));

    return position
      ? rows.sort((first, second) => first.distanceKm! - second.distanceKm!)
      : rows;
  });

  readonly nearestId = computed(() =>
    this.position() ? this.visibleBranches()[0]?.id : undefined,
  );

  private map?: L.Map;
  private markerLayer?: L.LayerGroup;
  private request?: Subscription;
  private active = false;
  private locationRequestId = 0;

  private readonly branchMarkers = new Map<number, L.Marker>();

  private readonly branchIcon = L.icon({
    iconUrl: 'assets/leaflet/marker-icon.png',
    iconRetinaUrl: 'assets/leaflet/marker-icon-2x.png',
    shadowUrl: 'assets/leaflet/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  });

  ionViewDidEnter(): void {
    this.active = true;
    this.createMap();
    this.loadBranches();
  }

  ionViewWillLeave(): void {
    this.active = false;
    this.locationRequestId++;
    this.locating.set(false);
    this.request?.unsubscribe();

    this.map?.remove();
    this.map = undefined;
    this.markerLayer = undefined;
    this.branchMarkers.clear();
  }

  ngOnDestroy(): void {
    this.ionViewWillLeave();
  }

  loadBranches(): void {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set('');

    this.request = this.api
      .get<Branch[]>('branches.php')
      .pipe(
        timeout(15000),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (branches) => {
          this.branches.set(branches);
          this.drawMarkers();
        },
        error: () => {
          this.error.set(
            'Daftar cabang gagal dimuat. Periksa koneksi lalu coba lagi.',
          );
        },
      });
  }

  locate(): void {
    if (this.locating()) {
      return;
    }

    this.locationError.set('');

    if (!window.isSecureContext || !navigator.geolocation) {
      this.locationError.set(
        'Lokasi perangkat membutuhkan HTTPS atau localhost dan browser yang mendukung.',
      );
      return;
    }

    this.locating.set(true);
    const requestId = ++this.locationRequestId;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!this.active || requestId !== this.locationRequestId) {
          return;
        }

        this.locating.set(false);
        this.position.set(
          L.latLng(position.coords.latitude, position.coords.longitude),
        );
        this.drawMarkers();

        const nearest = this.visibleBranches()[0];

        if (nearest) {
          this.showBranch(nearest);
        }
      },
      (error) => {
        if (!this.active || requestId !== this.locationRequestId) {
          return;
        }

        this.locating.set(false);
        this.locationError.set(
          error.code === 1
            ? 'Izin lokasi ditolak. Anda tetap dapat memilih cabang dari daftar.'
            : 'Lokasi belum berhasil didapat. Silakan coba lagi.',
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  }

  showBranch(branch: Branch): void {
    this.map?.setView([branch.latitude, branch.longitude], 15);
    this.branchMarkers.get(branch.id)?.openPopup();
  }

  private createMap(): void {
    this.mapError.set('');
    this.tileError.set(false);

    try {
      this.map = L.map(this.mapContainer.nativeElement).setView(
        [-7.29, 112.75],
        12,
      );

      this.markerLayer = L.layerGroup().addTo(this.map);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      })
        .on('tileerror', () => this.tileError.set(true))
        .addTo(this.map);

      this.map.invalidateSize();
      this.drawMarkers();
    } catch {
      this.map?.remove();
      this.map = undefined;
      this.markerLayer = undefined;
      this.mapError.set(
        'Peta gagal dibuka. Informasi cabang tetap tersedia pada daftar.',
      );
    }
  }

  private drawMarkers(): void {
    const map = this.map;
    const layer = this.markerLayer;

    if (!map || !layer) {
      return;
    }

    layer.clearLayers();
    this.branchMarkers.clear();

    for (const branch of this.branches()) {
      const marker = L.marker([branch.latitude, branch.longitude], {
        icon: this.branchIcon,
        title: branch.name,
      })
        .bindPopup(this.createPopup(branch))
        .addTo(layer);

      this.branchMarkers.set(branch.id, marker);
    }

    const position = this.position();

    if (position) {
      L.circleMarker(position, {
        radius: 8,
        color: '#174521',
        fillColor: '#f6c945',
        fillOpacity: 1,
      })
        .bindPopup('Lokasi Anda')
        .addTo(layer);
    }

    const points = this.branches().map((branch) =>
      L.latLng(branch.latitude, branch.longitude),
    );

    if (points.length > 0) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [30, 30],
        maxZoom: 15,
      });
    }
  }

  private createPopup(branch: Branch): HTMLElement {
    const container = document.createElement('div');

    const name = document.createElement('strong');
    name.textContent =
      branch.id === this.nearestId()
        ? `${branch.name} — Terdekat`
        : branch.name;

    const address = document.createElement('p');
    address.textContent = branch.address;

    const hours = document.createElement('p');
    hours.textContent = branch.openingHours;

    container.append(name, address, hours);
    return container;
  }
}
