import { ReactNode } from 'react';

import babyIllustration from '../assets/images/baby-illustration.png';
import motherIllustration from '../assets/images/mother-illustration.png';
import umcgLogo from '../assets/images/umcg-logo.png';
import { useTranslation } from '../context/PreferencesContext';

export type HeroBullet = {
  bold: string;
  rest?: string;
};

type AuthSplitLayoutProps = {
  heroTitle: string;
  heroSubtitle?: string;
  heroBullets?: HeroBullet[];
  children: ReactNode;
};

export function AuthSplitLayout({
  heroTitle,
  heroSubtitle,
  heroBullets,
  children,
}: AuthSplitLayoutProps) {
  const { t } = useTranslation();
  const hasBullets = Boolean(heroBullets && heroBullets.length > 0);

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="auth-hero-inner">
          <header className="auth-brand-row">
            <div className="umcg-logo-frame">
              <img src={umcgLogo} alt="UMCG" className="umcg-logo-img" />
            </div>
            <p className="auth-brand-subtitle">{t('brand.subtitle')}</p>
          </header>

          <div className="auth-hero-body">
            <h1 className="auth-hero-title">{heroTitle}</h1>

            {heroSubtitle ? <p className="auth-hero-subtitle">{heroSubtitle}</p> : null}

            {hasBullets && heroBullets ? (
              <ul className="auth-bullet-list">
                {heroBullets.map((item, index) => (
                  <li key={index} className="auth-bullet-item">
                    <span className="auth-bullet-dot" aria-hidden="true">
                      {'\u2022'}
                    </span>
                    <span>
                      <strong className="auth-bullet-bold">{item.bold}</strong>
                      {item.rest ? ` ${item.rest}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div
              className={`auth-illustrations ${
                hasBullets ? 'auth-illustrations--compact' : 'auth-illustrations--tall'
              }`}
              aria-hidden="true"
            >
              <img src={motherIllustration} alt="" className="auth-mother-img" />
              <img src={babyIllustration} alt="" className="auth-baby-img" />
            </div>
          </div>
        </div>
      </section>

      <main id="main-content" tabIndex={-1} className="auth-form-area">
        <div className="auth-card">{children}</div>
      </main>
    </div>
  );
}
