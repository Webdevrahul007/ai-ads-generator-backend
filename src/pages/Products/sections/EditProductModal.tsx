import React from 'react';
import type { ProductItem } from '../../../assets/catalog';
import { ModalShell } from '../../../components/common';

interface EditProductModalProps {
  product: ProductItem | null;
  onClose: () => void;
  name: string;
  onNameChange: (value: string) => void;
  price: string;
  onPriceChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function EditProductModal({
  product,
  onClose,
  name,
  onNameChange,
  price,
  onPriceChange,
  description,
  onDescriptionChange,
  onSubmit,
}: EditProductModalProps) {
  return (
    <ModalShell
      open={Boolean(product)}
      onClose={onClose}
      title="Edit Product Details"
      subtitle={product ? `${product.brand} · ${product.category}` : undefined}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label
              htmlFor="edit-prod-name"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Product Name
            </label>
            <input
              id="edit-prod-name"
              type="text"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="edit-prod-price"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Price
            </label>
            <input
              id="edit-prod-price"
              type="text"
              value={price}
              onChange={(e) => onPriceChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="edit-prod-desc"
            className="font-body text-label-sm text-light-on-surface-variant"
          >
            Selling Points
          </label>
          <textarea
            id="edit-prod-desc"
            rows={3}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            className="rounded-md bg-light-surface border border-light-outline-variant p-3 font-body text-body-sm text-light-on-surface resize-none focus:outline-none focus:border-light-primary"
          />
        </div>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
          >
            Save Changes
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
