import type { ComponentProps } from 'react';

import { Button } from '../components/button';

import communityDark from './images/community-dark.webp';
import communityLight from './images/community-light.webp';
import fmdDark from './images/fmd-dark.webp';
import fmdLight from './images/fmd-light.webp';
import heatmapDark from './images/heatmap-dark.webp';
import heatmapLight from './images/heatmap-light.webp';
import maintenanceDark from './images/maintenance-dark.webp';
import maintenanceLight from './images/maintenance-light.webp';
import recordDark from './images/record-dark.webp';
import recordLight from './images/record-light.webp';
import statsDark from './images/stats-dark.webp';
import statsLight from './images/stats-light.webp';
import statsMobileDark from './images/stats-mobile-dark.webp';
import statsMobileLight from './images/stats-mobile-light.webp';
import tracesDark from './images/traces-dark.webp';
import tracesLight from './images/traces-light.webp';
import tripDark from './images/trip-dark.webp';
import tripLight from './images/trip-light.webp';
import { Profile } from './profile';
import { Screenshot } from './screenshot';

const containerClassName = 'mx-auto w-full max-w-6xl px-6';
const titleClassName =
  'font-display text-4xl font-extrabold leading-none tracking-tight text-balance md:text-5xl';
const textClassName = 'max-w-[34em] text-lg text-muted';
const statsAlt =
  "Page de statistiques : 5 482 km parcourus en 2026, 838 km de plus qu'en 2025, et la distance de chaque mois";

export function Landing() {
  return (
    <main className="flex scroll-mt-16 flex-col outline-none" id="content" tabIndex={-1}>
      {/* On mobile, the profile stands at the bottom of the screen, under the header */}
      <div className="flex flex-col max-md:min-h-[calc(100svh-4rem-env(safe-area-inset-top))]">
        <div
          className={`${containerClassName} flex flex-col items-start gap-6 pt-12 pb-10 md:pt-20 md:pb-0`}
        >
          <h1 className="max-w-[12em] font-display text-[clamp(3.25rem,9vw,7rem)] font-extrabold leading-[0.88] tracking-tight text-balance">
            Vos trajets à vélo, en chiffres et sur la carte
          </h1>
          <p className="max-w-[34em] text-xl">
            Suivez vos kilomètres, explorez votre heatmap et racontez vos voyages étape par étape.
            Mon activité vélo calcule aussi votre forfait mobilités durables et tient le carnet
            d&apos;entretien de vos vélos.
          </p>
        </div>

        <Profile />
      </div>

      <section
        aria-labelledby="statistiques-title"
        className="brand scroll-mt-16 bg-background text-foreground"
        id="statistiques"
      >
        <div className={`${containerClassName} flex flex-col gap-12 pt-6`}>
          <div className="grid gap-6 md:grid-cols-2">
            <h2 className={titleClassName} id="statistiques-title">
              Combien avez-vous roulé cette année ?
            </h2>
            <p className={textClassName}>
              Distance, durée, jours actifs, plus longue série : par semaine, par mois, par an ou
              depuis le début. Un mois se compare au même mois de l&apos;année précédente, et votre
              record ressort en jaune. Le bilan se partage en image.
            </p>
          </div>
          <div className="-mb-20 md:-mb-32">
            <div className="hidden sm:block">
              <Screenshot
                alt={statsAlt}
                dark={statsDark}
                light={statsLight}
                sizes="(min-width: 1152px) 1104px, 100vw"
              />
            </div>
            <div className="mx-auto max-w-80 sm:hidden">
              <Screenshot
                alt={statsAlt}
                dark={statsMobileDark}
                light={statsMobileLight}
                sizes="320px"
              />
            </div>
          </div>
        </div>
      </section>

      <div
        className={`${containerClassName} flex flex-col gap-24 pt-44 pb-24 md:gap-36 md:pt-68 md:pb-36`}
      >
        <Feature
          wide
          alt="Carte des trajets de 2026 autour de Strasbourg, avec les zones explorées colorées"
          dark={heatmapDark}
          id="heatmap"
          light={heatmapLight}
          title="Où avez-vous déjà roulé ?"
        >
          La heatmap superpose toutes vos traces. Elle découpe aussi la carte en hexagones : ceux
          que vous avez traversés se colorent, et ceux où vous passez pour la première fois sont
          entourés.
        </Feature>
        <Feature
          alt="Liste des traces de mai 2026, chacune avec sa silhouette, sa date, sa distance, sa durée, son type et son vélo"
          dark={tracesDark}
          id="traces"
          light={tracesLight}
          title="Toutes vos traces dans la même liste"
        >
          Les trajets enregistrés dans l&apos;application arrivent tout seuls. Pour les autres,
          importez les fichiers GPX de votre compteur ou de vos applications. Vous pouvez renommer
          chaque trace, changer son type ou son vélo, et la retrouver avec les filtres.
        </Feature>
        <Feature
          reversed
          alt="Voyage le long de la Loire : 288 km en 5 étapes, sur la carte et en liste, avec les photos des deux premières"
          dark={tripDark}
          id="voyages"
          light={tripLight}
          title="Vos voyages, étape par étape"
        >
          Rangez les traces d&apos;un voyage dans ses étapes et ajoutez-y vos notes. Ajoutez des
          photos à vos traces : elles s&apos;affichent sur l&apos;étape, et s&apos;ouvrent en plein
          écran. La carte montre tout l&apos;itinéraire. Si vous n&apos;avez pas enregistré une
          étape, saisissez ses dates et sa distance à la main : elle compte quand même dans le
          total.
        </Feature>
        <Feature
          alt="Sortie de Camille dans le fil d'actualité : 58,4 km, le trajet sur la carte, 4 bravos et 2 commentaires"
          dark={communityDark}
          id="communaute"
          light={communityLight}
          title="Roulez ensemble, même à distance"
        >
          Suivez d&apos;autres cyclistes et retrouvez leurs sorties et leurs voyages dans votre fil.
          Dites-leur bravo, laissez un commentaire. Vous choisissez ce que vous partagez, et vous
          acceptez chaque personne qui souhaite vous suivre.
        </Feature>
        <Feature
          reversed
          alt="Calendrier de novembre 2026 : 23 trajets domicile-travail validés et 41,31 € d'indemnité"
          dark={fmdDark}
          id="forfait"
          light={fmdLight}
          title="Votre forfait mobilités durables, calculé chaque mois"
        >
          Indiquez les adresses de votre domicile et de votre travail : les allers et retours à vélo
          se reportent dans le calendrier. Vous confirmez ceux qui sont incertains et ajoutez ceux
          qui manquent. Le site calcule l&apos;indemnité selon la règle de votre employeur : montant
          fixe, au kilomètre ou à la journée, avec ou sans plafond annuel.
        </Feature>
        <Feature
          alt="Page d'un vélo : sa photo, ses 3 214 km et son carnet d'entretien, avec la chaîne changée il y a 344 km"
          dark={maintenanceDark}
          id="entretien"
          light={maintenanceLight}
          title="Quand avez-vous changé la chaîne ?"
        >
          Chaque vélo a son carnet d&apos;entretien : révision, chaîne, pneus, freins. Notez la date
          et ce qui a été fait&nbsp;; le kilométrage est calculé d&apos;après les traces du vélo, et
          vous pouvez le corriger. Vous voyez ensuite combien de kilomètres vous avez roulé depuis
          chaque entretien.
        </Feature>

        <section
          aria-labelledby="application-title"
          className="grid scroll-mt-28 items-center gap-12 md:grid-cols-2"
          id="application"
        >
          <div className="flex flex-col gap-6 md:order-last">
            <h2 className={titleClassName} id="application-title">
              Une application Android pour enregistrer vos trajets
            </h2>
            <p className={textClassName}>
              Elle suit votre position même quand le téléphone est verrouillé. Vous pouvez mettre le
              trajet en pause et le reprendre. À l&apos;arrivée, il rejoint vos traces avec un titre
              et un type déjà proposés.
            </p>
            <p className="max-w-[34em] border-l-4 border-record pl-4">
              L&apos;application est en test privé. Elle n&apos;est pas encore disponible au
              téléchargement.
            </p>
          </div>
          <div className="mx-auto w-72 max-w-full overflow-hidden rounded-[2.5rem] border-8 border-[#1e2622] dark:border-line">
            <Screenshot
              alt="Enregistrement en cours dans l'application : 13 min 40 s et 5,1 km, le trajet dessiné sur la carte"
              className="rounded-none border-0"
              dark={recordDark}
              light={recordLight}
              sizes="288px"
            />
          </div>
        </section>
      </div>

      <section
        aria-labelledby="connexion-title"
        className="brand bg-background py-16 text-foreground md:py-24"
      >
        <div className={`${containerClassName} flex flex-col items-start gap-6`}>
          <h2 className={titleClassName} id="connexion-title">
            Comment commencer ?
          </h2>
          <p className={textClassName}>
            Créez votre compte avec votre email : un code reçu par mail suffit, sans mot de passe.
            Importez ensuite vos fichiers GPX pour retrouver vos trajets, vos statistiques et votre
            carte.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button href="/signup" label="Créer un compte" />
            <Button href="/login" label="Se connecter" variant="outlined" />
          </div>
        </div>
      </section>

      <p className={`${containerClassName} pt-8 text-center text-sm text-muted`}>
        Projet indépendant. Captures réalisées avec des données fictives, sauf le voyage. Fonds de
        carte © OpenStreetMap et CARTO.
      </p>
    </main>
  );
}

function Feature({
  children,
  id,
  reversed,
  title,
  wide,
  ...screenshot
}: {
  children: React.ReactNode;
  id: string;
  // The screenshot on the left
  reversed?: boolean;
  title: string;
  // The screenshot under the text, on the whole width
  wide?: boolean;
} & Pick<ComponentProps<typeof Screenshot>, 'alt' | 'dark' | 'light'>) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={`grid scroll-mt-28 gap-8 md:gap-12 ${wide ? '' : 'items-center lg:grid-cols-5'}`}
      id={id}
    >
      <div
        className={
          wide
            ? 'grid gap-6 md:grid-cols-2 md:gap-12'
            : `flex flex-col gap-6 lg:col-span-2 ${reversed ? 'lg:order-last' : ''}`
        }
      >
        <h2 className={titleClassName} id={`${id}-title`}>
          {title}
        </h2>
        <p className={textClassName}>{children}</p>
      </div>
      <div className={wide ? '' : 'lg:col-span-3'}>
        <Screenshot
          {...screenshot}
          sizes={wide ? '(min-width: 1152px) 1104px, 100vw' : '(min-width: 1024px) 640px, 100vw'}
        />
      </div>
    </section>
  );
}
