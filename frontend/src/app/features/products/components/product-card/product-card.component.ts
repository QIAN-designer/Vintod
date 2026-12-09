import { Component, Input, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../../../core/models/product.model';
import { CommonModule, CurrencyPipe } from '@angular/common';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule, RouterLink, CurrencyPipe],
  templateUrl: './product-card.component.html'
})
export class ProductCardComponent implements OnInit {
  @Input({ required: true }) product!: Product;

  private defaultFallback = 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500&auto=format&fit=crop&q=80';
  imageUrl = signal<string>(this.defaultFallback);

  ngOnInit(): void {
    if (this.product?.image) {
      this.imageUrl.set(this.product.image);
    }
  }

  onImageError(): void {
    this.imageUrl.set(this.defaultFallback);
  }

  get normalizedStatus(): 'available' | 'reserved' | 'sold' {
    const raw = (this.product?.status || 'available').toLowerCase();
    if (raw === 'sold' || raw === 'vendido') return 'sold';
    if (raw === 'reserved' || raw === 'reservado') return 'reserved';
    return 'available';
  }

  get statusLabel(): string {
    switch (this.normalizedStatus) {
      case 'sold':
        return 'Vendido';
      case 'reserved':
        return 'Reservado';
      default:
        return 'Disponible';
    }
  }

  get statusBadgeClasses(): string {
    switch (this.normalizedStatus) {
      case 'sold':
        return 'bg-rose-600/90 text-white border-rose-400/50';
      case 'reserved':
        return 'bg-amber-500/90 text-white border-amber-300/60';
      default:
        return 'bg-emerald-500/90 text-white border-emerald-300/50';
    }
  }
}
