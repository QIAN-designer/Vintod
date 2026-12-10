import { CommonModule } from "@angular/common";
import { Component, Input, TemplateRef } from "@angular/core";

export interface TableColumn<T = any> {
    key: string;
    label: string;
    sortable?: boolean;
    align?: "left" | "center" | "right";
    width?: string;
    cellTemplate?: TemplateRef<any>;
}

@Component({
    selector: "app-table",
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="overflow-x-auto rounded-2xl border border-stone-200/70 dark:border-white/10 bg-white/80 dark:bg-[#15262b]/80 backdrop-blur-sm shadow-sm">
            <table class="min-w-full divide-y divide-stone-200/70 dark:divide-white/10 text-left text-sm">
                <thead class="bg-stone-50/80 dark:bg-[#0f1c20]/80">
                    <tr>
                        @for (col of columns; track col.key) {
                            <th
                                scope="col"
                                class="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                [class.text-center]="col.align === 'center'"
                                [class.text-right]="col.align === 'right'"
                                [class.text-left]="!col.align || col.align === 'left'"
                                [style.width]="col.width || 'auto'"
                            >
                                {{ col.label }}
                            </th>
                        }
                        @if (hasActions) {
                            <th
                                scope="col"
                                class="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                            >
                                Acciones
                            </th>
                        }
                    </tr>
                </thead>
                <tbody class="divide-y divide-stone-200/50 dark:divide-white/5 bg-transparent">
                    @if (loading) {
                        <tr>
                            <td
                                [attr.colspan]="columns.length + (hasActions ? 1 : 0)"
                                class="px-5 py-12 text-center text-slate-500 dark:text-slate-400"
                            >
                                <div class="inline-flex items-center gap-2">
                                    <div
                                        class="h-5 w-5 animate-spin rounded-full border-2 border-[#007782] border-t-transparent"
                                    ></div>
                                    <span>Cargando datos...</span>
                                </div>
                            </td>
                        </tr>
                    } @else if (data.length === 0) {
                        <tr>
                            <td
                                [attr.colspan]="columns.length + (hasActions ? 1 : 0)"
                                class="px-5 py-12 text-center text-slate-500 dark:text-slate-400"
                            >
                                <p class="text-sm font-medium text-slate-700 dark:text-stone-200">{{ emptyMessage }}</p>
                                <p class="mt-1 text-xs text-slate-400 dark:text-slate-500">
                                    Prueba ajustando los filtros o añadiendo nuevos elementos.
                                </p>
                            </td>
                        </tr>
                    } @else {
                        @for (row of data; track trackByFn(row)) {
                            <tr class="hover:bg-stone-50/70 dark:hover:bg-white/5 transition-colors">
                                @for (col of columns; track col.key) {
                                    <td
                                        class="whitespace-nowrap px-5 py-4 text-sm text-slate-700 dark:text-stone-200"
                                        [class.text-center]="col.align === 'center'"
                                        [class.text-right]="col.align === 'right'"
                                    >
                                        @if (col.cellTemplate) {
                                            <ng-container
                                                *ngTemplateOutlet="
                                                    col.cellTemplate;
                                                    context: { $implicit: row, row: row }
                                                "
                                            ></ng-container>
                                        } @else {
                                            {{ row[col.key] }}
                                        }
                                    </td>
                                }
                                @if (hasActions) {
                                    <td class="whitespace-nowrap px-5 py-4 text-right text-sm font-medium">
                                        <ng-container
                                            *ngTemplateOutlet="actionsTemplate; context: { $implicit: row, row: row }"
                                        ></ng-container>
                                    </td>
                                }
                            </tr>
                        }
                    }
                </tbody>
            </table>
        </div>
    `,
})
export class TableComponent {
    @Input() columns: TableColumn[] = [];
    @Input() data: any[] = [];
    @Input() loading = false;
    @Input() emptyMessage = "No se encontraron registros";
    @Input() hasActions = false;
    @Input() actionsTemplate!: TemplateRef<any>;
    @Input() trackKey = "_id";

    trackByFn(item: any): any {
        return item[this.trackKey] || item.id || JSON.stringify(item);
    }
}
