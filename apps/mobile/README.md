# App Android

Coquille [Capacitor](https://capacitorjs.com/docs/android) qui affiche https://www.monactivitevelo.fr. Elle ne contient aucun écran : un déploiement du site met l'app à jour. Il ne faut refaire l'APK que si `apps/mobile` change.

## Prérequis

Java 21 et le SDK Android :

```bash
brew install --cask android-commandlinetools
sdkmanager "platform-tools" "platforms;android-36" "build-tools;35.0.0"
echo "sdk.dir=/opt/homebrew/share/android-commandlinetools" > apps/mobile/android/local.properties
```

## Construire et installer l'APK

```bash
yarn workspace mobile apk
```

L'APK est dans `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Le copier sur le téléphone et l'ouvrir, ou l'installer par USB (débogage USB activé) :

```bash
adb install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

Il est signé par la clé de debug du Mac (`~/.android/debug.keystore`). Un APK signé par une autre clé ne s'installe qu'après avoir désinstallé l'app.

## Développement

`CAP_SERVER_URL` remplace l'adresse du site. `10.0.2.2` est le Mac vu depuis l'émulateur :

```bash
CAP_SERVER_URL=http://10.0.2.2:3000 yarn workspace mobile apk
```

## Enregistrement des trajets

L'écran est dans le site (`apps/web/app/dashboard/record`) et n'apparaît que dans l'app. Le GPS est géré par [`@capgo/background-geolocation`](https://github.com/Cap-go/capacitor-background-geolocation) : un service Android avec une notification permanente, qui continue quand le téléphone est verrouillé et écrit chaque point dans un fichier du téléphone.

- Fermer l'app depuis les apps récentes arrête l'enregistrement. Les points sont gardés : l'app propose de reprendre ou de terminer.
- Un trajet de moins de 500 m ne peut pas être enregistré : on peut seulement le continuer ou le supprimer.
- La trace n'est effacée du téléphone qu'une fois reçue par le serveur.
- Certains téléphones coupent les apps en arrière-plan pour économiser la batterie. Tant que la batterie de l'app n'est pas réglée sur « Sans restriction », un avertissement sur le bouton « Go » permet de le demander (`BatteryPlugin.java`).

Le widget « Démarrer un trajet » (`RecordWidget.java`) ouvre l'app et démarre l'enregistrement. Si un trajet est déjà en cours ou en pause, il ouvre seulement l'écran.

La WebView ne donne la position qu'en HTTPS ou sur `localhost`. Pour essayer depuis l'émulateur :

```bash
adb reverse tcp:3000 tcp:3000
CAP_SERVER_URL=http://localhost:3000 yarn workspace mobile apk
adb emu geo fix 5.7245 45.18
```

## Connexion

Google refuse les WebView. Les pages extérieures au site s'ouvrent donc dans le navigateur (`SignInPlugin.java`), qui revient dans l'app par `fr.monactivitevelo://login?code=…`. Le code expire après 1 minute et ne sert qu'à l'app qui a lancé la connexion : voir `apps/web/app/utils/app-sign-in.ts`.
