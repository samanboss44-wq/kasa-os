"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  Barcode,
  CheckCircle2,
  Coins,
  Command,
  CreditCard,
  ExternalLink,
  FileText,
  Minus,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  Repeat,
  Scale,
  Search,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import {
  calculateDocument,
  fromMinor,
  getCurrencyMeta,
  toMinor,
  type CurrencyCode,
} from "@/lib/money";
import type { LocaleCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface TaxRuleDto {
  id: string;
  name: string;
  rate: number;
}

interface CatalogItemDto {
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
  taxRule?: TaxRuleDto | null;
}

interface ContactDto {
  id: string;
  type: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  balanceMinor: number;
  loyaltyPoints: number;
}

interface CartLine {
  uid: string;
  itemId: string | null;
  title: string;
  sku: string | null;
  unit: string;
  qty: number;
  unitPriceMinor: number;
  unitCostMinor: number;
  trackStock: boolean;
  taxRate: number;
  isFirstSaleAutoPrice: boolean;
}

interface HeldTicket {
  id: string;
  label: string;
  createdAt: string;
  lines: CartLine[];
  contactId: string;
  customerName: string;
  discountMode: "PERCENT" | "AMOUNT";
  discountInput: string;
  notes: string;
}

interface CreatedDocSummary {
  id: string;
  number: string;
  docType: string;
  status: string;
  totalMinor: number;
  currency: string;
  publicToken: string;
  autoPricedCount: number;
}

const HELD_STORAGE_KEY = "kasa_pos_held_v1";
const STAGED_SESSION_KEY = "kasa_pos_staged_v1";

const POS_STRINGS: Record<
  LocaleCode,
  Record<string, string>
> = {
  en: {
    title: "Flow Register",
    subtitle: "High-speed tactile POS, multi-cart park & live double-entry",
    searchPlaceholder: "Scan barcode or type 2*Espresso, SKU + Enter...",
    customLine: "Custom Item",
    allCategories: "All Items",
    favorites: "Favorites",
    autoPriceBadge: "Auto-Price on First Sale",
    autoPriceHint: "Enter first-sale unit price — saves to catalog automatically",
    inStock: "in stock",
    lowStock: "low",
    outOfStock: "out",
    currentTicket: "Active Ticket",
    holdTicket: "Hold Ticket",
    heldTickets: "Held Tickets",
    noHeldTickets: "No parked tickets yet",
    restore: "Recall",
    clearCart: "Clear",
    customerLabel: "Customer / Account",
    walkInCustomer: "Walk-in Customer",
    customCustomerPlaceholder: "Optional walk-in name...",
    loyaltyPts: "pts",
    balanceLabel: "Balance",
    emptyTicketTitle: "Register ticket is ready",
    emptyTicketHint:
      "Tap any item card, scan a barcode, type 2*Latte + Enter, or press Ctrl+K for OmniBar.",
    qty: "Qty",
    unitPrice: "Unit Price",
    orderDiscount: "Order Discount",
    notesPlaceholder: "Receipt or invoice note...",
    addNote: "Add Note",
    subtotal: "Subtotal",
    discount: "Discount",
    tax: "Tax",
    total: "Total Due",
    doubleEntryTitle: "Live Double-Entry Preview",
    drCashAr: "Dr Cash / Bank / AR",
    crRevenue: "Cr Sales Revenue",
    crTaxPayable: "Cr Tax Payable",
    cogsNote: "Inventory COGS",
    payCard: "Card",
    payCash: "Cash",
    onAccount: "On Account (Credit)",
    saveQuote: "Save Quote",
    recurringMonthly: "Recurring Monthly",
    openClientPortal: "Open Public Client Portal",
    viewPrintInvoice: "View / Print Invoice",
    autoPricedSaved: "catalog item(s) auto-priced for future sales",
    zeroPriceError:
      "Please enter a unit price greater than 0 for unpriced items before completing checkout.",
    creditCustomerNote: "Walk-in Credit Account",
    stagedLoaded: "Loaded staged order into Flow Register",
    copiedDocLoaded: "Duplicated document lines into Flow Register",
    ticketHeld: "Ticket parked to Held Tickets",
    loadingCatalog: "Loading catalog & register...",
  },
  fa: {
    title: "صندوق فروش سریع",
    subtitle: "ثبت لمسی پرسرعت، پارک چندسبد و پیش‌نمایش سند حسابداری دوطرفه",
    searchPlaceholder: "اسکن بارکد یا تایپ 2*Espresso و کلید Enter...",
    customLine: "آیتم دلخواه",
    allCategories: "همه کالاها",
    favorites: "منتخب‌ها",
    autoPriceBadge: "قیمت‌گذاری خودکار در اولین فروش",
    autoPriceHint: "قیمت واحد را وارد کنید — خودکار در کاتالوگ ذخیره می‌شود",
    inStock: "موجود",
    lowStock: "رو به اتمام",
    outOfStock: "ناموجود",
    currentTicket: "فاکتور جاری",
    holdTicket: "پارک فاکتور",
    heldTickets: "فاکتورهای پارک‌شده",
    noHeldTickets: "فاکتور پارک‌شده‌ای وجود ندارد",
    restore: "فراخوانی",
    clearCart: "پاک کردن",
    customerLabel: "مشتری / طرف‌حساب",
    walkInCustomer: "مشتری حضوری",
    customCustomerPlaceholder: "نام مشتری حضوری (اختیاری)...",
    loyaltyPts: "امتیاز",
    balanceLabel: "مانده حساب",
    emptyTicketTitle: "صندوق آماده ثبت فروش است",
    emptyTicketHint:
      "روی کارت کالا بزنید، بارکد اسکن کنید، عبارت 2*Latte را با Enter بزنید یا Ctrl+K را فشار دهید.",
    qty: "تعداد",
    unitPrice: "قیمت واحد",
    orderDiscount: "تخفیف کل فاکتور",
    notesPlaceholder: "توضیحات فاکتور یا رسید...",
    addNote: "افزودن توضیح",
    subtotal: "جمع اقلام",
    discount: "تخفیف",
    tax: "مالیات",
    total: "مبلغ قابل پرداخت",
    doubleEntryTitle: "پیش‌نمایش زنده سند حسابداری دوطرفه",
    drCashAr: "بدهکار: صندوق / بانک / مطالبات",
    crRevenue: "بستانکار: درآمد فروش",
    crTaxPayable: "بستانکار: مالیات پرداختنی",
    cogsNote: "بهای تمام‌شده (COGS)",
    payCard: "کارت‌خوان",
    payCash: "نقدی",
    onAccount: "نسیه (به حساب مشتری)",
    saveQuote: "ذخیره پیش‌فاکتور",
    recurringMonthly: "فاکتور دوره‌ای ماهانه",
    openClientPortal: "باز کردن پورتال عمومی مشتری",
    viewPrintInvoice: "مشاهده / چاپ فاکتور",
    autoPricedSaved: "کالای بدون قیمت به‌طور خودکار در کاتالوگ قیمت‌گذاری شد",
    zeroPriceError:
      "لطفاً پیش از ثبت نهایی، قیمت واحد کالاهای بدون قیمت را وارد کنید.",
    creditCustomerNote: "مشتری نسیه حضوری",
    stagedLoaded: "سفارش آماده در صندوق بارگذاری شد",
    copiedDocLoaded: "اقلام سند در صندوق کپی شد",
    ticketHeld: "فاکتور جاری پارک شد",
    loadingCatalog: "در حال بارگذاری کاتالوگ و صندوق...",
  },
  ar: {
    title: "سجل البيع السريع",
    subtitle: "نقطة بيع تفاعلية، تعليق التذاكر ومعاينة القيد المزدوج المباشرة",
    searchPlaceholder: "امسح الباركود أو اكتب 2*Espresso ثم Enter...",
    customLine: "عنصر مخصص",
    allCategories: "كل العناصر",
    favorites: "المفضلة",
    autoPriceBadge: "تسعير تلقائي عند أول بيع",
    autoPriceHint: "أدخل سعر الوحدة — سيُحفظ في الكتالوج تلقائياً",
    inStock: "متوفر",
    lowStock: "مخزون منخفض",
    outOfStock: "غير متوفر",
    currentTicket: "التذكرة الحالية",
    holdTicket: "تعليق التذكرة",
    heldTickets: "التذاكر المعلقة",
    noHeldTickets: "لا توجد تذاكر معلقة",
    restore: "استرجاع",
    clearCart: "مسح",
    customerLabel: "العميل / الحساب",
    walkInCustomer: "عميل مباشر",
    customCustomerPlaceholder: "اسم العميل (اختياري)...",
    loyaltyPts: "نقطة",
    balanceLabel: "الرصيد",
    emptyTicketTitle: "تذكرة البيع جاهزة",
    emptyTicketHint:
      "اضغط على بطاقة منتج، امسح باركود، اكتب 2*Latte + Enter، أو اضغط Ctrl+K.",
    qty: "الكمية",
    unitPrice: "سعر الوحدة",
    orderDiscount: "خصم الطلب",
    notesPlaceholder: "ملاحظة على الفاتورة أو الإيصال...",
    addNote: "إضافة ملاحظة",
    subtotal: "المجموع الفرعي",
    discount: "الخصم",
    tax: "الضريبة",
    total: "الإجمالي المستحق",
    doubleEntryTitle: "معاينة القيد المحاسبي المزدوج",
    drCashAr: "مدين: النقد / البنك / الذمم",
    crRevenue: "دائن: إيرادات المبيعات",
    crTaxPayable: "دائن: ضريبة مستحقة",
    cogsNote: "تكلفة البضاعة المباعة",
    payCard: "بطاقة",
    payCash: "نقداً",
    onAccount: "على الحساب (آجل)",
    saveQuote: "حفظ عرض سعر",
    recurringMonthly: "فاتورة شهرية متكررة",
    openClientPortal: "فتح بوابة العميل العامة",
    viewPrintInvoice: "عرض / طباعة الفاتورة",
    autoPricedSaved: "عنصر تم حفظ سعره تلقائياً للمبيعات القادمة",
    zeroPriceError:
      "يرجى إدخال سعر وحدة أكبر من صفر للعناصر غير المسعرة قبل إتمام العملية.",
    creditCustomerNote: "عميل آجل",
    stagedLoaded: "تم تحميل الطلب المُجهز في نقطة البيع",
    copiedDocLoaded: "تم نسخ بنود المستند إلى نقطة البيع",
    ticketHeld: "تم تعليق التذكرة بنجاح",
    loadingCatalog: "جاري تحميل الكتالوج ونقطة البيع...",
  },
  es: {
    title: "Caja TPV Flow",
    subtitle: "TPV táctil de alta velocidad, tickets en espera y partida doble en vivo",
    searchPlaceholder: "Escanea código o escribe 2*Espresso + Enter...",
    customLine: "Línea Manual",
    allCategories: "Todos",
    favorites: "Favoritos",
    autoPriceBadge: "Auto-Precio en 1ª Venta",
    autoPriceHint: "Ingresa precio unitario — se guardará en el catálogo",
    inStock: "en stock",
    lowStock: "bajo",
    outOfStock: "agotado",
    currentTicket: "Ticket Activo",
    holdTicket: "Aparcar Ticket",
    heldTickets: "En Espera",
    noHeldTickets: "Sin tickets aparcados",
    restore: "Recuperar",
    clearCart: "Vaciar",
    customerLabel: "Cliente / Cuenta",
    walkInCustomer: "Cliente de Mostrador",
    customCustomerPlaceholder: "Nombre opcional del cliente...",
    loyaltyPts: "pts",
    balanceLabel: "Saldo",
    emptyTicketTitle: "Caja lista para cobrar",
    emptyTicketHint:
      "Toca un artículo, escanea un código, escribe 2*Latte + Enter o pulsa Ctrl+K.",
    qty: "Cant.",
    unitPrice: "Precio Unit.",
    orderDiscount: "Descuento Global",
    notesPlaceholder: "Nota para factura o recibo...",
    addNote: "Añadir Nota",
    subtotal: "Subtotal",
    discount: "Descuento",
    tax: "Impuestos",
    total: "Total a Cobrar",
    doubleEntryTitle: "Vista Previa de Partida Doble",
    drCashAr: "Debe: Caja / Banco / Clientes",
    crRevenue: "Haber: Ingresos por Ventas",
    crTaxPayable: "Haber: Impuestos por Pagar",
    cogsNote: "Costo de Ventas (COGS)",
    payCard: "Tarjeta",
    payCash: "Efectivo",
    onAccount: "A Crédito (Cuenta)",
    saveQuote: "Guardar Presupuesto",
    recurringMonthly: "Recurrente Mensual",
    openClientPortal: "Abrir Portal Público del Cliente",
    viewPrintInvoice: "Ver / Imprimir Factura",
    autoPricedSaved: "artículo(s) auto-preciados en el catálogo",
    zeroPriceError:
      "Introduce un precio unitario mayor a 0 en los artículos sin precio antes de cobrar.",
    creditCustomerNote: "Cliente a Crédito",
    stagedLoaded: "Pedido preparado cargado en Caja TPV",
    copiedDocLoaded: "Documento duplicado en Caja TPV",
    ticketHeld: "Ticket guardado en espera",
    loadingCatalog: "Cargando catálogo y caja...",
  },
};

function makeUid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseQuickSearchSyntax(raw: string): {
  explicitQty: number | null;
  query: string;
  unitPriceMajor?: number;
} {
  let text = raw.trim();
  let unitPriceMajor: number | undefined;
  const priceMatch = text.match(/^(.*?)\s*(?:=|\$)\s*(\d+(?:\.\d+)?)\s*$/);
  if (priceMatch && priceMatch[1].trim()) {
    text = priceMatch[1].trim();
    unitPriceMajor = Number.parseFloat(priceMatch[2]);
  }

  const multMatch = text.match(/^(\d+(?:\.\d+)?)\s*[xX*×]\s*(.+)$/);
  if (multMatch) {
    const qty = Number.parseFloat(multMatch[1]);
    const query = multMatch[2].trim();
    if (qty > 0 && query) {
      return { explicitQty: qty, query, unitPriceMajor };
    }
  }

  return { explicitQty: null, query: text, unitPriceMajor };
}

function PosRegisterInner() {
  const { locale, lens, currency, setOmniOpen, fmtMoney } = useKasa();
  const searchParams = useSearchParams();
  const copyFromId = searchParams.get("copyFrom");

  const s = POS_STRINGS[locale] ?? POS_STRINGS.en;
  const currencyMeta = getCurrencyMeta(currency);

  const [items, setItems] = useState<CatalogItemDto[]>([]);
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [quickMultiplier, setQuickMultiplier] = useState<number>(1);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedContactId, setSelectedContactId] = useState<string>("");
  const [customCustomerName, setCustomCustomerName] = useState<string>("");
  const [discountMode, setDiscountMode] = useState<"PERCENT" | "AMOUNT">("PERCENT");
  const [discountInput, setDiscountInput] = useState<string>("");
  const [showNotes, setShowNotes] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>("");

  // Track raw string typing for unit prices so decimals like "12." don't jump mid-keystroke
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [focusLineUid, setFocusLineUid] = useState<string | null>(null);
  const priceInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [heldTickets, setHeldTickets] = useState<HeldTicket[]>([]);
  const [heldOpen, setHeldOpen] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [createdDoc, setCreatedDoc] = useState<CreatedDocSummary | null>(null);

  const hydratedStagedRef = useRef<boolean>(false);
  const hydratedCopyFromRef = useRef<string | null>(null);

  const fetchCatalogAndContacts = useCallback(async () => {
    try {
      const [itemsRes, contactsRes] = await Promise.all([
        fetch("/api/items", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
      ]);
      const itemsJson = itemsRes.ok ? await itemsRes.json() : { items: [] };
      const contactsJson = contactsRes.ok
        ? await contactsRes.json()
        : { contacts: [] };
      const nextItems: CatalogItemDto[] = Array.isArray(itemsJson.items)
        ? itemsJson.items
        : [];
      const nextContacts: ContactDto[] = Array.isArray(contactsJson.contacts)
        ? contactsJson.contacts
        : [];
      setItems(nextItems);
      setContacts(nextContacts);
      return { nextItems, nextContacts };
    } catch {
      return { nextItems: [] as CatalogItemDto[], nextContacts: [] as ContactDto[] };
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalogAndContacts();
  }, [fetchCatalogAndContacts]);

  // Load persisted held tickets from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(HELD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHeldTickets(parsed);
        }
      }
    } catch {
      // ignore corrupted local storage
    }
  }, []);

  const persistHeldTickets = useCallback((next: HeldTicket[]) => {
    setHeldTickets(next);
    try {
      localStorage.setItem(HELD_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Focus newly added unpriced item input automatically
  useEffect(() => {
    if (focusLineUid && priceInputRefs.current[focusLineUid]) {
      const inputEl = priceInputRefs.current[focusLineUid];
      inputEl?.focus();
      inputEl?.select();
      setFocusLineUid(null);
    }
  }, [focusLineUid, cart]);

  // Reset price drafts when currency changes so major values re-render cleanly
  useEffect(() => {
    setPriceDrafts({});
  }, [currency]);

  const consumeStagedDraft = useCallback(() => {
    try {
      const raw = sessionStorage.getItem(STAGED_SESSION_KEY);
      if (!raw) return false;
      hydratedStagedRef.current = true;
      sessionStorage.removeItem(STAGED_SESSION_KEY);

      const staged = JSON.parse(raw) as Record<string, unknown>;
      const rawLines = Array.isArray(staged.lines)
        ? staged.lines
        : Array.isArray(staged.items)
        ? staged.items
        : [];

      const builtLines: CartLine[] = [];
      for (const entry of rawLines) {
        if (!entry || typeof entry !== "object") continue;
        const obj = entry as Record<string, unknown>;
        const rawItemId =
          typeof obj.itemId === "string"
            ? obj.itemId
            : typeof obj.id === "string"
            ? obj.id
            : null;
        const queryStr = String(
          obj.title ?? obj.name ?? obj.query ?? "Custom Item"
        ).trim();
        const qty = Math.max(
          0.01,
          Number(obj.qty ?? obj.quantity ?? 1) || 1
        );

        const matched =
          (rawItemId ? items.find((it) => it.id === rawItemId) : undefined) ??
          items.find(
            (it) =>
              it.name.toLowerCase() === queryStr.toLowerCase() ||
              (it.sku && it.sku.toLowerCase() === queryStr.toLowerCase()) ||
              it.name.toLowerCase().includes(queryStr.toLowerCase())
          );

        let unitPriceMinor = 0;
        if (typeof obj.unitPriceMinor === "number") {
          unitPriceMinor = Math.round(obj.unitPriceMinor);
        } else if (typeof obj.priceMinor === "number") {
          unitPriceMinor = Math.round(obj.priceMinor);
        } else if (typeof obj.unitPriceMajor === "number") {
          unitPriceMinor = toMinor(obj.unitPriceMajor, currency);
        } else if (matched) {
          unitPriceMinor = matched.priceMinor;
        }

        builtLines.push({
          uid: makeUid(),
          itemId: matched?.id ?? rawItemId,
          title: matched?.name ?? queryStr,
          sku: matched?.sku ?? null,
          unit:
            typeof obj.unit === "string"
              ? obj.unit
              : matched?.unit ?? "pcs",
          qty,
          unitPriceMinor,
          unitCostMinor: matched?.costMinor ?? 0,
          trackStock: matched?.trackStock ?? false,
          taxRate:
            typeof obj.taxRate === "number"
              ? obj.taxRate
              : matched?.taxRule?.rate ?? 0,
          isFirstSaleAutoPrice: matched ? matched.priceMinor === 0 : false,
        });
      }

      if (builtLines.length > 0) {
        setCart(builtLines);
      }

      if (typeof staged.contactId === "string" && staged.contactId) {
        setSelectedContactId(staged.contactId);
      } else {
        const custQuery = String(
          staged.customerQuery ?? staged.customerName ?? ""
        ).trim();
        if (custQuery) {
          const foundContact = contacts.find(
            (c) =>
              c.name.toLowerCase().includes(custQuery.toLowerCase()) ||
              (c.company &&
                c.company.toLowerCase().includes(custQuery.toLowerCase()))
          );
          if (foundContact) {
            setSelectedContactId(foundContact.id);
          } else {
            setCustomCustomerName(custQuery);
          }
        }
      }

      if (
        typeof staged.discountPercent === "number" &&
        staged.discountPercent > 0
      ) {
        setDiscountMode("PERCENT");
        setDiscountInput(String(staged.discountPercent));
      } else if (
        typeof staged.orderDiscountMinor === "number" &&
        staged.orderDiscountMinor > 0
      ) {
        setDiscountMode("AMOUNT");
        setDiscountInput(String(fromMinor(staged.orderDiscountMinor, currency)));
      }

      if (typeof staged.notes === "string" && staged.notes.trim()) {
        setNotes(staged.notes.trim());
        setShowNotes(true);
      }

      setInfoBanner(s.stagedLoaded);
      return true;
    } catch {
      return false;
    }
  }, [items, contacts, currency, s.stagedLoaded]);

  // Hydrate OmniBar staged cart from sessionStorage ("kasa_pos_staged_v1") or custom event
  useEffect(() => {
    if (loading) return;
    if (!hydratedStagedRef.current) {
      consumeStagedDraft();
    }
    const onStagedEvent = () => {
      consumeStagedDraft();
    };
    window.addEventListener("kasa:pos-staged", onStagedEvent);
    return () => window.removeEventListener("kasa:pos-staged", onStagedEvent);
  }, [loading, consumeStagedDraft]);

  // Hydrate duplicated document from `?copyFrom=<docId>`
  useEffect(() => {
    if (loading || !copyFromId || hydratedCopyFromRef.current === copyFromId) {
      return;
    }
    hydratedCopyFromRef.current = copyFromId;

    void (async () => {
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(copyFromId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const doc = data.document;
        if (!doc || !Array.isArray(doc.lines)) return;

        const copiedLines: CartLine[] = doc.lines.map(
          (line: {
            itemId?: string | null;
            title: string;
            unit?: string;
            qty: number;
            unitPriceMinor: number;
            unitCostMinor?: number;
            taxRate?: number;
          }) => {
            const matched = line.itemId
              ? items.find((it) => it.id === line.itemId)
              : undefined;
            return {
              uid: makeUid(),
              itemId: matched?.id ?? line.itemId ?? null,
              title: line.title,
              sku: matched?.sku ?? null,
              unit: line.unit ?? matched?.unit ?? "pcs",
              qty: Math.max(1, Number(line.qty) || 1),
              unitPriceMinor: Number(line.unitPriceMinor) || 0,
              unitCostMinor:
                matched?.costMinor ?? Number(line.unitCostMinor ?? 0),
              trackStock: matched?.trackStock ?? false,
              taxRate: Number(line.taxRate ?? matched?.taxRule?.rate ?? 0),
              isFirstSaleAutoPrice: matched ? matched.priceMinor === 0 : false,
            };
          }
        );

        setCart(copiedLines);
        setPriceDrafts({});
        if (doc.contactId) {
          setSelectedContactId(doc.contactId);
          setCustomCustomerName("");
        } else if (doc.customerName) {
          setSelectedContactId("");
          setCustomCustomerName(doc.customerName);
        }

        if (typeof doc.discountMinor === "number" && doc.discountMinor > 0) {
          setDiscountMode("AMOUNT");
          setDiscountInput(String(fromMinor(doc.discountMinor, currency)));
        } else {
          setDiscountInput("");
        }

        if (doc.notes) {
          setNotes(doc.notes);
          setShowNotes(true);
        }

        setInfoBanner(`${s.copiedDocLoaded} (${doc.number})`);
      } catch {
        // ignore fetch failure
      }
    })();
  }, [copyFromId, loading, items, currency, s.copiedDocLoaded]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set);
  }, [items]);

  const parsedSearch = useMemo(
    () => parseQuickSearchSyntax(searchQuery),
    [searchQuery]
  );

  const filteredItems = useMemo(() => {
    const q = parsedSearch.query.toLowerCase();
    return items.filter((item) => {
      if (!item.isActive) return false;
      if (selectedCategory === "FAVORITES" && !item.isFavorite) return false;
      if (
        selectedCategory !== "ALL" &&
        selectedCategory !== "FAVORITES" &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.sku && item.sku.toLowerCase().includes(q)) ||
        (item.barcode && item.barcode.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
      );
    });
  }, [items, selectedCategory, parsedSearch.query]);

  const addCatalogItemToCart = useCallback(
    (item: CatalogItemDto, qtyOverride?: number, priceOverrideMinor?: number) => {
      const addQty = Math.max(0.01, qtyOverride ?? quickMultiplier);
      const effectivePrice =
        priceOverrideMinor !== undefined ? priceOverrideMinor : item.priceMinor;
      const isAutoPrice = item.priceMinor === 0;

      setErrorBanner(null);
      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (l) =>
            l.itemId === item.id &&
            (priceOverrideMinor === undefined ||
              l.unitPriceMinor === effectivePrice) &&
            !isAutoPrice
        );
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            qty: Number((updated[existingIdx].qty + addQty).toFixed(3)),
          };
          return updated;
        }

        const uid = makeUid();
        if (isAutoPrice && effectivePrice === 0) {
          setFocusLineUid(uid);
        }
        return [
          ...prev,
          {
            uid,
            itemId: item.id,
            title: item.name,
            sku: item.sku,
            unit: item.unit || "pcs",
            qty: addQty,
            unitPriceMinor: effectivePrice,
            unitCostMinor: item.costMinor,
            trackStock: item.trackStock,
            taxRate: item.taxRule?.rate ?? 0,
            isFirstSaleAutoPrice: isAutoPrice,
          },
        ];
      });
    },
    [quickMultiplier]
  );

  const addCustomLineToCart = useCallback(
    (title = "Custom Studio Item", qty = 1, unitPriceMinor = 0) => {
      const uid = makeUid();
      setCart((prev) => [
        ...prev,
        {
          uid,
          itemId: null,
          title,
          sku: null,
          unit: "pcs",
          qty,
          unitPriceMinor,
          unitCostMinor: 0,
          trackStock: false,
          taxRate: 0,
          isFirstSaleAutoPrice: false,
        },
      ]);
      if (unitPriceMinor === 0) {
        setFocusLineUid(uid);
      }
    },
    []
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const raw = searchQuery.trim();
    if (!raw) return;
    e.preventDefault();

    const { explicitQty, query, unitPriceMajor } = parseQuickSearchSyntax(raw);
    const qtyToAdd = explicitQty ?? quickMultiplier;
    const qLower = query.toLowerCase();

    // 1. Exact barcode or SKU match first (scanner speed!)
    const exactMatch =
      items.find(
        (it) =>
          (it.barcode && it.barcode.toLowerCase() === qLower) ||
          (it.sku && it.sku.toLowerCase() === qLower) ||
          it.name.toLowerCase() === qLower
      ) ?? filteredItems[0];

    if (exactMatch) {
      const overrideMinor =
        unitPriceMajor !== undefined
          ? toMinor(unitPriceMajor, currency)
          : undefined;
      addCatalogItemToCart(exactMatch, qtyToAdd, overrideMinor);
      setSearchQuery("");
      return;
    }

    // 2. If user typed an explicit custom item like `2*Gift Wrap = 12`, add ad-hoc line
    if (query.length > 0) {
      const minor =
        unitPriceMajor !== undefined ? toMinor(unitPriceMajor, currency) : 0;
      addCustomLineToCart(query, qtyToAdd, minor);
      setSearchQuery("");
    }
  };

  const toggleFavorite = async (
    e: React.MouseEvent,
    item: CatalogItemDto
  ) => {
    e.stopPropagation();
    const nextFav = !item.isFavorite;
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, isFavorite: nextFav } : it))
    );
    try {
      await fetch(`/api/items/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: nextFav }),
      });
    } catch {
      // revert on failure
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, isFavorite: !nextFav } : it
        )
      );
    }
  };

  const updateLineQty = (uid: string, nextQty: number) => {
    if (!Number.isFinite(nextQty)) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((l) => l.uid !== uid));
      return;
    }
    setCart((prev) =>
      prev.map((l) =>
        l.uid === uid ? { ...l, qty: Number(nextQty.toFixed(3)) } : l
      )
    );
  };

  const handlePriceDraftChange = (uid: string, rawMajor: string) => {
    setPriceDrafts((prev) => ({ ...prev, [uid]: rawMajor }));
    const parsed = Number.parseFloat(rawMajor);
    const minor =
      Number.isFinite(parsed) && parsed >= 0 ? toMinor(parsed, currency) : 0;
    setCart((prev) =>
      prev.map((l) => (l.uid === uid ? { ...l, unitPriceMinor: minor } : l))
    );
  };

  const handlePriceBlur = (uid: string) => {
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[uid];
      return next;
    });
  };

  const customerContacts = useMemo(
    () => contacts.filter((c) => c.type === "CUSTOMER" || !c.type),
    [contacts]
  );

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === selectedContactId) ?? null,
    [contacts, selectedContactId]
  );

  // Exact minor-unit document calculation
  const calc = useMemo(() => {
    const parsedDisc = Number.parseFloat(discountInput);
    const validDisc = Number.isFinite(parsedDisc) && parsedDisc > 0 ? parsedDisc : 0;

    return calculateDocument({
      lines: cart.map((line) => ({
        qty: line.qty,
        unitPriceMinor: line.unitPriceMinor,
        unitCostMinor: line.trackStock ? line.unitCostMinor : 0,
        taxRate: line.taxRate,
      })),
      ...(discountMode === "PERCENT"
        ? { documentDiscountPercent: Math.min(100, validDisc) }
        : { documentDiscountMinor: toMinor(validDisc, currency) }),
    });
  }, [cart, discountMode, discountInput, currency]);

  // Per-rate tax breakdown summary
  const taxRateBreakdown = useMemo(() => {
    const map = new Map<number, number>();
    calc.lines.forEach((line) => {
      if (line.taxMinor > 0 || line.taxRate > 0) {
        map.set(line.taxRate, (map.get(line.taxRate) ?? 0) + line.taxMinor);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [calc.lines]);

  // Cart item quantity map for visual badges on item cards
  const cartQtyByItemId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of cart) {
      if (line.itemId) {
        map[line.itemId] = (map[line.itemId] ?? 0) + line.qty;
      }
    }
    return map;
  }, [cart]);

  const resetActiveTicket = useCallback(() => {
    setCart([]);
    setPriceDrafts({});
    setSelectedContactId("");
    setCustomCustomerName("");
    setDiscountInput("");
    setNotes("");
    setShowNotes(false);
    setErrorBanner(null);
  }, []);

  const handleHoldTicket = () => {
    if (cart.length === 0) return;
    const customerLabel =
      selectedContact?.name ||
      customCustomerName.trim() ||
      s.walkInCustomer;
    const ticket: HeldTicket = {
      id: makeUid(),
      label: `${customerLabel} · ${cart.length} item${cart.length > 1 ? "s" : ""}`,
      createdAt: new Date().toISOString(),
      lines: cart,
      contactId: selectedContactId,
      customerName: customCustomerName,
      discountMode,
      discountInput,
      notes,
    };
    persistHeldTickets([ticket, ...heldTickets]);
    resetActiveTicket();
    setInfoBanner(s.ticketHeld);
  };

  const handleRecallTicket = (ticket: HeldTicket) => {
    // If current cart has items, park it automatically so zero work is lost
    let remaining = heldTickets.filter((t) => t.id !== ticket.id);
    if (cart.length > 0) {
      const currentLabel =
        selectedContact?.name ||
        customCustomerName.trim() ||
        s.walkInCustomer;
      remaining = [
        {
          id: makeUid(),
          label: `${currentLabel} · ${cart.length} item${cart.length > 1 ? "s" : ""}`,
          createdAt: new Date().toISOString(),
          lines: cart,
          contactId: selectedContactId,
          customerName: customCustomerName,
          discountMode,
          discountInput,
          notes,
        },
        ...remaining,
      ];
    }
    persistHeldTickets(remaining);
    setCart(ticket.lines);
    setPriceDrafts({});
    setSelectedContactId(ticket.contactId);
    setCustomCustomerName(ticket.customerName);
    setDiscountMode(ticket.discountMode);
    setDiscountInput(ticket.discountInput);
    setNotes(ticket.notes);
    setShowNotes(Boolean(ticket.notes));
    setHeldOpen(false);
  };

  const handleDeleteHeldTicket = (id: string) => {
    persistHeldTickets(heldTickets.filter((t) => t.id !== id));
  };

  const submitCheckout = useCallback(
    async (
      mode: "CARD" | "CASH" | "CREDIT" | "QUOTE" | "RECURRING"
    ) => {
      if (cart.length === 0 || submitting) return;
      setErrorBanner(null);
      setInfoBanner(null);

      const zeroPriceLine = cart.find((l) => l.unitPriceMinor <= 0);
      if (zeroPriceLine) {
        setErrorBanner(s.zeroPriceError);
        setFocusLineUid(zeroPriceLine.uid);
        return;
      }

      const docType =
        mode === "QUOTE"
          ? "QUOTE"
          : mode === "RECURRING"
          ? "RECURRING"
          : "INVOICE";

      const payments =
        mode === "CARD"
          ? [{ method: "CARD" as const, amountMinor: calc.totalMinor }]
          : mode === "CASH"
          ? [{ method: "CASH" as const, amountMinor: calc.totalMinor }]
          : [];

      const resolvedCustomerName =
        selectedContact?.name ??
        (customCustomerName.trim() ||
          (mode === "CREDIT" ? s.creditCustomerNote : null));

      setSubmitting(true);
      try {
        const res = await fetch("/api/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            docType,
            contactId: selectedContactId || null,
            customerName: resolvedCustomerName,
            currency,
            lines: cart.map((line) => ({
              itemId: line.itemId,
              title: line.title,
              unit: line.unit,
              qty: line.qty,
              unitPriceMinor: line.unitPriceMinor,
              taxRate: line.taxRate,
            })),
            orderDiscountMinor: calc.discountMinor,
            payments,
            recurringInterval: mode === "RECURRING" ? "MONTHLY" : null,
            notes: notes.trim() || null,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Checkout failed");
        }

        const doc = data.document;
        setCreatedDoc({
          id: doc.id,
          number: doc.number,
          docType: doc.docType,
          status: doc.status,
          totalMinor: doc.totalMinor,
          currency: doc.currency ?? currency,
          publicToken: doc.publicToken,
          autoPricedCount: Number(data.autoPricedCount ?? 0),
        });

        resetActiveTicket();
        await fetchCatalogAndContacts();
      } catch (err) {
        setErrorBanner(
          err instanceof Error ? err.message : "Failed to submit document"
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      cart,
      submitting,
      calc.totalMinor,
      calc.discountMinor,
      selectedContact,
      selectedContactId,
      customCustomerName,
      currency,
      notes,
      resetActiveTicket,
      fetchCatalogAndContacts,
      s.zeroPriceError,
      s.creditCustomerNote,
    ]
  );

  // Global POS function keys: F8 = Cash, F9 = Card
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F8") {
        e.preventDefault();
        void submitCheckout("CASH");
      } else if (e.key === "F9") {
        e.preventDefault();
        void submitCheckout("CARD");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitCheckout]);

  const totalUnits = useMemo(
    () => cart.reduce((acc, l) => acc + l.qty, 0),
    [cart]
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kasa-fg sm:text-2xl">
              {s.title}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent-soft px-2.5 py-0.5 text-xs font-medium text-kasa-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-kasa-accent" />
              {currency}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-kasa-muted sm:text-sm">
            {s.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOmniOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-medium text-kasa-muted transition hover:border-kasa-border-strong hover:text-kasa-fg"
          >
            <Command className="h-3.5 w-3.5 text-kasa-accent" />
            <span>OmniBar</span>
            <kbd className="kasa-kbd">Ctrl K</kbd>
          </button>

          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-medium text-kasa-fg transition hover:bg-kasa-panel"
          >
            <FileText className="h-3.5 w-3.5 text-kasa-muted" />
            <span>Invoices &amp; Quotes</span>
          </Link>
        </div>
      </div>

      {/* Crisp Checkout Success Bar */}
      {createdDoc && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm shadow-kasa-card">
          <div className="flex flex-wrap items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-kasa-accent" />
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-kasa-fg">
                {createdDoc.number}
              </span>
              <span className="rounded-md bg-kasa-accent px-2 py-0.5 text-[11px] font-semibold uppercase text-white">
                {createdDoc.docType === "QUOTE"
                  ? "QUOTE"
                  : createdDoc.docType === "RECURRING"
                  ? "RECURRING"
                  : createdDoc.status}
              </span>
              <span className="font-semibold tabular-nums text-kasa-fg">
                {fmtMoney(
                  createdDoc.totalMinor,
                  createdDoc.currency as CurrencyCode
                )}
              </span>
              {createdDoc.autoPricedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  {createdDoc.autoPricedCount} {s.autoPricedSaved}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/p/${createdDoc.publicToken}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-kasa-accent-hover"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{s.openClientPortal}</span>
            </Link>
            <Link
              href={`/documents/${createdDoc.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border-strong bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{s.viewPrintInvoice}</span>
            </Link>
            <button
              type="button"
              onClick={() => setCreatedDoc(null)}
              className="rounded-md p-1 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Staged / Info Banner */}
      {infoBanner && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-kasa-border bg-kasa-panel px-3.5 py-2 text-xs text-kasa-fg">
          <span className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-kasa-accent" />
            {infoBanner}
          </span>
          <button
            type="button"
            onClick={() => setInfoBanner(null)}
            className="text-kasa-muted hover:text-kasa-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Error Banner */}
      {errorBanner && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="hover:opacity-80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Split Layout: Ticket at top on <lg (order-1), Sticky side panel on lg+ (lg:order-2) */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start">
        {/* ================= TICKET PANEL (Top on <lg, Sticky End Panel on lg+) ================= */}
        <section className="kasa-card order-1 w-full overflow-hidden lg:sticky lg:top-16 lg:order-2 lg:col-span-5 xl:col-span-4">
          {/* Ticket Header + Park / Held Tickets Switcher */}
          <div className="relative border-b border-kasa-border bg-kasa-panel/60 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-kasa-fg">
                  {s.currentTicket}
                </h2>
                <span className="rounded-full bg-kasa-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-kasa-muted border border-kasa-border">
                  {cart.length} · {Number(totalUnits.toFixed(2))}x
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHoldTicket}
                  disabled={cart.length === 0}
                  className="inline-flex items-center gap-1 rounded-md border border-kasa-border bg-kasa-surface px-2.5 py-1 text-xs font-medium text-kasa-fg transition hover:bg-kasa-panel-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PauseCircle className="h-3.5 w-3.5 text-amber-500" />
                  <span>{s.holdTicket}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHeldOpen((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition",
                    heldTickets.length > 0
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span className="tabular-nums">
                    {s.heldTickets} ({heldTickets.length})
                  </span>
                </button>

                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={resetActiveTicket}
                    className="rounded-md p-1 text-kasa-muted transition hover:bg-red-500/10 hover:text-red-500"
                    title={s.clearCart}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Held Tickets Popover Drawer */}
            {heldOpen && (
              <div className="mt-2.5 rounded-lg border border-kasa-border-strong bg-kasa-surface p-2.5 shadow-kasa-elevated">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                  <span>
                    {s.heldTickets} ({heldTickets.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setHeldOpen(false)}
                    className="text-kasa-muted hover:text-kasa-fg"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {heldTickets.length === 0 ? (
                  <p className="py-3 text-center text-xs text-kasa-muted">
                    {s.noHeldTickets}
                  </p>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto">
                    {heldTickets.map((t) => {
                      const previewTotal = t.lines.reduce(
                        (sum, l) => sum + Math.round(l.qty * l.unitPriceMinor),
                        0
                      );
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-kasa-border bg-kasa-panel/50 px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0 flex-1 text-start">
                            <div className="truncate font-medium text-kasa-fg">
                              {t.label}
                            </div>
                            <div className="text-[11px] tabular-nums text-kasa-muted">
                              {fmtMoney(previewTotal)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleRecallTicket(t)}
                              className="rounded bg-kasa-accent px-2 py-1 text-[11px] font-semibold text-white hover:bg-kasa-accent-hover"
                            >
                              {s.restore}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHeldTicket(t.id)}
                              className="rounded p-1 text-kasa-muted hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Customer Selector + Loyalty & Balance Pills */}
          <div className="border-b border-kasa-border px-4 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                <UserCheck className="h-3.5 w-3.5 text-kasa-accent" />
                <span>{s.customerLabel}</span>
              </label>
              {selectedContact && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 font-medium tabular-nums text-amber-700 dark:text-amber-300">
                    <Coins className="h-3 w-3" />
                    {selectedContact.loyaltyPoints} {s.loyaltyPts}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums",
                      selectedContact.balanceMinor > 0
                        ? "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300"
                        : "bg-kasa-panel text-kasa-muted"
                    )}
                  >
                    {s.balanceLabel}: {fmtMoney(selectedContact.balanceMinor)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <select
                value={selectedContactId}
                onChange={(e) => setSelectedContactId(e.target.value)}
                className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-2.5 py-1.5 text-xs font-medium text-kasa-fg focus:border-kasa-accent focus:outline-none"
              >
                <option value="">{s.walkInCustomer}</option>
                {customerContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` (${c.company})` : ""} · ★{c.loyaltyPoints}
                  </option>
                ))}
              </select>

              {!selectedContactId && (
                <input
                  type="text"
                  value={customCustomerName}
                  onChange={(e) => setCustomCustomerName(e.target.value)}
                  placeholder={s.customCustomerPlaceholder}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
                />
              )}
            </div>
          </div>

          {/* Ticket Line Items */}
          <div className="max-h-[360px] divide-y divide-kasa-border overflow-y-auto px-4">
            {cart.length === 0 ? (
              <div className="py-10 text-center">
                <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-kasa-panel text-kasa-muted">
                  <Barcode className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-kasa-fg">
                  {s.emptyTicketTitle}
                </p>
                <p className="mx-auto mt-1 max-w-xs text-xs text-kasa-muted">
                  {s.emptyTicketHint}
                </p>
              </div>
            ) : (
              cart.map((line, idx) => {
                const lineCalc = calc.lines[idx];
                const majorValue = fromMinor(line.unitPriceMinor, currency);
                const draftStr =
                  priceDrafts[line.uid] !== undefined
                    ? priceDrafts[line.uid]
                    : currencyMeta.decimals === 0
                    ? String(Math.round(majorValue))
                    : majorValue === 0 && line.isFirstSaleAutoPrice
                    ? ""
                    : majorValue.toFixed(currencyMeta.decimals);

                return (
                  <div key={line.uid} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 text-start">
                        {line.itemId === null ? (
                          <input
                            type="text"
                            value={line.title}
                            onChange={(e) =>
                              setCart((prev) =>
                                prev.map((l) =>
                                  l.uid === line.uid
                                    ? { ...l, title: e.target.value }
                                    : l
                                )
                              )
                            }
                            className="w-full rounded border border-kasa-border bg-kasa-panel px-2 py-0.5 text-xs font-semibold text-kasa-fg focus:border-kasa-accent focus:outline-none"
                          />
                        ) : (
                          <div className="truncate text-xs font-semibold text-kasa-fg">
                            {line.title}
                          </div>
                        )}
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-kasa-muted">
                          {line.sku && (
                            <span className="font-mono text-[10px] text-kasa-subtle">
                              {line.sku}
                            </span>
                          )}
                          <span className="rounded bg-kasa-panel px-1.5 py-0.2 text-[10px] font-medium">
                            {line.taxRate}% {s.tax}
                          </span>
                          {line.isFirstSaleAutoPrice && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              <Sparkles className="h-2.5 w-2.5" />
                              {s.autoPriceBadge}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold tabular-nums text-kasa-fg">
                          {fmtMoney(lineCalc?.lineTotalMinor ?? 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateLineQty(line.uid, 0)}
                          className="rounded p-1 text-kasa-subtle transition hover:bg-red-500/10 hover:text-red-500"
                          aria-label="Remove line"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Editable Qty & Unit Price */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateLineQty(
                              line.uid,
                              line.qty <= 1 ? 0 : line.qty - 1
                            )
                          }
                          className="flex h-6 w-6 items-center justify-center rounded-md text-kasa-muted transition hover:bg-kasa-surface hover:text-kasa-fg"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.qty}
                          onChange={(e) => {
                            const val = Number.parseFloat(e.target.value);
                            if (Number.isFinite(val) && val > 0) {
                              updateLineQty(line.uid, val);
                            }
                          }}
                          className="w-12 bg-transparent text-center text-xs font-semibold tabular-nums text-kasa-fg focus:outline-none"
                          aria-label={s.qty}
                        />
                        <button
                          type="button"
                          onClick={() => updateLineQty(line.uid, line.qty + 1)}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-kasa-muted transition hover:bg-kasa-surface hover:text-kasa-fg"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-kasa-muted">
                          {s.unitPrice} ({currencyMeta.symbol})
                        </span>
                        <input
                          ref={(el) => {
                            priceInputRefs.current[line.uid] = el;
                          }}
                          type="number"
                          min="0"
                          step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                          value={draftStr}
                          placeholder={
                            currencyMeta.decimals === 0 ? "0" : "0.00"
                          }
                          onChange={(e) =>
                            handlePriceDraftChange(line.uid, e.target.value)
                          }
                          onBlur={() => handlePriceBlur(line.uid)}
                          className={cn(
                            "w-24 rounded-lg border px-2 py-1 text-end text-xs font-semibold tabular-nums focus:outline-none",
                            line.unitPriceMinor === 0
                              ? "border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                              : "border-kasa-border bg-kasa-surface text-kasa-fg focus:border-kasa-accent"
                          )}
                        />
                      </div>
                    </div>

                    {line.isFirstSaleAutoPrice && line.unitPriceMinor === 0 && (
                      <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        {s.autoPriceHint}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Discount, Notes & Totals Summary */}
          <div className="border-t border-kasa-border bg-kasa-panel/40 px-4 py-3 space-y-3">
            {/* Order Discount Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-kasa-muted" />
                <span className="text-xs font-medium text-kasa-muted">
                  {s.orderDiscount}
                </span>
                <div className="inline-flex rounded-md border border-kasa-border bg-kasa-surface p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setDiscountMode("PERCENT")}
                    className={cn(
                      "rounded px-1.5 py-0.5 transition",
                      discountMode === "PERCENT"
                        ? "bg-kasa-fg text-kasa-surface"
                        : "text-kasa-muted"
                    )}
                  >
                    %
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountMode("AMOUNT")}
                    className={cn(
                      "rounded px-1.5 py-0.5 transition",
                      discountMode === "AMOUNT"
                        ? "bg-kasa-fg text-kasa-surface"
                        : "text-kasa-muted"
                    )}
                  >
                    {currencyMeta.symbol}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {discountMode === "PERCENT" &&
                  [5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setDiscountInput((prev) =>
                          prev === String(pct) ? "" : String(pct)
                        )
                      }
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[11px] font-medium tabular-nums transition",
                        discountInput === String(pct)
                          ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent"
                          : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                      )}
                    >
                      -{pct}%
                    </button>
                  ))}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="w-16 rounded-md border border-kasa-border bg-kasa-surface px-2 py-0.5 text-end text-xs font-semibold tabular-nums text-kasa-fg focus:border-kasa-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Note Toggle */}
            <div>
              {!showNotes ? (
                <button
                  type="button"
                  onClick={() => setShowNotes(true)}
                  className="text-[11px] font-medium text-kasa-muted underline-offset-2 hover:text-kasa-fg hover:underline"
                >
                  + {s.addNote}
                </button>
              ) : (
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={s.notesPlaceholder}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
                />
              )}
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1 border-t border-kasa-border pt-2.5 text-xs">
              <div className="flex items-center justify-between text-kasa-muted">
                <span>{s.subtotal}</span>
                <span className="tabular-nums font-medium text-kasa-fg">
                  {fmtMoney(calc.subtotalMinor)}
                </span>
              </div>

              {calc.discountMinor > 0 && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{s.discount}</span>
                  <span className="tabular-nums font-medium">
                    -{fmtMoney(calc.discountMinor)}
                  </span>
                </div>
              )}

              {taxRateBreakdown.length > 0 ? (
                taxRateBreakdown.map(([rate, taxAmt]) => (
                  <div
                    key={rate}
                    className="flex items-center justify-between text-kasa-muted"
                  >
                    <span>
                      {s.tax} ({rate}%)
                    </span>
                    <span className="tabular-nums font-medium text-kasa-fg">
                      {fmtMoney(taxAmt)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-between text-kasa-muted">
                  <span>{s.tax}</span>
                  <span className="tabular-nums font-medium text-kasa-fg">
                    {fmtMoney(calc.taxMinor)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between border-t border-kasa-border pt-2">
                <span className="text-sm font-semibold text-kasa-fg">
                  {s.total}
                </span>
                <span className="text-xl font-bold tracking-tight tabular-nums text-kasa-fg">
                  {fmtMoney(calc.totalMinor)}
                </span>
              </div>
            </div>

            {/* Accountant Lens: Subtle Live Double-Entry Preview Footer */}
            {lens === "ACCOUNTANT" && cart.length > 0 && (
              <div className="rounded-lg border border-indigo-500/30 bg-kasa-ledger-soft p-2.5 text-[11px]">
                <div className="mb-1.5 flex items-center justify-between font-semibold text-kasa-ledger">
                  <span className="flex items-center gap-1.5">
                    <Scale className="h-3.5 w-3.5" />
                    {s.doubleEntryTitle}
                  </span>
                  <span className="font-mono text-[10px]">Dr === Cr</span>
                </div>
                <div className="space-y-0.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between text-kasa-fg">
                    <span>{s.drCashAr}</span>
                    <span className="tabular-nums font-semibold">
                      {fmtMoney(calc.totalMinor)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between ps-3 text-kasa-muted">
                    <span>{s.crRevenue}</span>
                    <span className="tabular-nums">
                      {fmtMoney(calc.taxableSubtotalMinor)}
                    </span>
                  </div>
                  {calc.taxMinor > 0 && (
                    <div className="flex items-center justify-between ps-3 text-kasa-muted">
                      <span>{s.crTaxPayable}</span>
                      <span className="tabular-nums">
                        {fmtMoney(calc.taxMinor)}
                      </span>
                    </div>
                  )}
                  {calc.totalCogsMinor > 0 && (
                    <div className="mt-1 flex items-center justify-between border-t border-indigo-500/20 pt-1 text-[10px] text-kasa-muted">
                      <span>Dr 5000 / Cr 1300 ({s.cogsNote})</span>
                      <span className="tabular-nums">
                        {fmtMoney(calc.totalCogsMinor)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 1-Click Checkout Buttons */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={() => void submitCheckout("CARD")}
                  className="flex items-center justify-center gap-2 rounded-xl bg-kasa-accent px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>{s.payCard}</span>
                  <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    F9
                  </kbd>
                </button>

                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={() => void submitCheckout("CASH")}
                  className="flex items-center justify-center gap-2 rounded-xl bg-kasa-fg px-3 py-2.5 text-sm font-semibold text-kasa-surface shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Banknote className="h-4 w-4" />
                  <span>{s.payCash}</span>
                  <kbd className="rounded bg-kasa-surface/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                    F8
                  </kbd>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={() => void submitCheckout("CREDIT")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-kasa-border-strong bg-kasa-surface px-2 py-2 text-[11px] font-semibold text-kasa-fg transition hover:bg-kasa-panel disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <UserCheck className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <span className="truncate">{s.onAccount}</span>
                </button>

                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={() => void submitCheckout("QUOTE")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-kasa-border-strong bg-kasa-surface px-2 py-2 text-[11px] font-semibold text-kasa-fg transition hover:bg-kasa-panel disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FileText className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                  <span className="truncate">{s.saveQuote}</span>
                </button>

                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={() => void submitCheckout("RECURRING")}
                  className="flex items-center justify-center gap-1 rounded-lg border border-kasa-border-strong bg-kasa-surface px-2 py-2 text-[11px] font-semibold text-kasa-fg transition hover:bg-kasa-panel disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Repeat className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{s.recurringMonthly}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ================= CATALOG PANEL (Below Ticket on <lg, Start Panel on lg+) ================= */}
        <section className="order-2 w-full space-y-3.5 lg:order-1 lg:col-span-7 xl:col-span-8">
          {/* Search Bar + Quick Multipliers + Custom Line */}
          <div className="kasa-card p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-kasa-subtle" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={s.searchPlaceholder}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-panel py-2 ps-9 pe-8 text-sm text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-kasa-muted hover:text-kasa-fg"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Quick Qty Multipliers: 1x, 2x, 5x, 10x */}
              <div className="inline-flex items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                {[1, 2, 5, 10].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setQuickMultiplier(mult)}
                    className={cn(
                      "rounded-md px-2.5 py-1.5 text-xs font-semibold tabular-nums transition",
                      quickMultiplier === mult
                        ? "bg-kasa-accent text-white shadow-sm"
                        : "text-kasa-muted hover:text-kasa-fg"
                    )}
                  >
                    {mult}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => addCustomLineToCart()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel"
              >
                <Plus className="h-3.5 w-3.5 text-kasa-accent" />
                <span>{s.customLine}</span>
              </button>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("ALL")}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  selectedCategory === "ALL"
                    ? "bg-kasa-fg text-kasa-surface"
                    : "bg-kasa-panel text-kasa-muted hover:text-kasa-fg"
                )}
              >
                {s.allCategories} ({items.length})
              </button>

              <button
                type="button"
                onClick={() => setSelectedCategory("FAVORITES")}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  selectedCategory === "FAVORITES"
                    ? "bg-amber-500 text-white"
                    : "bg-kasa-panel text-kasa-muted hover:text-kasa-fg"
                )}
              >
                <Star className="h-3 w-3 fill-current" />
                <span>{s.favorites}</span>
              </button>

              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                    selectedCategory === cat
                      ? "bg-kasa-fg text-kasa-surface"
                      : "bg-kasa-panel text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Item Cards Grid */}
          {loading ? (
            <div className="kasa-card py-16 text-center text-sm text-kasa-muted">
              {s.loadingCatalog}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => {
                const isUnpriced = item.priceMinor === 0;
                const activeQty = cartQtyByItemId[item.id] ?? 0;
                const isLowStock =
                  item.trackStock &&
                  item.stockQty <= (item.lowStockThreshold ?? 5);

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => addCatalogItemToCart(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        addCatalogItemToCart(item);
                      }
                    }}
                    className={cn(
                      "kasa-card group relative flex cursor-pointer flex-col justify-between p-3.5 text-start transition select-none hover:-translate-y-0.5 hover:border-kasa-accent/60 hover:shadow-kasa-elevated",
                      activeQty > 0 &&
                        "border-kasa-accent ring-1 ring-kasa-accent/35"
                    )}
                  >
                    <div>
                      {/* Top Row: Favorite Star, SKU & Active Cart Qty Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => void toggleFavorite(e, item)}
                            className={cn(
                              "rounded-md p-1 transition",
                              item.isFavorite
                                ? "text-amber-500 hover:bg-amber-500/10"
                                : "text-kasa-subtle hover:bg-kasa-panel hover:text-kasa-fg"
                            )}
                            aria-label="Toggle favorite"
                          >
                            <Star
                              className={cn(
                                "h-3.5 w-3.5",
                                item.isFavorite && "fill-current"
                              )}
                            />
                          </button>
                          {item.sku && (
                            <span className="rounded bg-kasa-panel px-1.5 py-0.5 font-mono text-[10px] font-medium text-kasa-muted">
                              {item.sku}
                            </span>
                          )}
                        </div>

                        {activeQty > 0 ? (
                          <span className="rounded-full bg-kasa-accent px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                            {activeQty}x
                          </span>
                        ) : (
                          quickMultiplier > 1 && (
                            <span className="rounded-full bg-kasa-panel px-2 py-0.5 text-[10px] font-semibold tabular-nums text-kasa-muted opacity-0 transition group-hover:opacity-100">
                              +{quickMultiplier}x
                            </span>
                          )
                        )}
                      </div>

                      {/* Item Title & Category */}
                      <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-kasa-fg">
                        {item.name}
                      </h3>
                    </div>

                    {/* Bottom Row: Price / Auto-Price Badge + Tax & Stock Pills */}
                    <div className="mt-3 pt-2.5 border-t border-kasa-border/70 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        {isUnpriced ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span>{s.autoPriceBadge}</span>
                          </span>
                        ) : (
                          <span className="text-base font-bold tracking-tight tabular-nums text-kasa-fg">
                            {fmtMoney(item.priceMinor)}
                          </span>
                        )}

                        <span className="text-[11px] text-kasa-subtle">
                          /{item.unit}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        {/* Tax Badge */}
                        <span className="inline-flex items-center rounded bg-kasa-panel px-1.5 py-0.5 text-[10px] font-medium text-kasa-muted">
                          {item.taxRule
                            ? `${item.taxRule.rate}% ${s.tax}`
                            : `0% ${s.tax}`}
                        </span>

                        {/* Stock Pill ONLY when item.trackStock === true */}
                        {item.trackStock && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums",
                              item.stockQty <= 0
                                ? "bg-red-500/15 text-red-600 dark:text-red-400"
                                : isLowStock
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            )}
                          >
                            <Package className="h-2.5 w-2.5" />
                            {item.stockQty}{" "}
                            {item.stockQty <= 0
                              ? s.outOfStock
                              : isLowStock
                              ? s.lowStock
                              : s.inStock}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-6 py-12 text-center text-sm text-kasa-muted">
          Loading Flow Register...
        </div>
      }
    >
      <PosRegisterInner />
    </Suspense>
  );
}
