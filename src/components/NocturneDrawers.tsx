import { useEffect, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { SLIDES, type SlideSpec } from '../data/slides';

export type DrawerKind =
  | null
  | 'cart'
  | 'search'
  | { type: 'details'; slideIndex: number };

export interface CartItems {
  [slideId: string]: number;
}

interface NocturneDrawersProps {
  drawer: DrawerKind;
  onClose: () => void;
  cart: CartItems;
  onUpdateCart: (slideId: string, delta: number) => void;
  onClearCart: () => void;
  onSelectSlide: (index: number) => void;
  onShopSlide: (index: number) => void;
}

export function NocturneDrawers({
  drawer,
  onClose,
  cart,
  onUpdateCart,
  onClearCart,
  onSelectSlide,
  onShopSlide,
}: NocturneDrawersProps) {
  const [query, setQuery] = useState('');
  const [checkedOut, setCheckedOut] = useState(false);

  useEffect(() => {
    if (!drawer) {
      setCheckedOut(false);
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, onClose]);

  if (!drawer) return null;

  const cartEntries = SLIDES.map((s) => ({
    slide: s,
    qty: cart[s.id] || 0,
  })).filter((item) => item.qty > 0);

  const subtotal = cartEntries.reduce(
    (sum, item) => sum + item.slide.price * item.qty,
    0
  );

  const detailSlide: SlideSpec | null =
    typeof drawer === 'object' && drawer.type === 'details'
      ? SLIDES[drawer.slideIndex]
      : null;

  const filteredSlides = SLIDES.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.pill.toLowerCase().includes(q) ||
      s.notes.some((n) => n.toLowerCase().includes(q)) ||
      s.body.some((b) => b.toLowerCase().includes(q))
    );
  });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div
        className="relative flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#080b14] text-[#e2e8ef] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <span
            className="text-xl font-semibold tracking-tight text-[#f3e9de]"
            style={{ fontFamily: "'Newsreader', Georgia, serif" }}
          >
            {drawer === 'cart' && 'Your Cart'}
            {drawer === 'search' && 'Find Your Roast'}
            {detailSlide && detailSlide.name}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 text-[#e2e8ef] transition-colors hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {drawer === 'cart' && (
            <div className="flex h-full flex-col justify-between gap-6">
              {checkedOut ? (
                <div className="my-auto space-y-3 text-center">
                  <p className="text-xs tracking-[0.14em] text-[#cf9e61] uppercase">
                    Order Confirmed
                  </p>
                  <h3 className="text-2xl font-bold text-white">
                    Chilled &amp; Ready to Ship
                  </h3>
                  <p className="text-sm leading-relaxed text-[#c4ccd7]">
                    Your cold-chain Nocturne pack is queued for morning dispatch.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClearCart();
                      onClose();
                    }}
                    className="mt-4 inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-[#d0a473] px-7 text-sm font-medium text-[#15100a] transition-transform hover:-translate-y-0.5"
                  >
                    Keep Browsing
                  </button>
                </div>
              ) : cartEntries.length === 0 ? (
                <div className="my-auto space-y-4 text-center">
                  <p className="text-sm text-[#c4ccd7]">
                    Your cart is empty. Select a blend below or press Shop Now on any slide.
                  </p>
                  <div className="space-y-2 pt-2 text-left">
                    {SLIDES.map((s, idx) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between border border-white/10 bg-white/[0.03] px-4 py-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {s.name}
                          </div>
                          <div className="text-xs text-[#9aa5b5] tabular-nums">
                            {s.volume} · ${s.price.toFixed(2)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSlide(idx);
                            onUpdateCart(s.id, 1);
                          }}
                          className="cursor-pointer rounded-full bg-[#d0a473] px-4 py-1.5 text-xs font-semibold text-[#15100a]"
                        >
                          Add Can
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {cartEntries.map(({ slide, qty }) => (
                      <div
                        key={slide.id}
                        className="flex items-center justify-between gap-4 border-b border-white/10 pb-4"
                      >
                        <div className="min-w-0">
                          <div className="text-xs tracking-widest text-[#cf9e61] uppercase">
                            {slide.pill}
                          </div>
                          <div className="text-base font-semibold text-white">
                            Bluetokaicoffee {slide.name}
                          </div>
                          <div className="text-xs text-[#9aa5b5] tabular-nums">
                            ${slide.price.toFixed(2)} each · {slide.volume}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Remove one ${slide.name}`}
                            onClick={() => onUpdateCart(slide.id, -1)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white hover:bg-white/10"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Add one ${slide.name}`}
                            onClick={() => onUpdateCart(slide.id, 1)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white hover:bg-white/10"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between text-sm text-[#c4ccd7]">
                      <span>Chilled Courier</span>
                      <span>Complimentary</span>
                    </div>
                    <div className="flex items-center justify-between text-base font-semibold text-white tabular-nums">
                      <span>Subtotal</span>
                      <span>${subtotal.toFixed(2)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCheckedOut(true)}
                      className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#d0a473] text-sm font-semibold text-[#15100a] transition-transform hover:-translate-y-0.5"
                    >
                      Place Order
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {drawer === 'search' && (
            <div className="space-y-5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9aa5b5]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search blends, vanilla, caramel..."
                  autoFocus
                  className="h-11 w-full rounded-full border border-white/15 bg-white/5 pr-4 pl-10 text-sm text-white placeholder-[#8e99aa] focus:border-[#cf9e61] focus:outline-none"
                />
              </div>
              <div className="space-y-3">
                {filteredSlides.map((s) => {
                  const idx = SLIDES.findIndex((item) => item.id === s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onSelectSlide(idx);
                        onClose();
                      }}
                      className="flex w-full cursor-pointer items-start justify-between border border-white/10 bg-white/[0.03] p-4 text-left transition-colors hover:border-[#cf9e61]/60 hover:bg-white/[0.06]"
                    >
                      <div>
                        <div className="text-[11px] font-semibold tracking-[0.14em] text-[#cf9e61] uppercase">
                          {s.pill}
                        </div>
                        <div className="mt-1 text-base font-bold text-white">
                          Bluetokaicoffee {s.name}
                        </div>
                        <div className="mt-1 text-xs text-[#9aa5b5]">
                          {s.notes.join(' · ')}
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-[#d0a473] tabular-nums">
                        ${s.price.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
                {filteredSlides.length === 0 && (
                  <p className="py-6 text-center text-sm text-[#9aa5b5]">
                    No blends matched &ldquo;{query}&rdquo;.
                  </p>
                )}
              </div>
            </div>
          )}

          {detailSlide && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] text-[#cf9e61] uppercase">
                  {detailSlide.pill}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#c4ccd7]">
                  {detailSlide.story}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 border-y border-white/10 py-4 text-sm">
                <div>
                  <div className="text-xs text-[#8e99aa]">Format</div>
                  <div className="mt-0.5 font-medium text-white">
                    {detailSlide.volume}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8e99aa]">Natural Caffeine</div>
                  <div className="mt-0.5 font-medium text-white tabular-nums">
                    {detailSlide.caffeine}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8e99aa]">Roast Profile</div>
                  <div className="mt-0.5 font-medium text-white">
                    {detailSlide.roast}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8e99aa]">Single Can</div>
                  <div className="mt-0.5 font-medium text-white tabular-nums">
                    ${detailSlide.price.toFixed(2)}
                  </div>
                </div>
              </div>
              <div>
                <div className="text-xs tracking-[0.12em] text-[#8e99aa] uppercase">
                  Tasting Notes
                </div>
                <p className="mt-2 text-sm text-[#e2e8ef]">
                  {detailSlide.notes.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const idx = SLIDES.findIndex((s) => s.id === detailSlide.id);
                  onClose();
                  onShopSlide(idx);
                }}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#d0a473] text-sm font-semibold text-[#15100a] transition-transform hover:-translate-y-0.5"
              >
                Add {detailSlide.name} to Cart
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
