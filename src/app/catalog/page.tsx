"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Edit3,
  Layers,
  Package,
  Percent,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Tag,
  Wrench,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import { fromMinor, getCurrencyMeta, toMinor } from "@/lib/money";

interface TaxRuleRecord {
  id: string;
  name: string;
  rate: number;
  isDefault: boolean;
}

interface CatalogItem {
  id: string;
  type: "PRODUCT" | "SERVICE" | string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category: string | null;
  unit: string;
  costMinor: number;
  priceMinor: number;
  trackStock: boolean;
  stockQty: number;
  lowStockThreshold: number;
  taxRuleId: string | null;
  isFavorite: boolean;
  isActive: boolean;
  taxRule?: TaxRuleRecord | null;
}

type FilterTab = "ALL" | "PRODUCT" | "SERVICE" | "UNPRICED";

const CATALOG_COPY = {
  en: {
    title: "Catalog, Inventory & Bulk Pricing",
    subtitle:
      "Products, studio services, optional stock tracking, first-sale auto-pricing, and instant % bulk adjustments.",
    bulkAdjustBtn: "Bulk % Price Adjuster",
    newItemBtn: "New Item",
    totalItems: "Active Catalog",
    productsCount: "Products",
    servicesCount: "Services",
    unpricedCount: "Unpriced (Auto-Price Ready)",
    lowStockCount: "Low Stock Alerts",
    filterAll: "All",
    filterProducts: "Products",
    filterServices: "Services",
    filterUnpriced: "Unpriced",
    allCategories: "All Categories",
    searchPlaceholder: "Search by name, SKU, barcode, or category...",
    colItem: "Item & SKU",
    colCategory: "Category",
    colTax: "Tax Rule",
    colCost: "Unit Cost",
    colPrice: "Selling Price",
    colStock: "Stock",
    colActions: "Edit",
    unpricedPill: "Auto-Price on 1st Sale",
    setPriceInline: "Set Price",
    serviceUntracked: "Service",
    untrackedStock: "Not tracked",
    lowStockTag: "Low",
    save: "Save",
    cancel: "Cancel",
    editItemTitle: "Edit Catalog Item",
    createItemTitle: "Add New Product or Service",
    fieldType: "Item Type",
    typeProduct: "Product",
    typeService: "Service",
    fieldName: "Item Name",
    fieldSku: "SKU Code",
    fieldBarcode: "Barcode / EAN",
    fieldCategory: "Category",
    fieldUnit: "Unit (pcs, cup, hour...)",
    fieldPrice: "Selling Price (0 = Auto-price on first sale)",
    fieldCost: "Unit Cost (for perpetual COGS ledger)",
    fieldTaxRule: "Tax Rule",
    noTax: "No Tax (0%)",
    fieldTrackStock: "Track Inventory Stock Quantity",
    fieldStockQty: "Current Stock Qty",
    fieldLowThreshold: "Low-Stock Alert Threshold",
    fieldFavorite: "Pin to POS Favorites",
    bulkModalTitle: "Bulk % Price Adjuster",
    bulkModalSub:
      "Adjust active priced catalog items by percentage with smart rounding and an audit trail event.",
    presetsLabel: "Quick Percentage Presets",
    customPercent: "Custom Adjustment (%)",
    scopeType: "Apply to Type",
    scopeCategory: "Filter Category",
    roundingLabel: "Price Rounding",
    roundNone: "Exact (No rounding)",
    round05: "Nearest 0.05 / 5 minor",
    round50: "Nearest 0.50 / 50 minor",
    round100: "Nearest 1.00 / 100 minor",
    previewTitle: "Live Before → After Preview",
    matchingItems: "priced items matched",
    applyBulkBtn: "Apply Bulk Price Update",
    bulkSuccess: "Updated prices across {count} items (logged to Audit Trail).",
    emptyCatalog: "No catalog items match your current filter.",
  },
  fa: {
    title: "کالاها، خدمات و قیمت‌گذاری گروهی",
    subtitle:
      "مدیریت محصولات و خدمات، رهگیری اختیاری موجودی انبار، قیمت‌گذاری در اولین فروش و تغییر درصدی قیمت‌ها.",
    bulkAdjustBtn: "تغییر گروهی قیمت (%)",
    newItemBtn: "کالا / خدمت جدید",
    totalItems: "کل اقلام فعال",
    productsCount: "کالاها",
    servicesCount: "خدمات",
    unpricedCount: "بدون قیمت (آماده قیمت‌گذاری خودکار)",
    lowStockCount: "هشدار کمبود موجودی",
    filterAll: "همه",
    filterProducts: "کالاها",
    filterServices: "خدمات",
    filterUnpriced: "بدون قیمت",
    allCategories: "همه دسته‌بندی‌ها",
    searchPlaceholder: "جستجو با نام، کد کالا (SKU)، بارکد یا دسته‌بندی...",
    colItem: "شرح کالا و کد",
    colCategory: "دسته‌بندی",
    colTax: "قانون مالیات",
    colCost: "بهای تمام‌شده",
    colPrice: "قیمت فروش",
    colStock: "موجودی",
    colActions: "ویرایش",
    unpricedPill: "قیمت‌گذاری در اولین فروش",
    setPriceInline: "تعیین قیمت",
    serviceUntracked: "خدمت",
    untrackedStock: "بدون انبارداری",
    lowStockTag: "کم",
    save: "ذخیره",
    cancel: "انصراف",
    editItemTitle: "ویرایش کالا یا خدمت",
    createItemTitle: "افزودن کالا یا خدمت جدید",
    fieldType: "نوع قلم",
    typeProduct: "کالا (Product)",
    typeService: "خدمت (Service)",
    fieldName: "نام کالا یا خدمت",
    fieldSku: "کد کالا (SKU)",
    fieldBarcode: "بارکد",
    fieldCategory: "دسته‌بندی",
    fieldUnit: "واحد شمارش",
    fieldPrice: "قیمت فروش (۰ = تعیین خودکار در اولین فروش)",
    fieldCost: "قیمت خرید / تمام‌شده (برای ثبت سند بهای تمام‌شده)",
    fieldTaxRule: "نرخ مالیات",
    noTax: "معاف از مالیات (0%)",
    fieldTrackStock: "رهگیری موجودی انبار برای این کالا",
    fieldStockQty: "موجودی فعلی",
    fieldLowThreshold: "حد هشدار کمبود موجودی",
    fieldFavorite: "نمایش در برگزیده‌های صندوق (POS)",
    bulkModalTitle: "تعدیل گروهی قیمت‌ها بر اساس درصد",
    bulkModalSub:
      "قیمت کالاهای قیمت‌دار را به صورت درصدی همراه با گرد کردن هوشمند و ثبت در گزارش حسابرسی تغییر دهید.",
    presetsLabel: "درصدهای آماده",
    customPercent: "درصد دلخواه (%)",
    scopeType: "اعمال بر روی نوع",
    scopeCategory: "فیلتر دسته‌بندی",
    roundingLabel: "گرد کردن قیمت",
    roundNone: "دقیق (بدون گرد کردن)",
    round05: "نزدیک‌ترین ۵ واحد خرد",
    round50: "نزدیک‌ترین ۵۰ واحد خرد",
    round100: "نزدیک‌ترین ۱۰۰ واحد کامل",
    previewTitle: "پیش‌نمایش زنده قبل ← بعد",
    matchingItems: "قلم قیمت‌دار انتخاب شد",
    applyBulkBtn: "اعمال تغییر گروهی قیمت",
    bulkSuccess: "قیمت {count} قلم با موفقیت بروزرسانی و در گزارش حسابرسی ثبت شد.",
    emptyCatalog: "هیچ کالایی با فیلتر فعلی یافت نشد.",
  },
  ar: {
    title: "الكتالوج والمخزون والتسعير الجماعي",
    subtitle:
      "إدارة المنتجات والخدمات، تتبع المخزون الاختياري، التسعير التلقائي عند أول بيع، وتعديل الأسعار بنسبة مئوية.",
    bulkAdjustBtn: "تعديل الأسعار جماعياً (%)",
    newItemBtn: "عنصر جديد",
    totalItems: "إجمالي العناصر",
    productsCount: "المنتجات",
    servicesCount: "الخدمات",
    unpricedCount: "غير مسعّر (تسعير تلقائي)",
    lowStockCount: "تنبيهات نقص المخزون",
    filterAll: "الكل",
    filterProducts: "منتجات",
    filterServices: "خدمات",
    filterUnpriced: "غير مسعّر",
    allCategories: "كل الفئات",
    searchPlaceholder: "ابحث بالاسم أو SKU أو الباركود أو الفئة...",
    colItem: "العنصر والرمز",
    colCategory: "الفئة",
    colTax: "الضريبة",
    colCost: "التكلفة",
    colPrice: "سعر البيع",
    colStock: "المخزون",
    colActions: "تعديل",
    unpricedPill: "يُسعّر عند أول بيع",
    setPriceInline: "تحديد السعر",
    serviceUntracked: "خدمة",
    untrackedStock: "غير متتبع",
    lowStockTag: "منخفض",
    save: "حفظ",
    cancel: "إلغاء",
    editItemTitle: "تعديل العنصر",
    createItemTitle: "إضافة منتج أو خدمة جديدة",
    fieldType: "نوع العنصر",
    typeProduct: "منتج",
    typeService: "خدمة",
    fieldName: "اسم العنصر",
    fieldSku: "رمز SKU",
    fieldBarcode: "الباركود",
    fieldCategory: "الفئة",
    fieldUnit: "الوحدة",
    fieldPrice: "سعر البيع (0 = تسعير تلقائي عند أول بيع)",
    fieldCost: "تكلفة الوحدة (لقيد تكلفة البضاعة المباعة)",
    fieldTaxRule: "قاعدة الضريبة",
    noTax: "معفى من الضريبة (0%)",
    fieldTrackStock: "تتبع كمية المخزون",
    fieldStockQty: "الكمية الحالية",
    fieldLowThreshold: "حد تنبيه نقص المخزون",
    fieldFavorite: "تثبيت في مفضلة نقطة البيع",
    bulkModalTitle: "تعديل الأسعار الجماعي بالنسبة المئوية",
    bulkModalSub:
      "عدّل أسعار العناصر المسعّرة بنسبة مئوية مع تقريب ذكي وتسجيل في سجل التدقيق.",
    presetsLabel: "نسب سريعة",
    customPercent: "نسبة مخصصة (%)",
    scopeType: "تطبيق على النوع",
    scopeCategory: "تصفية الفئة",
    roundingLabel: "تقريب السعر",
    roundNone: "دقيق (بدون تقريب)",
    round05: "أقرب 0.05 / 5 وحدات",
    round50: "أقرب 0.50 / 50 وحدة",
    round100: "أقرب 1.00 / 100 وحدة",
    previewTitle: "معاينة مباشرة قبل ← بعد",
    matchingItems: "عنصر مسعّر مطابق",
    applyBulkBtn: "تطبيق التحديث الجماعي",
    bulkSuccess: "تم تحديث أسعار {count} عنصر وتسجيل العملية في سجل التدقيق.",
    emptyCatalog: "لا توجد عناصر مطابقة للبحث.",
  },
  es: {
    title: "Catálogo, Inventario y Precios Masivos",
    subtitle:
      "Productos, servicios, control opcional de stock, auto-precio en primera venta y ajuste masivo por %.",
    bulkAdjustBtn: "Ajuste Masivo %",
    newItemBtn: "Nuevo Artículo",
    totalItems: "Catálogo Activo",
    productsCount: "Productos",
    servicesCount: "Servicios",
    unpricedCount: "Sin Precio (Auto-Precio)",
    lowStockCount: "Stock Bajo",
    filterAll: "Todos",
    filterProducts: "Productos",
    filterServices: "Servicios",
    filterUnpriced: "Sin Precio",
    allCategories: "Todas las Categorías",
    searchPlaceholder: "Buscar por nombre, SKU, código de barras o categoría...",
    colItem: "Artículo y SKU",
    colCategory: "Categoría",
    colTax: "Impuesto",
    colCost: "Costo Unit.",
    colPrice: "Precio Venta",
    colStock: "Stock",
    colActions: "Editar",
    unpricedPill: "Auto-Precio en 1ª Venta",
    setPriceInline: "Fijar Precio",
    serviceUntracked: "Servicio",
    untrackedStock: "Sin stock",
    lowStockTag: "Bajo",
    save: "Guardar",
    cancel: "Cancelar",
    editItemTitle: "Editar Artículo",
    createItemTitle: "Nuevo Producto o Servicio",
    fieldType: "Tipo de Artículo",
    typeProduct: "Producto",
    typeService: "Servicio",
    fieldName: "Nombre del Artículo",
    fieldSku: "Código SKU",
    fieldBarcode: "Código de Barras",
    fieldCategory: "Categoría",
    fieldUnit: "Unidad (pcs, hora...)",
    fieldPrice: "Precio de Venta (0 = Auto-precio en primera venta)",
    fieldCost: "Costo Unitario (para asiento COGS)",
    fieldTaxRule: "Regla de Impuesto",
    noTax: "Exento (0%)",
    fieldTrackStock: "Controlar Cantidad en Stock",
    fieldStockQty: "Stock Actual",
    fieldLowThreshold: "Alerta de Stock Mínimo",
    fieldFavorite: "Destacar en Favoritos TPV",
    bulkModalTitle: "Ajustador Masivo de Precios (%)",
    bulkModalSub:
      "Ajusta artículos con precio activo por porcentaje con redondeo y registro de auditoría.",
    presetsLabel: "Porcentajes Rápidos",
    customPercent: "Porcentaje Personalizado (%)",
    scopeType: "Aplicar a Tipo",
    scopeCategory: "Categoría",
    roundingLabel: "Redondeo",
    roundNone: "Exacto (Sin redondeo)",
    round05: "Múltiplo de 0.05 / 5",
    round50: "Múltiplo de 0.50 / 50",
    round100: "Múltiplo de 1.00 / 100",
    previewTitle: "Vista Previa Antes → Después",
    matchingItems: "artículos con precio coinciden",
    applyBulkBtn: "Aplicar Ajuste Masivo",
    bulkSuccess: "Se actualizaron {count} artículos con registro en Auditoría.",
    emptyCatalog: "Ningún artículo coincide con el filtro actual.",
  },
} as const;

function computeAdjustedMinor(
  priceMinor: number,
  percent: number,
  roundTo: number
): number {
  const raw = Math.round(priceMinor * (1 + percent / 100));
  const clamped = Math.max(1, raw);
  if (roundTo > 1) {
    return Math.max(roundTo, Math.round(clamped / roundTo) * roundTo);
  }
  return clamped;
}

export default function CatalogPage() {
  const { locale, currency, fmtMoney } = useKasa();
  const copy = CATALOG_COPY[locale] ?? CATALOG_COPY.en;
  const currencyMeta = getCurrencyMeta(currency);

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [taxRules, setTaxRules] = useState<TaxRuleRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterTab, setFilterTab] = useState<FilterTab>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // Inline quick edits
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState<string>("");
  const [inlineStockId, setInlineStockId] = useState<string | null>(null);
  const [inlineStockVal, setInlineStockVal] = useState<string>("");

  // New / Edit Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [formType, setFormType] = useState<"PRODUCT" | "SERVICE">("PRODUCT");
  const [formName, setFormName] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formBarcode, setFormBarcode] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formUnit, setFormUnit] = useState("pcs");
  const [formPriceMajor, setFormPriceMajor] = useState("0");
  const [formCostMajor, setFormCostMajor] = useState("0");
  const [formTaxRuleId, setFormTaxRuleId] = useState("");
  const [formTrackStock, setFormTrackStock] = useState(false);
  const [formStockQty, setFormStockQty] = useState("0");
  const [formLowThreshold, setFormLowThreshold] = useState("5");
  const [formFavorite, setFormFavorite] = useState(false);

  // Bulk % Price Adjuster Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkPercent, setBulkPercent] = useState<number>(10);
  const [bulkType, setBulkType] = useState<"ALL" | "PRODUCT" | "SERVICE">("ALL");
  const [bulkCategory, setBulkCategory] = useState<string>("");
  const [bulkRoundTo, setBulkRoundTo] = useState<number>(0);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [itemsRes, wsRes] = await Promise.all([
        fetch("/api/items", { cache: "no-store" }),
        fetch("/api/workspace", { cache: "no-store" }),
      ]);
      if (itemsRes.ok) {
        const data = await itemsRes.json();
        setItems(Array.isArray(data.items) ? data.items : []);
      }
      if (wsRes.ok) {
        const wsData = await wsRes.json();
        setTaxRules(Array.isArray(wsData.taxRules) ? wsData.taxRules : []);
      }
    } catch (err) {
      console.error("Failed to fetch catalog:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (it.category && it.category.trim()) set.add(it.category.trim());
    }
    return Array.from(set).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filterTab === "PRODUCT" && it.type !== "PRODUCT") return false;
      if (filterTab === "SERVICE" && it.type !== "SERVICE") return false;
      if (filterTab === "UNPRICED" && it.priceMinor > 0) return false;
      if (categoryFilter !== "ALL" && (it.category ?? "") !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        (it.sku ?? "").toLowerCase().includes(q) ||
        (it.barcode ?? "").toLowerCase().includes(q) ||
        (it.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, filterTab, categoryFilter, search]);

  const stats = useMemo(() => {
    const products = items.filter((i) => i.type === "PRODUCT").length;
    const services = items.filter((i) => i.type === "SERVICE").length;
    const unpriced = items.filter((i) => i.priceMinor === 0).length;
    const lowStock = items.filter(
      (i) => i.trackStock && i.stockQty <= (i.lowStockThreshold ?? 5)
    ).length;
    return { total: items.length, products, services, unpriced, lowStock };
  }, [items]);

  // Bulk preview items
  const bulkPreviewRows = useMemo(() => {
    return items
      .filter((it) => {
        if (it.priceMinor <= 0) return false;
        if (bulkType !== "ALL" && it.type !== bulkType) return false;
        if (bulkCategory && (it.category ?? "") !== bulkCategory) return false;
        return true;
      })
      .map((it) => {
        const afterMinor = computeAdjustedMinor(
          it.priceMinor,
          bulkPercent,
          bulkRoundTo
        );
        return {
          id: it.id,
          name: it.name,
          sku: it.sku,
          beforeMinor: it.priceMinor,
          afterMinor,
          deltaMinor: afterMinor - it.priceMinor,
        };
      });
  }, [items, bulkType, bulkCategory, bulkPercent, bulkRoundTo]);

  const handleToggleFavorite = async (item: CatalogItem) => {
    const nextFav = !item.isFavorite;
    setItems((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, isFavorite: nextFav } : p))
    );
    await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: nextFav }),
    });
  };

  const handleSaveInlinePrice = async (item: CatalogItem) => {
    const parsed = Number.parseFloat(inlinePriceVal);
    const priceMinor = Number.isFinite(parsed) && parsed >= 0 ? toMinor(parsed, currency) : 0;
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priceMinor }),
    });
    if (res.ok) {
      setInlinePriceId(null);
      await fetchCatalog();
    }
  };

  const handleSaveInlineStock = async (item: CatalogItem, nextQty?: number) => {
    const parsed =
      typeof nextQty === "number" ? nextQty : Number.parseFloat(inlineStockVal);
    const stockQty = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockQty }),
    });
    if (res.ok) {
      setInlineStockId(null);
      await fetchCatalog();
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormType("PRODUCT");
    setFormName("");
    setFormSku("");
    setFormBarcode("");
    setFormCategory(categories[0] ?? "General");
    setFormUnit("pcs");
    setFormPriceMajor("0");
    setFormCostMajor("0");
    const defaultTax = taxRules.find((t) => t.isDefault);
    setFormTaxRuleId(defaultTax?.id ?? "");
    setFormTrackStock(true);
    setFormStockQty("10");
    setFormLowThreshold("5");
    setFormFavorite(false);
    setItemModalOpen(true);
  };

  const openEditModal = (item: CatalogItem) => {
    setEditingItem(item);
    setFormType(item.type === "SERVICE" ? "SERVICE" : "PRODUCT");
    setFormName(item.name);
    setFormSku(item.sku ?? "");
    setFormBarcode(item.barcode ?? "");
    setFormCategory(item.category ?? "");
    setFormUnit(item.unit || "pcs");
    setFormPriceMajor(String(fromMinor(item.priceMinor, currency)));
    setFormCostMajor(String(fromMinor(item.costMinor, currency)));
    setFormTaxRuleId(item.taxRuleId ?? "");
    setFormTrackStock(item.trackStock);
    setFormStockQty(String(item.stockQty));
    setFormLowThreshold(String(item.lowStockThreshold ?? 5));
    setFormFavorite(item.isFavorite);
    setItemModalOpen(true);
  };

  const handleSaveItemModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSavingItem(true);
    try {
      const payload = {
        type: formType,
        name: formName.trim(),
        sku: formSku.trim() || null,
        barcode: formBarcode.trim() || null,
        category: formCategory.trim() || null,
        unit: formUnit.trim() || "pcs",
        priceMinor: toMinor(Number.parseFloat(formPriceMajor) || 0, currency),
        costMinor: toMinor(Number.parseFloat(formCostMajor) || 0, currency),
        taxRuleId: formTaxRuleId || null,
        trackStock: formType === "SERVICE" ? false : formTrackStock,
        stockQty:
          formType === "SERVICE" || !formTrackStock
            ? 0
            : Math.max(0, Number.parseFloat(formStockQty) || 0),
        lowStockThreshold: Math.max(0, Number.parseFloat(formLowThreshold) || 5),
        isFavorite: formFavorite,
      };

      const url = editingItem ? `/api/items/${editingItem.id}` : "/api/items";
      const method = editingItem ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setItemModalOpen(false);
        await fetchCatalog();
      }
    } finally {
      setSavingItem(false);
    }
  };

  const handleApplyBulkAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(bulkPercent) || bulkPercent === 0) return;
    setBulkSubmitting(true);
    try {
      const res = await fetch("/api/items/bulk-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          percent: bulkPercent,
          type: bulkType,
          ...(bulkCategory ? { category: bulkCategory } : {}),
          ...(bulkRoundTo > 0 ? { roundTo: bulkRoundTo } : {}),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const count = json.updatedCount ?? bulkPreviewRows.length;
        setBannerMsg(copy.bulkSuccess.replace("{count}", String(count)));
        setBulkOpen(false);
        await fetchCatalog();
      }
    } finally {
      setBulkSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-start">
          <h1 className="text-2xl font-semibold tracking-tight text-kasa-fg">
            {copy.title}
          </h1>
          <p className="text-sm text-kasa-muted">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-3.5 py-2 text-xs font-semibold text-kasa-fg shadow-kasa-card transition hover:border-kasa-accent hover:bg-kasa-panel"
          >
            <Percent className="h-3.5 w-3.5 text-kasa-accent" />
            <span>{copy.bulkAdjustBtn}</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{copy.newItemBtn}</span>
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="flex items-center justify-between rounded-xl border border-kasa-accent/35 bg-kasa-accent/10 px-4 py-3 text-xs font-medium text-kasa-accent">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            <span>{bannerMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="rounded p-1 hover:bg-kasa-accent/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="kasa-card p-4 text-start">
          <div className="text-xs text-kasa-muted">{copy.totalItems}</div>
          <div className="mt-1 text-2xl font-bold text-kasa-fg tabular-nums">
            {stats.total}
          </div>
          <div className="mt-0.5 text-[11px] text-kasa-muted">
            {stats.products} {copy.productsCount} · {stats.services}{" "}
            {copy.servicesCount}
          </div>
        </div>

        <div className="kasa-card p-4 text-start">
          <div className="text-xs text-kasa-muted">{copy.unpricedCount}</div>
          <div className="mt-1 text-2xl font-bold text-kasa-info tabular-nums">
            {stats.unpriced}
          </div>
          <div className="mt-0.5 text-[11px] text-kasa-muted">
            {copy.unpricedPill}
          </div>
        </div>

        <div className="kasa-card p-4 text-start">
          <div className="text-xs text-kasa-muted">{copy.lowStockCount}</div>
          <div className="mt-1 text-2xl font-bold text-kasa-warning tabular-nums">
            {stats.lowStock}
          </div>
          <div className="mt-0.5 text-[11px] text-kasa-muted">
            Tracked inventory items
          </div>
        </div>

        <div className="kasa-card p-4 text-start">
          <div className="text-xs text-kasa-muted">{copy.colTax}</div>
          <div className="mt-1 text-2xl font-bold text-kasa-fg tabular-nums">
            {taxRules.length}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-kasa-muted">
            {taxRules.map((r) => `${r.rate}%`).join(" · ") || "0%"}
          </div>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "ALL", label: copy.filterAll, count: stats.total },
              { id: "PRODUCT", label: copy.filterProducts, count: stats.products },
              { id: "SERVICE", label: copy.filterServices, count: stats.services },
              { id: "UNPRICED", label: copy.filterUnpriced, count: stats.unpriced },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filterTab === tab.id
                  ? "bg-kasa-fg text-kasa-canvas shadow-sm"
                  : "border border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded-full bg-kasa-panel/40 px-1.5 py-0.2 text-[10px] tabular-nums">
                {tab.count}
              </span>
            </button>
          ))}

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-medium text-kasa-fg focus:border-kasa-accent focus:outline-none"
          >
            <option value="ALL">{copy.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kasa-subtle" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="w-full rounded-lg border border-kasa-border bg-kasa-surface py-1.5 ps-9 pe-3 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
          />
        </div>
      </div>

      {/* Catalog Table */}
      <div className="kasa-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-xs text-kasa-muted">
            <RefreshCw className="h-4 w-4 animate-spin text-kasa-accent" />
            <span>Loading catalog...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-kasa-muted">
            {copy.emptyCatalog}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-kasa-border bg-kasa-panel/60 text-kasa-muted">
                  <th className="px-4 py-3 text-start font-semibold">{copy.colItem}</th>
                  <th className="px-4 py-3 text-start font-semibold">{copy.colCategory}</th>
                  <th className="px-4 py-3 text-start font-semibold">{copy.colTax}</th>
                  <th className="px-4 py-3 text-end font-semibold">{copy.colCost}</th>
                  <th className="px-4 py-3 text-end font-semibold">{copy.colPrice}</th>
                  <th className="px-4 py-3 text-end font-semibold">{copy.colStock}</th>
                  <th className="px-4 py-3 text-end font-semibold">{copy.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kasa-border">
                {filteredItems.map((item) => {
                  const isLow =
                    item.trackStock &&
                    item.stockQty <= (item.lowStockThreshold ?? 5);
                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-kasa-panel/35"
                    >
                      <td className="px-4 py-3 text-start">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleFavorite(item)}
                            className={`rounded p-1 transition ${
                              item.isFavorite
                                ? "text-kasa-warning"
                                : "text-kasa-subtle hover:text-kasa-fg"
                            }`}
                            title={copy.fieldFavorite}
                          >
                            <Star
                              className="h-3.5 w-3.5"
                              fill={item.isFavorite ? "currentColor" : "none"}
                            />
                          </button>
                          <div>
                            <div className="flex items-center gap-1.5 font-semibold text-kasa-fg">
                              {item.type === "SERVICE" ? (
                                <Wrench className="h-3 w-3 text-kasa-ledger" />
                              ) : (
                                <Package className="h-3 w-3 text-kasa-accent" />
                              )}
                              <span>{item.name}</span>
                            </div>
                            <div className="text-[11px] font-mono text-kasa-muted">
                              {item.sku || "—"}
                              {item.barcode ? ` · ${item.barcode}` : ""} ·{" "}
                              {item.unit}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-start">
                        {item.category ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[11px] text-kasa-fg">
                            <Tag className="h-2.5 w-2.5 text-kasa-subtle" />
                            {item.category}
                          </span>
                        ) : (
                          <span className="text-kasa-subtle">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-start text-kasa-muted">
                        {item.taxRule
                          ? `${item.taxRule.name} (${item.taxRule.rate}%)`
                          : copy.noTax}
                      </td>

                      <td className="px-4 py-3 text-end text-kasa-muted tabular-nums">
                        {item.costMinor > 0 ? fmtMoney(item.costMinor) : "—"}
                      </td>

                      {/* Inline Quick Price Edit */}
                      <td className="px-4 py-3 text-end">
                        {inlinePriceId === item.id ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                              min="0"
                              value={inlinePriceVal}
                              onChange={(e) => setInlinePriceVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void handleSaveInlinePrice(item);
                                if (e.key === "Escape") setInlinePriceId(null);
                              }}
                              autoFocus
                              className="w-24 rounded border border-kasa-accent bg-kasa-surface px-2 py-1 text-end text-xs font-semibold text-kasa-fg tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleSaveInlinePrice(item)}
                              className="rounded bg-kasa-accent p-1 text-white"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setInlinePriceId(null)}
                              className="rounded bg-kasa-panel p-1 text-kasa-muted"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : item.priceMinor === 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setInlinePriceId(item.id);
                              setInlinePriceVal("");
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-kasa-warning/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-warning transition hover:bg-kasa-warning/25"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>{copy.unpricedPill}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setInlinePriceId(item.id);
                              setInlinePriceVal(
                                String(fromMinor(item.priceMinor, currency))
                              );
                            }}
                            className="group inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-kasa-fg tabular-nums hover:bg-kasa-panel"
                          >
                            <span>{fmtMoney(item.priceMinor)}</span>
                            <Edit3 className="h-3 w-3 text-kasa-subtle opacity-0 transition group-hover:opacity-100" />
                          </button>
                        )}
                      </td>

                      {/* Optional Stock Quick Edit */}
                      <td className="px-4 py-3 text-end">
                        {item.type === "SERVICE" ? (
                          <span className="text-[11px] text-kasa-subtle">
                            {copy.serviceUntracked}
                          </span>
                        ) : !item.trackStock ? (
                          <span className="text-[11px] text-kasa-subtle">
                            {copy.untrackedStock}
                          </span>
                        ) : inlineStockId === item.id ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={inlineStockVal}
                              onChange={(e) => setInlineStockVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void handleSaveInlineStock(item);
                                if (e.key === "Escape") setInlineStockId(null);
                              }}
                              autoFocus
                              className="w-20 rounded border border-kasa-accent bg-kasa-surface px-2 py-1 text-end text-xs font-semibold text-kasa-fg tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleSaveInlineStock(item)}
                              className="rounded bg-kasa-accent p-1 text-white"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleSaveInlineStock(
                                  item,
                                  Math.max(0, item.stockQty - 1)
                                )
                              }
                              className="h-5 w-5 rounded border border-kasa-border bg-kasa-panel text-xs font-bold text-kasa-muted hover:text-kasa-fg"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInlineStockId(item.id);
                                setInlineStockVal(String(item.stockQty));
                              }}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                                isLow
                                  ? "bg-kasa-danger/15 text-kasa-danger"
                                  : "bg-kasa-accent/15 text-kasa-accent"
                              }`}
                            >
                              {item.stockQty} {item.unit}
                              {isLow ? ` (${copy.lowStockTag})` : ""}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleSaveInlineStock(item, item.stockQty + 1)
                              }
                              className="h-5 w-5 rounded border border-kasa-border bg-kasa-panel text-xs font-bold text-kasa-muted hover:text-kasa-fg"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1 text-[11px] font-medium text-kasa-fg transition hover:bg-kasa-panel"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>{copy.colActions}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ============================================================================
         NEW / EDIT ITEM MODAL
         ============================================================================ */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="kasa-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-kasa-elevated">
            <div className="flex items-center justify-between border-b border-kasa-border pb-3">
              <h2 className="text-base font-semibold text-kasa-fg">
                {editingItem ? copy.editItemTitle : copy.createItemTitle}
              </h2>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="rounded-lg p-1 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItemModal} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldType}
                  </label>
                  <select
                    value={formType}
                    onChange={(e) =>
                      setFormType(e.target.value as "PRODUCT" | "SERVICE")
                    }
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  >
                    <option value="PRODUCT">{copy.typeProduct}</option>
                    <option value="SERVICE">{copy.typeService}</option>
                  </select>
                </div>

                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldCategory}
                  </label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Workspace Gear, Coffee Bar..."
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  />
                </div>
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldName} *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldSku}
                  </label>
                  <input
                    type="text"
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-mono text-kasa-fg"
                  />
                </div>
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldBarcode}
                  </label>
                  <input
                    type="text"
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-mono text-kasa-fg"
                  />
                </div>
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldUnit}
                  </label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldPrice} ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                    value={formPriceMajor}
                    onChange={(e) => setFormPriceMajor(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-semibold text-kasa-fg tabular-nums"
                  />
                </div>
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldCost} ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                    value={formCostMajor}
                    onChange={(e) => setFormCostMajor(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg tabular-nums"
                  />
                </div>
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldTaxRule}
                </label>
                <select
                  value={formTaxRuleId}
                  onChange={(e) => setFormTaxRuleId(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                >
                  <option value="">{copy.noTax}</option>
                  {taxRules.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} ({tr.rate}%)
                    </option>
                  ))}
                </select>
              </div>

              {formType === "PRODUCT" && (
                <div className="rounded-xl border border-kasa-border bg-kasa-panel/60 p-3.5 space-y-3">
                  <label className="flex items-center gap-2 font-medium text-kasa-fg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formTrackStock}
                      onChange={(e) => setFormTrackStock(e.target.checked)}
                      className="rounded border-kasa-border text-kasa-accent"
                    />
                    <span>{copy.fieldTrackStock}</span>
                  </label>

                  {formTrackStock && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="text-start">
                        <label className="mb-1 block text-kasa-muted">
                          {copy.fieldStockQty}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={formStockQty}
                          onChange={(e) => setFormStockQty(e.target.value)}
                          className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-kasa-fg tabular-nums"
                        />
                      </div>
                      <div className="text-start">
                        <label className="mb-1 block text-kasa-muted">
                          {copy.fieldLowThreshold}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={formLowThreshold}
                          onChange={(e) => setFormLowThreshold(e.target.value)}
                          className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-kasa-fg tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 font-medium text-kasa-fg cursor-pointer">
                <input
                  type="checkbox"
                  checked={formFavorite}
                  onChange={(e) => setFormFavorite(e.target.checked)}
                  className="rounded border-kasa-border text-kasa-accent"
                />
                <span>{copy.fieldFavorite}</span>
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-kasa-border pt-4">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="rounded-lg border border-kasa-border bg-kasa-surface px-4 py-2 font-medium text-kasa-muted hover:text-kasa-fg"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="rounded-lg bg-kasa-accent px-4 py-2 font-semibold text-white hover:bg-kasa-accent-hover disabled:opacity-50"
                >
                  {copy.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================
         BULK % PRICE ADJUSTER MODAL
         ============================================================================ */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="kasa-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 shadow-kasa-elevated">
            <div className="flex items-start justify-between gap-3 border-b border-kasa-border pb-3">
              <div className="text-start">
                <h2 className="text-base font-semibold text-kasa-fg">
                  {copy.bulkModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-kasa-muted">
                  {copy.bulkModalSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded-lg p-1 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApplyBulkAdjust} className="mt-4 space-y-4 text-xs">
              <div className="text-start">
                <label className="mb-1.5 block font-medium text-kasa-muted">
                  {copy.presetsLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {[5, 10, 15, -10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setBulkPercent(pct)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-bold tabular-nums transition ${
                        bulkPercent === pct
                          ? "bg-kasa-accent text-white shadow-sm"
                          : "border border-kasa-border bg-kasa-panel text-kasa-fg hover:border-kasa-accent"
                      }`}
                    >
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 ms-auto">
                    <span className="text-kasa-muted">{copy.customPercent}:</span>
                    <input
                      type="number"
                      step="0.5"
                      min="-90"
                      max="500"
                      value={bulkPercent}
                      onChange={(e) =>
                        setBulkPercent(Number.parseFloat(e.target.value) || 0)
                      }
                      className="w-24 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-end font-bold text-kasa-fg tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.scopeType}
                  </label>
                  <select
                    value={bulkType}
                    onChange={(e) =>
                      setBulkType(e.target.value as "ALL" | "PRODUCT" | "SERVICE")
                    }
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  >
                    <option value="ALL">{copy.filterAll}</option>
                    <option value="PRODUCT">{copy.filterProducts}</option>
                    <option value="SERVICE">{copy.filterServices}</option>
                  </select>
                </div>

                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.scopeCategory}
                  </label>
                  <select
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  >
                    <option value="">{copy.allCategories}</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.roundingLabel}
                  </label>
                  <select
                    value={bulkRoundTo}
                    onChange={(e) => setBulkRoundTo(Number(e.target.value))}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  >
                    <option value={0}>{copy.roundNone}</option>
                    <option value={5}>{copy.round05}</option>
                    <option value={50}>{copy.round50}</option>
                    <option value={100}>{copy.round100}</option>
                  </select>
                </div>
              </div>

              {/* Live Before -> After Preview */}
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/50 overflow-hidden">
                <div className="flex items-center justify-between border-b border-kasa-border px-4 py-2.5">
                  <span className="font-semibold text-kasa-fg">
                    {copy.previewTitle}
                  </span>
                  <span className="text-[11px] font-medium text-kasa-accent tabular-nums">
                    {bulkPreviewRows.length} {copy.matchingItems}
                  </span>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-kasa-border">
                  {bulkPreviewRows.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 p-6 text-kasa-muted">
                      <AlertCircle className="h-4 w-4" />
                      <span>{copy.emptyCatalog}</span>
                    </div>
                  ) : (
                    bulkPreviewRows.map((row) => (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-2 px-4 py-2"
                      >
                        <div className="min-w-0 text-start">
                          <div className="truncate font-medium text-kasa-fg">
                            {row.name}
                          </div>
                          {row.sku && (
                            <div className="font-mono text-[10px] text-kasa-muted">
                              {row.sku}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums">
                          <span className="text-kasa-muted line-through">
                            {fmtMoney(row.beforeMinor)}
                          </span>
                          <ArrowRight className="h-3 w-3 text-kasa-subtle" />
                          <span className="font-bold text-kasa-accent">
                            {fmtMoney(row.afterMinor)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-kasa-border pt-4">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="rounded-lg border border-kasa-border bg-kasa-surface px-4 py-2 font-medium text-kasa-muted hover:text-kasa-fg"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={
                    bulkSubmitting ||
                    bulkPreviewRows.length === 0 ||
                    bulkPercent === 0
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-2 font-semibold text-white hover:bg-kasa-accent-hover disabled:opacity-50"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{copy.applyBulkBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
