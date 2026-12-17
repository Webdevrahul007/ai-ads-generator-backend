import React, { useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { useAdCrexStore } from '../../../hooks/useAdCrexStore';
import { normalizeShopifyDomain } from '../../../utils';
import { ModalShell } from '../ModalShell';

export function ShopifyModal() {
  const {
    shopifyModalOpen,
    setShopifyModalOpen,
    shopifyDomain,
    connectShopify,
    disconnectShopify,
    products,
  } = useAdCrexStore();
  const [input, setInput] = useState(shopifyDomain ?? 'velo-nord.myshopify.com');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (shopifyModalOpen) {
      setInput(shopifyDomain ?? 'velo-nord.myshopify.com');
      setError(null);
    }
  }, [shopifyModalOpen, shopifyDomain]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeShopifyDomain(input);
    if (!normalized) {
      setError('Enter a valid store handle or domain (e.g. velo-nord.myshopify.com).');
      return;
    }
    connectShopify(normalized);
    setShopifyModalOpen(false);
  };

  return (
    <ModalShell
      open={shopifyModalOpen}
      onClose={() => setShopifyModalOpen(false)}
      title="Connect Shopify Store"
      subtitle="Sync product titles, photography, and pricing directly into your AdCrex studios."
    >
      {shopifyDomain ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-lg bg-pastel-mint/60 border border-light-outline-variant p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-light-surface-card flex items-center justify-center text-success">
                <Store className="w-5 h-5" />
              </span>
              <div>
                <div className="font-body text-label-md text-light-on-surface">{shopifyDomain}</div>
                <div className="font-body text-label-sm text-success">
                  Catalog synced · {products.length} active products ready
                </div>
              </div>
            </div>
            <span className="rounded-full bg-light-surface-card px-2.5 py-1 font-body text-label-sm text-success">
              Connected
            </span>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                disconnectShopify();
                setShopifyModalOpen(false);
              }}
              className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface hover:bg-pastel-pink/50 transition-colors"
            >
              Disconnect
            </button>
            <button
              type="button"
              onClick={() => setShopifyModalOpen(false)}
              className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="shopify-domain-input"
              className="font-body text-label-md text-light-on-surface"
            >
              Shopify Store Domain
            </label>
            <input
              id="shopify-domain-input"
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError(null);
              }}
              placeholder="your-store.myshopify.com"
              className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
            {error && <p className="font-body text-label-sm text-accent">{error}</p>}
          </div>
          <div className="rounded-lg bg-light-surface-container p-3.5 font-body text-body-sm text-light-on-surface-variant">
            AdCrex imports product photography, variants, and pricing so you can launch UGC, static,
            and video ads in one click.
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShopifyModalOpen(false)}
              className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
            >
              <Store className="w-4 h-4" />
              <span>Connect Store</span>
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
