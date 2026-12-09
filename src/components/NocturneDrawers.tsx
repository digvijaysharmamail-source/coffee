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
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <span className="drawer-title">
            {drawer === 'cart' && 'Your Cart'}
            {drawer === 'search' && 'Find Your Roast'}
            {detailSlide && detailSlide.name}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="drawer-close"
          >
            <X className="icon-16" />
          </button>
        </div>

        <div className="drawer-body">
          {drawer === 'cart' && (
            <div className="cart-view">
              {checkedOut ? (
                <div className="drawer-center stack-12">
                  <p className="drawer-kicker">Order Confirmed</p>
                  <h3 className="drawer-h3">Chilled &amp; Ready to Ship</h3>
                  <p className="drawer-text">
                    Your cold-chain Nocturne pack is queued for morning dispatch.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClearCart();
                      onClose();
                    }}
                    className="drawer-btn drawer-btn-inline"
                  >
                    Keep Browsing
                  </button>
                </div>
              ) : cartEntries.length === 0 ? (
                <div className="drawer-center stack-16">
                  <p className="drawer-text">
                    Your cart is empty. Select a blend below or press Shop Now on any slide.
                  </p>
                  <div className="stack-8 drawer-list">
                    {SLIDES.map((s, idx) => (
                      <div key={s.id} className="drawer-tile">
                        <div>
                          <div className="drawer-tile-name">{s.name}</div>
                          <div className="drawer-meta">
                            {s.volume} · ${s.price.toFixed(2)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSlide(idx);
                            onUpdateCart(s.id, 1);
                          }}
                          className="drawer-chip"
                        >
                          Add Can
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="stack-16">
                    {cartEntries.map(({ slide, qty }) => (
                      <div key={slide.id} className="cart-line">
                        <div className="cart-line-info">
                          <div className="drawer-kicker">{slide.pill}</div>
                          <div className="cart-line-name">Bluetokaicoffee {slide.name}</div>
                          <div className="drawer-meta">
                            ${slide.price.toFixed(2)} each · {slide.volume}
                          </div>
                        </div>
                        <div className="qty">
                          <button
                            type="button"
                            aria-label={`Remove one ${slide.name}`}
                            onClick={() => onUpdateCart(slide.id, -1)}
                            className="qty-btn"
                          >
                            <Minus className="icon-14" />
                          </button>
                          <span className="qty-num">{qty}</span>
                          <button
                            type="button"
                            aria-label={`Add one ${slide.name}`}
                            onClick={() => onUpdateCart(slide.id, 1)}
                            className="qty-btn"
                          >
                            <Plus className="icon-14" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="cart-summary stack-16">
                    <div className="cart-row">
                      <span>Chilled Courier</span>
                      <span>Complimentary</span>
                    </div>
                    <div className="cart-row total">
                      <span>Subtotal</span>
                      <span>${subtotal.toFixed(2)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCheckedOut(true)}
                      className="drawer-btn"
                    >
                      Place Order
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {drawer === 'search' && (
            <div className="stack-20">
              <div className="search-field">
                <Search className="search-icon" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search blends, vanilla, caramel..."
                  autoFocus
                />
              </div>
              <div className="stack-12">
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
                      className="search-result"
                    >
                      <div>
                        <div className="drawer-kicker small">{s.pill}</div>
                        <div className="search-result-name">Bluetokaicoffee {s.name}</div>
                        <div className="drawer-meta mt-4">{s.notes.join(' · ')}</div>
                      </div>
                      <span className="search-result-price">${s.price.toFixed(2)}</span>
                    </button>
                  );
                })}
                {filteredSlides.length === 0 && (
                  <p className="drawer-empty">No blends matched &ldquo;{query}&rdquo;.</p>
                )}
              </div>
            </div>
          )}

          {detailSlide && (
            <div className="stack-24">
              <div>
                <p className="drawer-kicker">{detailSlide.pill}</p>
                <p className="drawer-text mt-12">{detailSlide.story}</p>
              </div>
              <div className="spec-grid">
                <div>
                  <div className="spec-label">Format</div>
                  <div className="spec-value">{detailSlide.volume}</div>
                </div>
                <div>
                  <div className="spec-label">Natural Caffeine</div>
                  <div className="spec-value">{detailSlide.caffeine}</div>
                </div>
                <div>
                  <div className="spec-label">Roast Profile</div>
                  <div className="spec-value">{detailSlide.roast}</div>
                </div>
                <div>
                  <div className="spec-label">Single Can</div>
                  <div className="spec-value">${detailSlide.price.toFixed(2)}</div>
                </div>
              </div>
              <div>
                <div className="spec-label caps">Tasting Notes</div>
                <p className="drawer-notes">{detailSlide.notes.join(' · ')}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const idx = SLIDES.findIndex((s) => s.id === detailSlide.id);
                  onClose();
                  onShopSlide(idx);
                }}
                className="drawer-btn"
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
