import type { IControl, Map as MaplibreMap, MapOptions } from 'maplibre-gl';
import { NavigationControl } from 'maplibre-gl';

// For the maps inside a page that scrolls: one finger or the wheel alone scrolls the page
export const pageMapOptions = {
  cooperativeGestures: true,
  locale: {
    'CooperativeGesturesHandler.MobileHelpText': 'Utilisez deux doigts pour déplacer la carte',
    'CooperativeGesturesHandler.WindowsHelpText': 'Utilisez Ctrl + molette pour zoomer',
    'CooperativeGesturesHandler.MacHelpText': 'Utilisez ⌘ + molette pour zoomer',
    'NavigationControl.ZoomIn': 'Zoomer',
    'NavigationControl.ZoomOut': 'Dézoomer',
  },
} satisfies Partial<MapOptions>;

export function addMapControls(map: MaplibreMap, { fullscreen }: { fullscreen: boolean }) {
  // Two fingers that move the map would turn it too, without any compass to turn it back
  map.touchZoomRotate.disableRotation();
  if (fullscreen && 'showPopover' in HTMLElement.prototype) map.addControl(new FullscreenControl());
  map.addControl(new NavigationControl({ showCompass: false }));
}

export const isMapFullscreen = () => !!document.querySelector('.maplibregl-map[popover]');

// The one of MapLibre asks for the real fullscreen, which the Android app refuses. A popover covers
// the page whatever contains the map. It has its own history entry: the back button closes it
class FullscreenControl implements IControl {
  private map: MaplibreMap | undefined;
  private readonly root = document.createElement('div');
  private readonly button = document.createElement('button');

  onAdd(map: MaplibreMap) {
    this.map = map;
    this.root.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    this.button.type = 'button';
    this.button.innerHTML = '<span class="maplibregl-ctrl-icon" aria-hidden="true"></span>';
    this.button.addEventListener('click', () => (this.isOpen() ? history.back() : this.open()));
    this.root.append(this.button);
    this.update();

    return this.root;
  }

  onRemove() {
    this.close();
    this.root.remove();
    this.map = undefined;
  }

  private isOpen() {
    return !!this.map?.getContainer().hasAttribute('popover');
  }

  private open() {
    const container = this.map?.getContainer();
    if (!container) return;

    // The page keeps its height without the map, and so its scroll position
    document.body.style.minHeight = `${document.body.offsetHeight}px`;
    container.setAttribute('popover', 'manual');
    container.showPopover();
    this.map?.cooperativeGestures.disable();
    history.pushState(null, '', location.href);
    window.addEventListener('popstate', this.close);
    document.addEventListener('keydown', this.handleKeyDown);
    this.update();
  }

  private readonly close = () => {
    window.removeEventListener('popstate', this.close);
    document.removeEventListener('keydown', this.handleKeyDown);
    if (!this.isOpen()) return;

    // Hides the popover too
    this.map?.getContainer().removeAttribute('popover');
    document.body.style.minHeight = '';
    this.map?.cooperativeGestures.enable();
    this.update();
    this.button.focus({ preventScroll: true });
  };

  private readonly handleKeyDown = ({ key }: KeyboardEvent) => {
    if (key === 'Escape') history.back();
  };

  private update() {
    const open = this.isOpen();
    const label = open ? 'Quitter le plein écran' : 'Afficher en plein écran';
    this.button.className = open ? 'maplibregl-ctrl-shrink' : 'maplibregl-ctrl-fullscreen';
    this.button.title = label;
    this.button.setAttribute('aria-label', label);
  }
}
