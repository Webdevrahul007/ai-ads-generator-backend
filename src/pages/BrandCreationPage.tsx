import React, { useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import adcrexLogo from '../assets/adcrex-logo.svg';
import { MEDIA_URLS } from '../assets/mediaUrls';
import { AdCrexLogo } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { extractDomainFromUrl } from '../utils';
import { BrandStepDetailsForm } from './BrandCreation/sections/BrandStepDetailsForm';
import { BrandStepIdentityForm } from './BrandCreation/sections/BrandStepIdentityForm';
import { BrandLivePreviewCard } from './BrandCreation/sections/BrandLivePreviewCard';

export function BrandCreationPage() {
  const navigate = useNavigate();
  const { addBrandKit, showToast } = useAdCrexStore();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [website, setWebsite] = useState('https://www.adcrex.com');
  const [brandName, setBrandName] = useState('Adcrex');
  const [description, setDescription] = useState(
    'Create high-converting AI UGC video ads, image ads, and video creatives in minutes. Generate, customize, and publish ads for Google, Meta, and more with AdCrex.',
  );
  const [catalogXmlUrl, setCatalogXmlUrl] = useState('');
  const [font, setFont] = useState('DM Sans');
  const [tagline, setTagline] = useState('');
  const [textColor, setTextColor] = useState('#EB6308');
  const [bg1Color, setBg1Color] = useState('#FFE9A7');
  const [bg2Color, setBg2Color] = useState('#C2E6FF');
  const [logoPreview, setLogoPreview] = useState<string>(adcrexLogo);

  const handleManualEntry = () => {
    setWebsite('');
    nameInputRef.current?.focus();
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoPreview(reader.result);
        showToast(`Uploaded brand logo: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateBrand = () => {
    const trimmedName = brandName.trim() || 'New Brand';
    const domain = extractDomainFromUrl(website);
    addBrandKit({
      name: trimmedName,
      domain,
      industry: 'DTC E-Commerce',
      adCount: 0,
      image: MEDIA_URLS.IMG_17,
      primaryColor: '#141414',
      secondaryColor: textColor.toUpperCase(),
      badgeTint: bg1Color.toUpperCase(),
      canvasColor: '#FAF8F4',
      font,
      tagline: tagline.trim() || 'High-converting creative powered by AdCrex.',
      voiceTone: 'Direct & Plain-Spoken',
      guidelines:
        description.trim() ||
        'Keep hooks conversational, lead with a clear product proof point, and match brand palette.',
      previewHeadline: tagline.trim() || `${trimmedName} — built to convert.`,
      previewBody:
        description.trim() ||
        'Launch scroll-stopping UGC, image, and video ads across Meta, TikTok, and YouTube.',
      productCount: catalogXmlUrl.trim() ? 12 : 4,
    });
    showToast(`Created Brand Kit: ${trimmedName}`);
    navigate({ to: '/brand-kits' });
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 overflow-x-clip">
      {/* Left Column: 2-Step Brand Creation Wizard */}
      <section
        aria-label="Brand creation form"
        className="lg:col-span-5 bg-light-surface-card border-b lg:border-b-0 lg:border-r border-light-outline-variant p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-8"
      >
        <div className="flex flex-col gap-8">
          <header className="flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center">
              <AdCrexLogo
                alt="AdCrex — Your Ultimate Ad Creation Hub"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <div className="flex items-center gap-2" aria-label="Wizard progress">
              <button
                id="step-dot-1"
                type="button"
                aria-label="Step 1: Brand Details"
                onClick={() => setStep(1)}
                className={`w-8 h-2 rounded-full transition-colors ${
                  step === 1 ? 'bg-light-primary' : 'bg-light-outline-variant'
                }`}
              />
              <button
                id="step-dot-2"
                type="button"
                aria-label="Step 2: Visual Identity"
                onClick={() => setStep(2)}
                className={`w-8 h-2 rounded-full transition-colors ${
                  step === 2 ? 'bg-light-primary' : 'bg-light-outline-variant'
                }`}
              />
            </div>
          </header>

          {step === 1 ? (
            <BrandStepDetailsForm
              nameInputRef={nameInputRef}
              website={website}
              brandName={brandName}
              description={description}
              catalogXmlUrl={catalogXmlUrl}
              onWebsiteChange={setWebsite}
              onManualEntry={handleManualEntry}
              onBrandNameChange={setBrandName}
              onDescriptionChange={setDescription}
              onCatalogXmlChange={setCatalogXmlUrl}
              onNext={() => setStep(2)}
            />
          ) : (
            <BrandStepIdentityForm
              logoInputRef={logoInputRef}
              font={font}
              logoPreview={logoPreview}
              tagline={tagline}
              textColor={textColor}
              bg1Color={bg1Color}
              bg2Color={bg2Color}
              onFontChange={setFont}
              onLogoUpload={handleLogoUpload}
              onRemoveLogo={() => {
                setLogoPreview('');
                showToast('Logo removed');
              }}
              onTaglineChange={setTagline}
              onTextColorChange={setTextColor}
              onBg1ColorChange={setBg1Color}
              onBg2ColorChange={setBg2Color}
              onBack={() => setStep(1)}
              onCreateBrand={handleCreateBrand}
            />
          )}
        </div>

        <div className="pt-4 border-t border-light-outline-variant flex items-center justify-between text-label-sm font-body text-light-on-surface-variant">
          <span>
            Step <span id="step-number-label" className="tabular-nums">{step}</span> of 2
          </span>
          <Link to="/brand-kits" className="hover:text-light-on-surface transition-colors">
            Back to Brand Kits
          </Link>
        </div>
      </section>

      <BrandLivePreviewCard
        displayName={brandName.trim() || 'Your Brand Name'}
        displayWebsite={website.trim() || 'Add your website to showcase it here'}
        displayDesc={
          description.trim() ||
          'Share a short description about what you sell or the audience you serve.'
        }
        displayTagline={tagline.trim() || 'Add a short tagline to bring your tone alive.'}
        hasTagline={Boolean(tagline.trim())}
        hasWebsite={Boolean(website.trim())}
        logoPreview={logoPreview}
        textColor={textColor}
        bg1Color={bg1Color}
        bg2Color={bg2Color}
        font={font}
      />
    </div>
  );
}
