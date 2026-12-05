# Consignes pour Claude

## Implémentation d'une feature

Quand on demande d'implémenter une feature, suivre ces étapes dans l'ordre :

1. **Cadrer avec grill-me** : lancer le skill `grilling` (c'est lui que `/grill-me` appelle ; `grill-me` ne peut pas être lancé par Claude lui-même). Poser les questions par séries jusqu'à un accord explicite sur le périmètre. Ne pas écrire de code avant cet accord.
2. **Implémenter avec `ponytail`** (niveau `full`) : le plus petit changement complet, en réutilisant l'existant.
3. **Appliquer `react-best-practices`** à tout code React/Next.js écrit ou modifié (`apps/web`).
4. **Passer `vercel-optimize`** sur ce qui touche au rendu, au cache, aux routes ou aux données. Le projet est déployé avec Docker, pas sur Vercel : sans métriques Vercel, ne garder que la partie analyse du code et le signaler.

## Commits et push

- Ne jamais ajouter de ligne `Co-Authored-By` mentionnant Claude ni de ligne `Claude-Session:` dans les messages de commit, ni de mention « Generated with Claude Code » ou de lien de session dans les PR.
- Messages au format Conventional Commits (vérifié par commitlint).
