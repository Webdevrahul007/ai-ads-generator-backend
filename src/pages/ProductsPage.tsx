import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Link2, Package, RotateCcw, Store } from 'lucide-react';
import type { ProductItem } from '../assets/catalog';
import { MEDIA_URLS } from '../assets/mediaUrls';
import { EmptyStateSection } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  extractDomainFromUrl,
  formatEmptyCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
  resolveEmptyStateMode,
} from '../utils';
import { EditProductModal } from './Products/sections/EditProductModal';
import { ProductCardGrid } from './Products/sections/ProductCardGrid';

const PRODUCT_CATEGORIES = ['all', 'Mobility', 'Beverage', 'Skincare', 'Apparel'] as const;

export function ProductsPage() {
  const navigate = useNavigate();
  const {
    products,
    addProduct,
    updateProduct,
    updateUgcDraft,
    setShopifyModalOpen,
    showToast,
    startGlobalLoading,
    stopGlobalLoading,
  } = useAdCrexStore();

  const [importUrl, setImportUrl] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [lastSyncedLabel, setLastSyncedLabel] = useState('12m ago');
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  const emptyStateMode = resolveEmptyStateMode(products.length, filteredProducts.length);

  const focusProductUrlInput = () => {
    const input = document.getElementById('product-url-input');
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
    }
  };

  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
      stopGlobalLoading('shopify-sync');
    };
  }, [stopGlobalLoading]);

  const handleImportProduct = () => {
    const trimmed = importUrl.trim();
    if (!trimmed) {
      showToast('Paste a product URL to import into your catalog');
      return;
    }
    const domain = extractDomainFromUrl(trimmed);
    const brandName = domain.split('.')[0].replace(/^./, (c) => c.toUpperCase());
    const slug =
      trimmed.split('/').filter(Boolean).pop()?.replace(/[-_]/g, ' ') || 'Featured Product';
    const title = slug.replace(/\b\w/g, (c) => c.toUpperCase());

    startGlobalLoading({
      id: 'shopify-sync',
      mode: 'skeleton',
      label: `Importing product from ${domain}…`,
    });
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      addProduct({
        name: title,
        brand: brandName,
        price: '$49',
        category: 'Skincare',
        source: 'URL Import',
        inStock: true,
        description: `Imported directly from ${domain} with verified imagery and selling points.`,
        image: MEDIA_URLS.IMG_17,
        url: trimmed.startsWith('http') ? trimmed : `https://${trimmed}`,
      });
      setImportUrl('');
      stopGlobalLoading('shopify-sync');
      showToast(`Imported ${title} from ${domain}`);
      syncTimerRef.current = null;
    }, 450);
  };

  const handleSyncShopify = () => {
    startGlobalLoading({
      id: 'shopify-sync',
      mode: 'skeleton',
      label: 'Syncing Shopify product catalog…',
    });
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      setLastSyncedLabel('Just now');
      stopGlobalLoading('shopify-sync');
      showToast(`Synced ${products.length} Shopify products`);
      syncTimerRef.current = null;
    }, 450);
  };

  const openEditModal = (product: ProductItem) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditPrice(product.price);
    setEditDescription(product.description);
  };

  const handleSaveProductEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    updateProduct(editingProduct.id, {
      name: editName.trim() || editingProduct.name,
      price: editPrice.trim() || editingProduct.price,
      description: editDescription.trim() || editingProduct.description,
    });
    showToast(`Updated ${editName.trim() || editingProduct.name}`);
    setEditingProduct(null);
  };

  const handleGenerateAd = (product: ProductItem) => {
    updateUgcDraft({
      brandKit: product.brand,
      script: `Here is why ${product.name} (${product.price}) replaced my daily routine: ${product.description}`,
    });
    showToast(`Loaded ${product.name} into UGC Ads Studio`);
    navigate({ to: '/ugc-ads' });
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      {/* Header + Product URL Import */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Products
            </h1>
            {emptyStateMode === 'empty' && (
              <span className="inline-flex items-center gap-2 rounded-full bg-light-surface-container px-3.5 py-1.5 font-body text-label-md text-light-on-surface-variant tabular-nums">
                <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{formatEmptyCountLabel(products.length, 'synced product')}</span>
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Import products from Shopify or any URL so AI ads pull real pricing, photos, and selling
            points.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl sm:rounded-full bg-light-surface-card border border-light-outline-variant p-2 sm:p-1.5 min-w-0">
          <div className="flex items-center gap-2 pl-3 pr-2 py-1 flex-1 min-w-0">
            <Link2 className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
            <input
              id="product-url-input"
              type="url"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleImportProduct();
              }}
              placeholder="Paste product URL..."
              className="bg-transparent border-0 focus:outline-none font-body text-body-sm text-light-on-surface w-full min-w-0 sm:w-56"
            />
          </div>
          <button
            id="import-product-btn"
            type="button"
            onClick={handleImportProduct}
            className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-body text-label-md whitespace-nowrap transition-transform duration-state-change hover:-translate-y-0.5"
          >
            Import Product
          </button>
        </div>
      </section>

      {emptyStateMode === 'empty' ? (
        <EmptyStateSection
          icon={<Package className="w-7 h-7" aria-hidden="true" />}
          title={PAGE_EMPTY_STATE_PRESETS.products.title}
          description={PAGE_EMPTY_STATE_PRESETS.products.description}
          primaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.products.primaryLabel,
            onClick: focusProductUrlInput,
          }}
          secondaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.products.secondaryLabel ?? 'Connect Shopify Store',
            onClick: () => setShopifyModalOpen(true),
            icon: <Store className="w-4 h-4 shrink-0" aria-hidden="true" />,
          }}
          ariaLabel="Empty products catalog state"
          testId="products-empty-state"
        />
      ) : (
        <>
          {/* Shopify Sync Banner */}
          <section className="rounded-xl bg-pastel-mint/45 border border-light-outline-variant p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-full bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-success shrink-0">
                <Store className="w-5 h-5" />
              </span>
              <div>
                <span className="block font-headline text-body-lg text-light-on-surface">
                  Shopify Catalog Connected
                </span>
                <span className="block font-body text-body-sm text-light-on-surface-variant">
                  {products.length} active products synced · Last updated {lastSyncedLabel}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSyncShopify}
              className="self-start sm:self-auto rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface hover:bg-light-surface transition-colors"
            >
              Sync Now
            </button>
          </section>

          {/* Category Filter Tabs */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {PRODUCT_CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                const label = cat === 'all' ? `All Products (${products.length})` : cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`prod-tab rounded-full px-4 py-1.5 font-body text-label-md transition-colors ${
                      active
                        ? 'bg-pastel-yellow border border-light-primary text-light-on-surface'
                        : 'bg-light-surface-card border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <span
              id="product-count"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Showing {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}
            </span>
          </section>

          {emptyStateMode === 'no-matches' ? (
            <EmptyStateSection
              compact
              showShortcuts={false}
              icon={<Package className="w-6 h-6" aria-hidden="true" />}
              title={PAGE_EMPTY_STATE_PRESETS.productsFiltered.title}
              description={PAGE_EMPTY_STATE_PRESETS.productsFiltered.description}
              primaryAction={{
                label: PAGE_EMPTY_STATE_PRESETS.productsFiltered.primaryLabel,
                onClick: () => setActiveCategory('all'),
                icon: <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />,
              }}
              secondaryAction={{
                label:
                  PAGE_EMPTY_STATE_PRESETS.productsFiltered.secondaryLabel ?? 'Import Product URL',
                onClick: focusProductUrlInput,
              }}
              ariaLabel="No products in category state"
              testId="products-no-matches-state"
            />
          ) : (
            <ProductCardGrid
              products={filteredProducts}
              onGenerateAd={handleGenerateAd}
              onEditProduct={openEditModal}
            />
          )}
        </>
      )}

      <EditProductModal
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        name={editName}
        onNameChange={setEditName}
        price={editPrice}
        onPriceChange={setEditPrice}
        description={editDescription}
        onDescriptionChange={setEditDescription}
        onSubmit={handleSaveProductEdit}
      />
    </main>
  );
}
