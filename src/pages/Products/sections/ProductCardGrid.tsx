import type { ProductItem } from '../../../assets/catalog';
import { MediaImage } from '../../../components/common';

interface ProductCardGridProps {
  products: ProductItem[];
  onGenerateAd: (product: ProductItem) => void;
  onEditProduct: (product: ProductItem) => void;
}

export function ProductCardGrid({
  products,
  onGenerateAd,
  onEditProduct,
}: ProductCardGridProps) {
  return (
    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {products.map((product) => (
        <article
          key={product.id}
          className="prod-card rounded-lg bg-light-surface-card border border-light-outline-variant overflow-hidden flex flex-col"
        >
          <div className="relative aspect-[16/10] bg-light-surface-container overflow-hidden">
            <MediaImage
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            <span
              className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 font-body text-label-sm text-light-on-surface ${
                product.source === 'Shopify' ? 'bg-pastel-yellow' : 'bg-pastel-blue'
              }`}
            >
              {product.source}
            </span>
            <span className="absolute top-3 right-3 rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success">
              {product.inStock ? 'In stock' : 'Draft'}
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="block font-body text-label-sm text-light-on-surface-variant">
                    {product.brand}
                  </span>
                  <h2 className="font-headline text-body-lg text-light-on-surface">
                    {product.name}
                  </h2>
                </div>
                <span className="font-headline text-body-lg text-light-on-surface tabular-nums shrink-0">
                  {product.price}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {product.description}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => onGenerateAd(product)}
                className="flex-1 text-center rounded-full bg-light-primary text-light-on-primary py-2 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
              >
                Generate Ad
              </button>
              <button
                type="button"
                onClick={() => onEditProduct(product)}
                className="rounded-full bg-light-surface-container border border-light-outline-variant px-3.5 py-2 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow/40 transition-colors"
              >
                Edit
              </button>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}
